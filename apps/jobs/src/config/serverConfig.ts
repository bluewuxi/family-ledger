import { resolveRuntimeDatabase } from "@family-ledger/shared";
import { resolveSecureParameter } from "./ssm";
export interface JobsServerConfig { supabaseUrl: string; supabaseServiceRoleKey: string }
export async function getJobsServerConfig(): Promise<JobsServerConfig> {
  return resolveRuntimeDatabase(process.env, resolveSecureParameter);
}
