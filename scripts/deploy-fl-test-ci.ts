import { deployFlCi } from "./deploy-fl-ci";

export const deployFlTestCi = (env: NodeJS.ProcessEnv = process.env): Promise<void> => deployFlCi("test", env);
if (require.main === module) deployFlTestCi().catch(error => {
  const manifest = error instanceof Error && /^(migrations|infrastructure|delivery) requires independent verification and registration:/.exec(error.message);
  console.error(manifest ? "TEST blocked by " + manifest[1] + " baseline mismatch." : "TEST code delivery failed. Inspect release state before retrying.");
  process.exitCode = 1;
});
