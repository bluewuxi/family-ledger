import { deployFlCi } from "./deploy-fl-ci";

export const deployFlTestCi = (env: NodeJS.ProcessEnv = process.env): Promise<void> => deployFlCi("test", env);
if (require.main === module) deployFlTestCi().catch(() => { console.error("TEST code delivery failed. Acceptance remains incomplete; inspect the release state before retrying."); process.exitCode = 1; });
