import { createHash } from "node:crypto";
import { extname } from "node:path";
import { resolveNewEndpoints } from "./bind-endpoints";
import { assertRuntime, type RebuildRuntime } from "./runtime";
import { verifiedContext, type VerifiedBoundTarget } from "./target";

const webContentTypes = new Map([
  [".html", "text/html"],
  [".json", "application/json"],
  [".js", "text/javascript"],
  [".css", "text/css"],
  [".svg", "image/svg+xml"],
  [".png", "image/png"],
  [".webp", "image/webp"],
  [".ico", "image/x-icon"],
  [".webmanifest", "application/manifest+json"]
]);

export function webContentType(key: string): string {
  return webContentTypes.get(extname(key).toLowerCase()) ?? "application/octet-stream";
}

export function verifyTestAsset(key: string, response: Pick<Response, "ok" | "redirected" | "headers">): void {
  const expected = webContentTypes.get(extname(key).toLowerCase());
  if (!expected || !response.ok || response.redirected ||
      response.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== expected)
    throw new Error("Invalid TEST asset response or media type.");
}

export async function verifyTestResponse(key: string, bytes: Buffer, response: Response): Promise<void> {
  verifyTestAsset(key, response);
  if (!bytes.equals(Buffer.from(await response.arrayBuffer()))) throw new Error("Incorrect TEST asset bytes.");
}

// Temporary correction for previously cached binary response headers. Remove after hosted qualification.
export function loginImagePaths(files: Record<string, Buffer>): string[] {
  return ["login-tree", "login-tree-mobile"].map(name => {
    const matches = Object.keys(files).filter(key => new RegExp("^assets/" + name + "-[A-Za-z0-9_-]{8}\\.webp$").test(key));
    if (matches.length !== 1) throw new Error("Expected one hashed login image per viewport.");
    return "/" + matches[0];
  });
}

export function verifySvgContentType(key: string, contentType: string | null): void {
  if (extname(key).toLowerCase() === ".svg" && contentType?.split(";", 1)[0].trim().toLowerCase() !== "image/svg+xml") {
    throw new Error("Invalid SVG content type in web release.");
  }
}

export interface WebReleaseArtifacts { commit: string; files: Readonly<Record<string, Uint8Array>> }
export type WebPublicationMode = { kind: "prepare" } | { kind: "live"; target: VerifiedBoundTarget<"code-release"> };
export interface WebPublicationDependencies {
  authorize(operation: string): Promise<void>;
  upload(bucket: string, key: string, bytes: Uint8Array): Promise<void>;
  invalidateAndWait(distribution: string): Promise<void>;
  verifyStatic(input: { web: string; api: string; files: Readonly<Record<string, Uint8Array>> }): Promise<void>;
  verifyRuntime(api: string): Promise<void>;
}
export interface WebReleaseEvidence { commit: string; digest: string; status: "prepared" | "accepted" }
export async function publishNewWeb(runtime: RebuildRuntime, artifacts: WebReleaseArtifacts, mode: WebPublicationMode, dependencies: WebPublicationDependencies): Promise<WebReleaseEvidence> {
  assertRuntime(runtime);
  const context = verifiedContext(runtime.verified);
  if (context.target.identity.environment === "prod" && artifacts.commit !== context.expectations.sourceCommit) throw new Error("PROD prepared artifacts must identify the accepted source commit.");
  const app = context.stacks.find(s => s.name === `fl-${context.target.identity.environment}`);
  if (!app || app.endpoints !== "resolved") throw new Error("Resolved owned application outputs are required for publication.");
  if (mode.kind === "live") {
    if (mode.target !== runtime.verified) throw new Error("Live publication requires the same verified release target.");
    verifiedContext(mode.target, "code-release");
  } else if (mode.kind !== "prepare" || context.target.database.state !== "unbound" || context.target.enableRuntime) throw new Error("Explicit disconnected preparation or live release proof is required.");
  const endpoints = resolveNewEndpoints(context.target, app.outputs), bucket = app.outputs.WebBucketName, distribution = app.outputs.WebDistributionId;
  if (bucket !== `fl-${context.target.identity.environment}-web-${context.expectations.accountId}-${context.target.appRegion}` || !/^[A-Z0-9]{8,32}$/.test(distribution ?? "") || !/^[a-f0-9]{40}$/.test(artifacts.commit)) throw new Error("Invalid new web publication outputs or commit.");
  const files: Record<string, Uint8Array> = { ...artifacts.files, "config.json": Buffer.from(JSON.stringify({ apiBaseUrl: endpoints.api })) };
  if (!files["index.html"] || !Object.keys(files).some(k => /^assets\/.+\.(js|css)$/.test(k))) throw new Error("Complete web artifacts are required.");
  for (const key of Object.keys(files)) if (!/^[a-zA-Z0-9_./-]+$/.test(key) || key.startsWith("/") || key.split("/").some(s => !s || s === "." || s === "..")) throw new Error("Unsafe web artifact path.");
  await dependencies.authorize(mode.kind === "live" ? "code-release" : "artifact-preparation");
  const ordered = Object.keys(files).filter(k => k !== "index.html").sort((a, b) => Number(!a.startsWith("assets/")) - Number(!b.startsWith("assets/")) || a.localeCompare(b));
  for (const key of [...ordered, "index.html"]) await dependencies.upload(bucket, key, files[key]);
  await dependencies.invalidateAndWait(distribution);
  await dependencies.verifyStatic({ web: endpoints.web, api: endpoints.api, files });
  if (mode.kind === "live") await dependencies.verifyRuntime(endpoints.api);
  const hash = createHash("sha256");
  for (const key of Object.keys(files).sort()) hash.update(key).update("\0").update(files[key]);
  return { commit: artifacts.commit, digest: hash.digest("hex"), status: mode.kind === "live" ? "accepted" : "prepared" };
}
