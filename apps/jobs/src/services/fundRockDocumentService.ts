import { randomUUID } from "node:crypto";
import { providerHttpError } from "@family-ledger/shared";
import { sourceArchiveFromEnvironment, type SourceArchiveStore, type SourceBodyReference } from "../storage/marketDataSourceArchiveStorage";

export interface FundRockResponse {
  ok: boolean; status: number; headers?: { get(name: string): string | null };
  text(): Promise<string>; arrayBuffer?(): Promise<ArrayBuffer>;
}
export interface FundRockSourceContext { jobRunId?: string; providerRunId?: string }
export interface FundRockDocument {
  text: string;
  diagnosticId: string;
  record(data: Record<string, unknown>): Promise<void>;
}

/** One fetched document feeds all funds; archival identity is independent of parsing. */
export async function fetchFundRockDocument(input: {
  endpoint: string; fetchedAt: string; context?: FundRockSourceContext;
  fetchFn: (url: string) => Promise<FundRockResponse>; archive?: SourceArchiveStore;
}): Promise<FundRockDocument> {
  const diagnosticId = randomUUID();
  const store = input.archive ?? sourceArchiveFromEnvironment();
  let body: SourceBodyReference | undefined;
  let signal: AbortSignal | undefined;
  let state: Record<string, unknown> = { ...input.context, parserVersion: "fundrock-unit-price-v2", persistence: "not_started" };
  async function record(data: Record<string, unknown>) {
    state = { ...state, ...data };
    signal ??= AbortSignal.timeout(10_000);
    try {
      const observationKey = await store.writeObservation({ diagnosticId, fetchedAt: input.fetchedAt, endpoint: input.endpoint,
        data: { ...state, bodyKey: body?.objectKey ?? null, contentSha256: body?.contentSha256 ?? null } }, signal);
      // Final renewal follows the observation write, including across UTC midnight.
      if (body) await store.renewBodyRetention(body, signal);
      console.log(JSON.stringify({ event: "fundrock_source_observation", diagnosticId, ...input.context,
        observationKey, bodyKey: body?.objectKey ?? null, contentSha256: body?.contentSha256 ?? null,
        httpStatus: state.httpStatus, acquisition: state.acquisition, persistence: state.persistence }));
    } catch (error) {
      console.error(JSON.stringify({ event: "fundrock_source_archive_failed", diagnosticId, ...input.context }));
      // eslint-disable-next-line preserve-caught-error -- SDK causes can contain request credentials; preserve only a sanitized error category.
      throw new Error(`FundRock source archive failed (diagnostic ${diagnosticId}).`, { cause: { name: error instanceof Error ? error.name : "ArchiveError" } });
    }
  }
  let response: FundRockResponse;
  let bytes: Uint8Array;
  try {
    response = await input.fetchFn(input.endpoint);
    state.httpStatus = response.status;
    bytes = response.arrayBuffer ? new Uint8Array(await response.arrayBuffer()) : Buffer.from(await response.text(), "utf8");
  } catch (error) {
    await record({ acquisition: "transport_failed" });
    // eslint-disable-next-line preserve-caught-error -- Transport causes can contain request credentials; preserve only a sanitized error category.
    throw new Error(`FundRock source transport failed (diagnostic ${diagnosticId}).`, { cause: { name: error instanceof Error ? error.name : "TransportError" } });
  }
  signal = AbortSignal.timeout(10_000);
  try {
    body = await store.ensureBody({ endpoint: input.endpoint, body: bytes, contentType: (response.headers?.get("content-type") ?? "text/html").slice(0,200) }, signal);
  } catch (error) {
    console.error(JSON.stringify({ event: "fundrock_source_archive_failed", diagnosticId, ...input.context }));
    // eslint-disable-next-line preserve-caught-error -- SDK causes can contain request credentials; preserve only a sanitized error category.
    throw new Error(`FundRock source archive failed (diagnostic ${diagnosticId}).`, { cause: { name: error instanceof Error ? error.name : "ArchiveError" } });
  }
  await record({ acquisition: response.ok ? "fetched" : "http_failed", byteCount: bytes.byteLength });
  if (!response.ok) {
    const error = providerHttpError(response);
    error.message += ` (diagnostic ${diagnosticId}).`;
    throw error;
  }
  return { text: Buffer.from(bytes).toString("utf8"), diagnosticId, record };
}
