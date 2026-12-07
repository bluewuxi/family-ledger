import { bootstrapFlPreparation } from "./bootstrap-fl-test";
import { preparationFailureReport } from "./fl-rebuild/errors";

/** Disconnected PROD resources only; never wired to automatic publication. */
export async function bootstrapFlProd(args: readonly string[]): Promise<void> {
  return bootstrapFlPreparation("prod", args);
}
if (require.main === module) bootstrapFlProd(process.argv.slice(2)).catch(error => { console.error(JSON.stringify(preparationFailureReport(error))); process.exitCode = 1; });
