import { deployFlCi } from "./deploy-fl-ci";

export const deployFlProdCi = (env: NodeJS.ProcessEnv = process.env): Promise<void> => deployFlCi("prod", env);
if (require.main === module) deployFlProdCi().catch(() => { console.error("PROD code delivery failed. Acceptance remains incomplete; inspect the release state before retrying."); process.exitCode = 1; });
