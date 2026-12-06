import { runtimeBucketName } from "@family-ledger/shared";
export interface SourceBodyInput {
  endpoint: string;
  body: Uint8Array;
  contentType: string;
}
export interface SourceBodyReference {
  objectKey: string;
  contentSha256: string;
  endpoint: string;
  body: Uint8Array;
  contentType: string;
}
export interface SourceArchiveStore {
  ensureBody(input: SourceBodyInput, signal: AbortSignal): Promise<SourceBodyReference>;
  writeObservation(input: { diagnosticId: string; fetchedAt: string; endpoint: string; data: Record<string, unknown> }, signal: AbortSignal): Promise<string>;
  renewBodyRetention(reference: SourceBodyReference, signal: AbortSignal): Promise<void>;
}
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { CopyObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
export { CopyObjectCommand, HeadObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";


export type SourceArchiveCommand = CopyObjectCommand | HeadObjectCommand | PutObjectCommand;
export interface SourceArchiveTransport {
  send(command: SourceArchiveCommand, options: { abortSignal: AbortSignal }): Promise<unknown>;
}

const sha256 = (body: Uint8Array | string) => createHash("sha256").update(body).digest("hex");
const status = (error: unknown): number | undefined => (error as { $metadata?: { httpStatusCode?: number } } | null)?.$metadata?.httpStatusCode;

export function createSourceArchiveStore(options: {
  bucketName: string; environment: string; transport?: SourceArchiveTransport; now?: () => Date;
}): SourceArchiveStore {
  if (!options.bucketName || !/^[a-z][a-z0-9_-]*$/.test(options.environment)) throw new Error("Source archive configuration is required.");
  const transport: SourceArchiveTransport = options.transport ?? new S3Client({ maxAttempts: 2 });
  const now = options.now ?? (() => new Date());
  const prefix = (endpoint: string) => `source-responses/${options.environment}/fundrock/${sha256(endpoint)}`;
  const metadata = (ref: SourceBodyReference) => ({ "schema-version": "1", "content-sha256": ref.contentSha256,
    endpoint: Buffer.from(ref.endpoint).toString("base64"), "original-content-type": Buffer.from(ref.contentType).toString("base64"),
    "retained-at": now().toISOString() });
  async function putBody(ref: SourceBodyReference, signal: AbortSignal) {
    const compressed = gzipSync(ref.body);
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await transport.send(new PutObjectCommand({ Bucket: options.bucketName, Key: ref.objectKey,
          Body: compressed, ContentType: "application/octet-stream", ContentEncoding: "gzip",
          ServerSideEncryption: "AES256", IfNoneMatch: "*", Metadata: metadata(ref) }), { abortSignal: signal });
        return;
      } catch (error) {
        if (status(error) === 409 && attempt < 2) continue;
        if (status(error) !== 412) throw error;
        // A lifecycle delete can follow a competing successful creation. Without
        // ListBucket its missing-key HEAD is 403; conditional recreation is safe.
        try {
          await transport.send(new HeadObjectCommand({ Bucket: options.bucketName, Key: ref.objectKey }), { abortSignal: signal });
          return;
        } catch (headError) {
          if (attempt < 2 && [403,404].includes(status(headError) ?? 0)) continue;
          throw headError;
        }
      }
    }
  }
  return {
    async ensureBody(input, signal) {
      const contentSha256 = sha256(input.body);
      const ref = { ...input, contentSha256, objectKey: `${prefix(input.endpoint)}/bodies/${contentSha256}.body.gz` };
      // Conditional creation does not require ListBucket; a missing-key HEAD can be 403.
      await putBody(ref, signal);
      return ref;
    },
    async writeObservation(input, signal) {
      if (!/^[a-zA-Z0-9-]{1,80}$/.test(input.diagnosticId)) throw new Error("Invalid source diagnostic identity.");
      const date = new Date(input.fetchedAt);
      if (!Number.isFinite(date.getTime())) throw new Error("Invalid source observation time.");
      const key = `${prefix(input.endpoint)}/observations/${date.toISOString().slice(0,10).replaceAll("-", "/")}/${input.diagnosticId}.json`;
      await transport.send(new PutObjectCommand({ Bucket: options.bucketName, Key: key, ContentType: "application/json",
        ServerSideEncryption: "AES256", Body: JSON.stringify({ schemaVersion: 1, diagnosticId: input.diagnosticId,
          fetchedAt: input.fetchedAt, endpoint: input.endpoint, ...input.data }) }), { abortSignal: signal });
      return key;
    },
    async renewBodyRetention(ref, signal) {
      const copy = () => transport.send(new CopyObjectCommand({ Bucket: options.bucketName, Key: ref.objectKey,
        CopySource: `${options.bucketName}/${ref.objectKey.split("/").map(encodeURIComponent).join("/")}`,
        MetadataDirective: "REPLACE", Metadata: metadata(ref), ContentType: "application/octet-stream", ContentEncoding: "gzip",
        ServerSideEncryption: "AES256" }), { abortSignal: signal });
      try { await copy(); }
      catch (error) {
        if (![403,404].includes(status(error) ?? 0)) throw error;
        // Lifecycle expiry raced with reuse. Recreate from this attempt's fetched bytes.
        await putBody(ref, signal);
        await copy();
      }
    }
  };
}

export function sourceArchiveFromEnvironment(): SourceArchiveStore {
  return createSourceArchiveStore({ bucketName: runtimeBucketName(process.env, "market-data"), environment: process.env.ENVIRONMENT_NAME ?? "" });
}
