import { deployFlCi } from "./deploy-fl-ci";
import type { SanitizedTimingSummary } from "./fl-rebuild/timing";

export const deployFlTestCi = (
  env: NodeJS.ProcessEnv = process.env,
  onTimingSummary?: (summary: SanitizedTimingSummary) => void,
): Promise<void> => deployFlCi("test", env, onTimingSummary);

if (require.main === module) {
  let latestSummary: SanitizedTimingSummary | undefined;
  deployFlTestCi(process.env, summary => { latestSummary = summary; }).then(() => {
    if (latestSummary) {
      if (latestSummary.skippedBase) console.log("publication=skipped reason=verification-only deployed=" + latestSummary.skippedBase);
      console.log(`TEST release timing summary: ${JSON.stringify({ runId: latestSummary.runId, attempt: latestSummary.attempt, sha: latestSummary.sha, criticalPathMs: latestSummary.criticalPathMs, lockState: latestSummary.lockState })}`);
    }
  }).catch(error => {
    const manifest = error instanceof Error && /^(migrations|infrastructure|delivery) requires independent verification and registration:/.exec(error.message);
    if (manifest) {
      console.error("TEST blocked by " + manifest[1] + " baseline mismatch.");
    } else if (latestSummary?.firstFailingPhase) {
      console.error(`TEST code delivery failed at ${latestSummary.firstFailingPhase} (${latestSummary.reasonCode}; lock=${latestSummary.lockState}). ${latestSummary.nextAction}`);
    } else {
      console.error("TEST code delivery failed. Inspect release state before retrying.");
    }
    process.exitCode = 1;
  });
}
