import type { AwsCommand } from "./aws";
import { writeFile } from "node:fs/promises";
import { canonical, type JsonObject, type Manifest } from "../deployment-policy";
import { isEmptyCodeChangeSet } from "./delivery";
import type { CodeReleaseDependencies } from "./delivery";

interface ChangeSet {
  ChangeSetId: string; StackId: string; StackName: string; Status: string; StatusReason?: string;
  ExecutionStatus: string; NextToken?: string; Changes?: Parameters<typeof import("../deployment-policy").assertCodeOnlyChanges>[0];
}
interface Stack { StackId: string; StackName: string; StackStatus: string; ChangeSetId?: string; Tags?: { Key: string; Value: string }[] }
interface ReleaseScope { environment?: "test" | "prod"; stackId: string; account: string; region: string; changeSetName: string; tags: Manifest }
interface Options { requestFile: string; journal(entry: Record<string, unknown>): Promise<void>; pause?: (ms: number) => Promise<void>; maxPolls?: number }

/** One attempt only. Unknown responses retain the lock; reconciliation is operator-owned. */
export function createCodeReleaseBackend(aws: AwsCommand, scope: ReleaseScope, options: Options) {
  const prefix = `arn:aws:cloudformation:${scope.region}:${scope.account}:`;
  const environment = scope.environment ?? "test", stackName = `fl-${environment}`;
  if (!["test", "prod"].includes(environment) || !/^\d{12}$/.test(scope.account) || !scope.stackId.startsWith(prefix + `stack/${stackName}/`) || !/^release-[a-zA-Z0-9-]+$/.test(scope.changeSetName)) throw new Error("Invalid code-release scope.");
  const maxPolls = options.maxPolls ?? 400;
  if (!Number.isInteger(maxPolls) || maxPolls < 1 || maxPolls > 400) throw new Error("Invalid release polling limit.");
  const pause = options.pause ?? ((ms: number) => new Promise<void>(done => setTimeout(done, ms)));
  let started = false, executed = false, healthyJournal = true;
  let receipt: { id: string; durable: boolean; preview?: ChangeSet } | undefined;
  async function journal(phase: string) {
    try { await options.journal({ phase, stackId: scope.stackId, changeSetName: scope.changeSetName, changeSetId: receipt?.id }); }
    catch { healthyJournal = false; throw new Error("Release checkpoint failed; retain the owner lock."); }
  }
  async function stack(): Promise<Stack> {
    const rows = (await aws<{ Stacks: Stack[] }>("cloudformation", "describe-stacks", ["--stack-name", scope.stackId])).Stacks;
    const value = rows?.[0];
    if (rows?.length !== 1 || value.StackId !== scope.stackId || value.StackName !== stackName || canonical(Object.fromEntries((value.Tags ?? []).map(t => [t.Key, t.Value]))) !== canonical(scope.tags)) throw new Error("Release stack ownership drifted.");
    return value;
  }
  async function change(): Promise<ChangeSet> {
    if (!receipt?.durable) throw new Error("Release receipt is missing or not durable.");
    const value = await aws<ChangeSet>("cloudformation", "describe-change-set", ["--change-set-name", receipt.id, "--stack-name", scope.stackId]);
    if (value.ChangeSetId !== receipt.id || value.StackId !== scope.stackId || value.StackName !== stackName || value.NextToken) throw new Error("Release change-set identity or preview is incomplete.");
    return value;
  }
  function completed(c: ChangeSet, s: Stack): boolean { return c.Status === "CREATE_COMPLETE" && c.ExecutionStatus === "EXECUTE_COMPLETE" && s.ChangeSetId === receipt?.id && s.StackStatus === "UPDATE_COMPLETE"; }
  async function assertQuiescent(): Promise<void> {
    if (!healthyJournal || started && !receipt?.durable) throw new Error("Release outcome is unknown; retain the owner lock.");
    const s = await stack();
    if (!["CREATE_COMPLETE", "UPDATE_COMPLETE", "UPDATE_ROLLBACK_COMPLETE"].includes(s.StackStatus)) throw new Error("Release stack is active or unknown; retain the owner lock.");
    if (started) {
      const c = await change();
      if (executed ? !completed(c, s) && !(c.ExecutionStatus === "EXECUTE_FAILED" && s.ChangeSetId === receipt?.id && s.StackStatus === "UPDATE_ROLLBACK_COMPLETE") : !(c.Status === "CREATE_COMPLETE" && c.ExecutionStatus === "AVAILABLE" || isEmptyCodeChangeSet(c.Status, c.StatusReason, c.Changes ?? []))) throw new Error("Release operation is not correlated and quiescent.");
    }
    await journal("quiescent");
  }
  return {
    async preview(request: JsonObject): ReturnType<CodeReleaseDependencies["preview"]> {
      if (started || request.StackName !== scope.stackId || request.ChangeSetName !== scope.changeSetName || request.ChangeSetType !== "UPDATE") throw new Error("Release preview differs from the frozen attempt.");
      await writeFile(options.requestFile, JSON.stringify(request), { flag: "wx", flush: true });
      await journal("create-intent");
      started = true;
      const result = await aws<{ Id: string; StackId: string }>("cloudformation", "create-change-set", ["--cli-input-json", `file://${options.requestFile}`]);
      if (!result.Id?.startsWith(prefix + `changeSet/${scope.changeSetName}/`) || result.StackId !== scope.stackId) throw new Error("Release create response has an untrusted identity.");
      receipt = { id: result.Id, durable: false };
      await journal("create-receipt"); receipt.durable = true;
      for (let n = 0; n < maxPolls; n++) {
        const value = await change();
        if (value.Status === "CREATE_COMPLETE" && value.ExecutionStatus === "AVAILABLE" || isEmptyCodeChangeSet(value.Status, value.StatusReason, value.Changes ?? [])) {
          receipt.preview = structuredClone(value); await journal("preview-inspected");
          return { id: result.Id, changes: value.Changes ?? [], empty: value.Status === "FAILED" };
        }
        if (value.Status === "FAILED") throw new Error("Release preview failed.");
        await pause(3000);
      }
      throw new Error("Release preview timed out.");
    },
    async execute(id: string): Promise<void> {
      if (executed || id !== receipt?.id || !receipt?.preview || canonical(await change()) !== canonical(receipt.preview)) throw new Error("Only the exact unchanged inspected release may execute.");
      await journal("execute-intent"); executed = true;
      await aws("cloudformation", "execute-change-set", ["--change-set-name", id, "--stack-name", scope.stackId]);
      for (let n = 0; n < maxPolls; n++) {
        const c = await change(), s = await stack();
        if (completed(c, s)) { await journal("correlated-completion"); return; }
        if (["EXECUTE_FAILED", "OBSOLETE", "UNAVAILABLE"].includes(c.ExecutionStatus) || /FAILED|ROLLBACK/.test(s.StackStatus)) throw new Error("Release execution failed or requires reconciliation.");
        await pause(3000);
      }
      throw new Error("Release completion is unknown; retain the owner lock.");
    },
    assertQuiescent
  };
}
