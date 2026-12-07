import { createAwsCommand, createTargetProbe, readOperatorInputs } from "./fl-rebuild/aws";
import { createInventoryDependencies } from "./fl-rebuild/aws-inventory";
import { collectNewDeploymentInventory } from "./fl-rebuild/inventory";
import { verifyInfrastructureTarget } from "./fl-rebuild/target";

export async function inventoryFlTest(args: readonly string[]) {
  if (args.length !== 2) throw new Error("Provide the independently approved target and expectations files.");
  const { target, expectations } = await readOperatorInputs(args[0], args[1]);
  const aws = createAwsCommand(target.appRegion);
  const proof = await verifyInfrastructureTarget(target, expectations, createTargetProbe(target, aws), "delivery-bindings");
  const report = await collectNewDeploymentInventory(proof, createInventoryDependencies(aws, target.identity.environment));
  console.log(JSON.stringify(report, null, 2));
}
if (require.main === module) inventoryFlTest(process.argv.slice(2)).catch(() => { console.error("New deployment metadata inventory failed; no data/runtime acceptance is claimed."); process.exitCode = 1; });
