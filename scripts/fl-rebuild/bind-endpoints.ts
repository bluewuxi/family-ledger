import { finalDomains, verifiedContext, type RebuildTarget } from "./target";

export interface EndpointBindings { web: string; api: string; storage: string }
function origin(value: string): URL {
  let url: URL;
  try { url = new URL(value); } catch { throw new Error("Missing or invalid observed endpoint."); }
  if (url.protocol !== "https:" || url.origin !== value || url.username || url.password) throw new Error("Only exact HTTPS origins are accepted.");
  return url;
}
export function resolveNewEndpoints(target: RebuildTarget, outputs: Record<string, string>): EndpointBindings {
  const web = origin(outputs.WebUrl), api = origin(outputs.ApiUrl), storage = origin(outputs.StatementOrigin);
  if (target.domainMode === "generated") {
    if (!/^[a-z0-9]+\.cloudfront\.net$/.test(web.host) || !new RegExp(`^[a-z0-9]+\\.execute-api\\.${target.appRegion}\\.amazonaws\\.com$`).test(api.host)) throw new Error("Generated endpoints do not match new AWS outputs.");
  } else {
    const domains = finalDomains(target.identity.environment);
    if (web.origin !== domains.web || api.origin !== domains.api) throw new Error("Custom endpoints do not match the reserved domains.");
  }
  const account = outputs.StatementBucketName;
  if (!account?.startsWith(`fl-${target.identity.environment}-attachments-`) || storage.host !== `${account}.s3.${target.appRegion}.amazonaws.com`) throw new Error("Storage origin does not belong to the new attachment bucket.");
  return { web: web.origin, api: api.origin, storage: storage.origin };
}
export function endpointParameters(proof: Parameters<typeof verifiedContext>[0]): Record<string, string> {
  const context = verifiedContext(proof, "endpoint-bindings");
  const stack = context.stacks.find(s => s.name === `fl-${context.target.identity.environment}`);
  if (!stack) throw new Error("Observed application outputs are required.");
  const endpoints = resolveNewEndpoints(context.target, stack.outputs);
  return { BoundWebOrigin: endpoints.web, BoundApiOrigin: endpoints.api, BoundStorageOrigin: endpoints.storage, EndpointBindingState: "resolved", EnableRuntime: "false", EnableScheduledJobs: "false" };
}
