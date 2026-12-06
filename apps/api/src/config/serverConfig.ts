import { resolveRuntimeDatabase } from "@family-ledger/shared";
import { resolveSecureParameter } from "./ssm";
export interface ApiServerConfig { supabaseUrl: string; supabaseServiceRoleKey: string }
export async function getApiServerConfig(): Promise<ApiServerConfig> {
  return resolveRuntimeDatabase(process.env, resolveSecureParameter);
}
