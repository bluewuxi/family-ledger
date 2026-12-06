import { assertFlIdentity, assertRuntimeParameter, assertSupabaseProject, parameterName, type FlIdentity } from "./resourceIdentity";

export function runtimeIdentity(env: Record<string, string | undefined>): FlIdentity {
  const identity = { projectId: env.PROJECT_ID, resourcePrefix: env.RESOURCE_PREFIX, environment: env.ENVIRONMENT_NAME } as FlIdentity;
  assertFlIdentity(identity);
  return identity;
}
export function runtimeAuthTableName(env: Record<string, string | undefined>): string {
  const identity = runtimeIdentity(env);
  if (env.DATABASE_BINDING_STATE !== "bound" || env.ENABLE_RUNTIME !== "true" || env.ENDPOINT_BINDING_STATE !== "resolved") throw new Error("Authentication runtime is not ready.");
  if (env.AUTH_TABLE_NAME !== `fl-${identity.environment}-auth`) throw new Error("Authentication table differs from the isolated deployment.");
  return env.AUTH_TABLE_NAME;
}
export function runtimeBucketName(env: Record<string, string | undefined>, purpose: "attachments" | "backup" | "market-data"): string {
  const identity = runtimeIdentity(env);
  if (env.DATABASE_BINDING_STATE !== "bound" || env.ENABLE_RUNTIME !== "true" || env.ENDPOINT_BINDING_STATE !== "resolved") throw new Error("Storage runtime is not ready.");
  if (!/^\d{12}$/.test(env.EXPECTED_AWS_ACCOUNT_ID ?? "") || !/^[a-z]{2}-[a-z]+-\d$/.test(env.AWS_REGION ?? "")) throw new Error("Independent storage account/region metadata is required.");
  const name = `fl-${identity.environment}-${purpose}-${env.EXPECTED_AWS_ACCOUNT_ID}-${env.AWS_REGION}`;
  const key = { attachments: "STATEMENT_BUCKET_NAME", backup: "BACKUP_BUCKET_NAME", "market-data": "MARKET_DATA_SOURCE_ARCHIVE_BUCKET_NAME" }[purpose];
  if (env[key] !== name || name.length > 63) throw new Error("Storage bucket differs from the isolated deployment.");
  return name;
}
export function runtimeJobFunction(env: Record<string, string | undefined>, purpose: "update-fx-rates" | "update-prices"): string {
  const identity = runtimeIdentity(env);
  if (env.DATABASE_BINDING_STATE !== "bound" || env.ENABLE_RUNTIME !== "true" || env.ENDPOINT_BINDING_STATE !== "resolved") throw new Error("Job runtime is not ready.");
  const key = purpose === "update-fx-rates" ? "UPDATE_FX_RATES_FUNCTION_NAME" : "UPDATE_PRICES_FUNCTION_NAME";
  const name = `fl-${identity.environment}-${purpose}`;
  if (env[key] !== name) throw new Error("Job invocation target differs from the isolated deployment.");
  return name;
}

export async function resolveRuntimeDatabase(env: Record<string, string | undefined>, read: (name: string) => Promise<string>): Promise<{ supabaseUrl: string; supabaseServiceRoleKey: string }> {
  const identity = runtimeIdentity(env);
  if (env.DATABASE_BINDING_STATE !== "bound" || env.ENABLE_RUNTIME !== "true" || env.ENDPOINT_BINDING_STATE !== "resolved") throw new Error("Database runtime is not ready.");
  const project = env.EXPECTED_SUPABASE_PROJECT_REF;
  if (!project) throw new Error("Expected database project is required.");
  // Validate every configured reference before reading even the URL parameter.
  for (const key of ["SUPABASE_URL_PARAM", "SUPABASE_SECRET_KEY_SSM_PARAM", "SUPABASE_SERVICE_ROLE_KEY_PARAM", "SUPABASE_DB_PASSWORD_SSM_PARAM"]) {
    if (env[key]) assertRuntimeParameter(env[key]!, identity);
  }
  const urlPath = parameterName(identity, "secrets", ["supabase", "url"]);
  const keyPath = parameterName(identity, "secrets", ["supabase", "service-key"]);
  if (env.SUPABASE_URL_PARAM && env.SUPABASE_URL_PARAM !== urlPath || (env.SUPABASE_SECRET_KEY_SSM_PARAM ?? env.SUPABASE_SERVICE_ROLE_KEY_PARAM) !== keyPath) throw new Error("Database configuration has an unexpected parameter purpose.");
  const direct = env.SUPABASE_URL?.trim();
  if (direct) assertSupabaseProject(direct, project);
  const url = direct || (env.SUPABASE_URL_PARAM ? await read(urlPath) : "");
  assertSupabaseProject(url, project);
  return { supabaseUrl: url, supabaseServiceRoleKey: await read(keyPath) };
}
