export type FlEnvironment = "test" | "prod";
export interface FlIdentity { projectId: "family-ledger"; resourcePrefix: "fl"; environment: FlEnvironment }
export type FlComponent = "application" | "web" | "api" | "jobs" | "auth" | "attachments" | "market-data" | "backup" | "secrets" | "observability" | "delivery";
const components: readonly string[] = ["application", "web", "api", "jobs", "auth", "attachments", "market-data", "backup", "secrets", "observability", "delivery"];
export function assertFlIdentity(identity: FlIdentity): void {
  if (identity.projectId !== "family-ledger" || identity.resourcePrefix !== "fl" || !["test", "prod"].includes(identity.environment)) throw new Error("Invalid deployment identity.");
}
export function resourceName(identity: FlIdentity, purpose: string): string {
  assertFlIdentity(identity);
  if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(purpose)) throw new Error("Invalid resource purpose.");
  const name = `fl-${identity.environment}-${purpose}`;
  // 64 is the strictest limit for the named Lambda/IAM resources this helper serves.
  if (name.length > 64) throw new Error("Resource name exceeds the service limit.");
  return name;
}
export function parameterName(identity: FlIdentity, component: FlComponent, segments: readonly string[]): string {
  assertFlIdentity(identity);
  if (!components.includes(component) || !segments.length || segments.some(s => !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s))) throw new Error("Invalid parameter path.");
  const name = `/fl/${identity.environment}/${component}/${segments.join("/")}`;
  if (name.length > 900) throw new Error("Parameter path exceeds the service limit.");
  return name;
}
export function resourceTags(identity: FlIdentity, component: FlComponent): Record<string, string> {
  assertFlIdentity(identity);
  if (!components.includes(component)) throw new Error("Invalid resource component.");
  return { Project: identity.projectId, Environment: identity.environment, Component: component, Deployment: `fl-${identity.environment}` };
}
export function assertRuntimeParameter(name: string, identity: FlIdentity): void {
  const root = parameterName(identity, "secrets", ["supabase"]);
  const allowed = [`${root}/url`, `${root}/service-key`, `${root}/database-password`, parameterName(identity, "secrets", ["trading", "gate-verifier"])];
  const accountRoot = parameterName(identity, "secrets", ["trading", "accounts"]);
  if (!allowed.includes(name) && !new RegExp(`^${accountRoot}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/password$`).test(name)) throw new Error("Runtime parameter is outside the approved namespace.");
}
export function assertSupabaseProject(url: string, expectedProjectRef: string): void {
  if (!/^[a-z0-9]{8,40}$/.test(expectedProjectRef)) throw new Error("Invalid expected database project.");
  let parsed: URL;
  try { parsed = new URL(url); } catch { throw new Error("Invalid database endpoint."); }
  if (parsed.protocol !== "https:" || parsed.host !== `${expectedProjectRef}.supabase.co` || parsed.username || parsed.password || parsed.search || parsed.hash || parsed.pathname !== "/") throw new Error("Database endpoint does not match the approved project.");
}
