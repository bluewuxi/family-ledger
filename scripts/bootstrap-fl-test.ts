import { createAwsCommand, createProvisioningDependencies, createTargetProbe, readOperatorInputs } from "./fl-rebuild/aws";
import { provisionNewTest } from "./fl-rebuild/provision";
import { verifyInfrastructureTarget, type InfrastructureStage } from "./fl-rebuild/target";
import { readFile } from "node:fs/promises";
import { preparationFailureReport } from "./fl-rebuild/errors";
import type { ApplicationReview } from "./fl-rebuild/application";

export async function bootstrapFlTest(args: readonly string[]): Promise<void> {
  return bootstrapFlPreparation("test", args);
}
/** Operator-only entry selection; target admission still supplies every effect boundary. */
export async function bootstrapFlPreparation(environment: "test" | "prod", args: readonly string[]): Promise<void> {
  if (process.env.GITHUB_ACTIONS === "true") throw new Error("Resource preparation is operator-only; CI cannot run this entry.");
  const [stage, targetFile, expectationsFile, bootstrapFile, attempt, authorization, reviewFile] = args;
  if (!stage || !targetFile || !expectationsFile || !bootstrapFile || !attempt || authorization !== `--authorize=${stage}` || args.length !== (stage === "application" ? 7 : 6) || stage === "application" && !reviewFile) throw new Error(`Usage: bootstrap-fl-${environment} <stage> <target.json> <expectations.json> <bootstrap.json> <attempt> --authorize=<stage> [application-review.json required for application]. This requires separately granted operator scope.`);
  const { target, expectations } = await readOperatorInputs(targetFile, expectationsFile);
  if (target.identity.environment !== environment) throw new Error("The explicit operator entry does not match the target environment.");
  const aws = createAwsCommand(target.appRegion, stage === "application");
  const verified = await verifyInfrastructureTarget(target, expectations, createTargetProbe(target, aws), stage as InfrastructureStage);
  const parameters = JSON.parse(await readFile(bootstrapFile, "utf8")) as Record<string, string>;
  const applicationReview = reviewFile ? JSON.parse(await readFile(reviewFile, "utf8")) as ApplicationReview : undefined;
  const result = await provisionNewTest(verified, stage as InfrastructureStage, createProvisioningDependencies(target, expectations, aws, stage, attempt, parameters, verified, { applicationReview }));
  console.log(JSON.stringify({ stage: result.stage, status: result.status, database: result.database, runtimeAccepted: false }));
}
if (require.main === module) bootstrapFlTest(process.argv.slice(2)).catch(error => { console.error(JSON.stringify(preparationFailureReport(error))); process.exitCode = 1; });
