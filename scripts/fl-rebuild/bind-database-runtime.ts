import { resolve } from "node:path";
import { mkdir, writeFile, appendFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { createTargetProbe, observeStack, type AwsCommand } from "./aws";
import { canonical } from "../deployment-policy";
import type { JsonObject } from "../deployment-policy";
import { assertApplicationTemplate } from "./application";
import { verifyStableScheduleReferences } from "./stable-schedules";
import type { DatabaseBindingDependencies } from "./bind-database";
import { createDatabaseSecretWriter, createStateTransport } from "./parameters";
import { acquireNewLock } from "./ssm";
import { verifiedContext, verifyBoundTarget, type BoundExpectations, type VerifiedBoundTarget } from "./target";

interface BindingStack {
  StackName: string; StackId: string; StackStatus: string; ChangeSetId?: string; RoleARN?: string;
  Tags?: { Key: string; Value: string }[];
  Parameters: { ParameterKey: string; ParameterValue: string }[];
  Outputs: { OutputKey: string; OutputValue: string }[];
}
interface BindingChange {
  ChangeSetId: string; StackId: string; StackName: string; Status: string; ExecutionStatus?: string;
  Parameters?: { ParameterKey: string; ParameterValue: string }[]; NextToken?: string;
  Tags?: { Key: string; Value: string }[];
  Changes?: { ResourceChange?: { LogicalResourceId: string; ResourceType: string; Action: string; Replacement: string; PhysicalResourceId?: string; Details?: { Target?: { Name?: string; RequiresRecreation?: string }; Evaluation?: string; ChangeSource?: string; CausingEntity?: string }[] } }[];
}
interface BindingOptions { directory?: string; pause?: (ms: number) => Promise<void>; maxPolls?: number; template?: { url: string; body: JsonObject }; allowUnchangedScheduleReferences?: boolean }
export function createDatabaseBindingDependencies(proof: VerifiedBoundTarget<"database-binding">, aws: AwsCommand, operator: Pick<DatabaseBindingDependencies, "authorize" | "credentials" | "journal">, options: BindingOptions = {}): DatabaseBindingDependencies {
  const context = verifiedContext(proof, "database-binding"), app = context.stacks.find(s => s.name === "fl-test")!, delivery = context.stacks.find(s => s.name === "fl-test-delivery")!;
  const role = delivery.outputs.ProvisioningRoleArn;
  if (role !== `arn:aws:iam::${context.expectations.accountId}:role/fl-test-provisioning-role`) throw new Error("The new provisioning role is required for held database binding.");
  if (!options.template) throw new Error("The independently verified version-pinned application template is required.");
  const template = structuredClone(options.template), templateUrl = new URL(template.url);
  if (templateUrl.protocol !== "https:" || templateUrl.hostname !== `${delivery.outputs.ArtifactBucket}.s3.${context.target.appRegion}.amazonaws.com` || templateUrl.username || templateUrl.password || templateUrl.hash || !templateUrl.searchParams.get("versionId") || [...templateUrl.searchParams.keys()].some(k=>k !== "versionId")) throw new Error("Binding template must use the owned artifact bucket and an exact object version.");
  const attempt = randomUUID(), directory = options.directory ?? resolve(".local/fl-rebuild/database-binding", attempt);
  const pause = options.pause ?? ((ms: number) => new Promise<void>(done => setTimeout(done, ms)));
  const maxPolls = options.maxPolls ?? 400;
  if (!Number.isInteger(maxPolls) || maxPolls < 1 || maxPolls > 400) throw new Error("Invalid binding polling bound.");
  let receipt: { changeSetId: string; completed: boolean; parameters: Record<string,string> } | undefined;
  let started = false;
  async function journal(entry: Parameters<DatabaseBindingDependencies["journal"]>[0]) {
    await mkdir(directory, { recursive: true });
    const record = { ...entry, attempt };
    await appendFile(resolve(directory, "journal.jsonl"), JSON.stringify(record) + "\n", { flush: true });
    await operator.journal(record);
  }
  async function readStack(): Promise<BindingStack> {
    const raw = (await aws<{ Stacks: BindingStack[] }>("cloudformation", "describe-stacks", ["--stack-name", app.id])).Stacks;
    const stack = raw?.[0], tags = Object.fromEntries((stack?.Tags ?? []).map(t=>[t.Key,t.Value]));
    if (raw?.length !== 1 || stack.StackId !== app.id || stack.StackName !== app.name || Object.entries(app.tags).some(([k,v])=>tags[k] !== v)) throw new Error("Binding stack identity/ownership drifted.");
    return stack;
  }
  function parameters(raw: BindingStack): Record<string,string> {
    if (!raw.Parameters?.length || new Set(raw.Parameters.map(p=>p.ParameterKey)).size !== raw.Parameters.length) throw new Error("Missing or duplicate binding parameters.");
    return Object.fromEntries(raw.Parameters.map(p=>[p.ParameterKey,p.ParameterValue]));
  }
  function assertChange(change: BindingChange) {
    if (!receipt || change.ChangeSetId !== receipt.changeSetId || change.StackId !== app.id || change.StackName !== app.name) throw new Error("Binding change-set identity drifted.");
  }
  return {
    ...operator,
    lock: () => acquireNewLock(proof, createStateTransport(proof), `database-binding:${attempt}`),
    async revalidate() { await verifyBoundTarget(context.target, context.expectations as BoundExpectations, createTargetProbe(context.target, aws), "database-binding"); },
    journal,
    createSecure: createDatabaseSecretWriter(proof),
    async updateHeldBinding(values) {
      await operator.authorize("database-binding");
      if (started) throw new Error("A binding attempt cannot be retried implicitly.");
      started = true;
      const expected = { DatabaseBindingState: "bound", ExpectedSupabaseProjectRef: context.handoff!.projectRef, DatabaseReadinessEvidence: context.handoff!.restoreEvidence, EnableRuntime: "false", EnableScheduledJobs: "false" };
      if (canonical(values) !== canonical(expected)) throw new Error("Only the exact held handoff binding is permitted.");
      const actual = await readStack(), current = parameters(actual);
      if (!["CREATE_COMPLETE", "UPDATE_COMPLETE"].includes(actual.StackStatus) || current.DatabaseBindingState !== "unbound" || current.EnableRuntime !== "false" || current.EnableScheduledJobs !== "false" || Object.keys(values).some(k=>!(k in current))) throw new Error("Database binding requires the still-held unbound stack.");
      const submitted = actual.Parameters.map(p => p.ParameterKey in values ? { ParameterKey: p.ParameterKey, ParameterValue: values[p.ParameterKey] } : { ParameterKey: p.ParameterKey, UsePreviousValue: true });
      assertApplicationTemplate((await aws<{TemplateBody:unknown}>("cloudformation","get-template",["--stack-name",app.id,"--template-stage","Original"])).TemplateBody,template.body);
      const request = { StackName: app.id, ChangeSetName: `database-binding-${attempt}`, ChangeSetType: "UPDATE", TemplateURL: template.url, RoleARN: role, Capabilities: ["CAPABILITY_NAMED_IAM", "CAPABILITY_AUTO_EXPAND"], Parameters: submitted, Tags: actual.Tags };
      await mkdir(directory, { recursive: true });
      const path = resolve(directory, "binding-request.json");
      // Metadata only: credentials are created exclusively by the SDK writer above.
      await writeFile(path, JSON.stringify(request), { flag: "wx", flush: true });
      await journal({ phase: "change-set-create", status: "intent" });
      const created = await aws<{ Id: string; StackId: string }>("cloudformation", "create-change-set", ["--cli-input-json", `file://${path}`]);
      if (!created.Id || created.StackId !== app.id || !created.Id.startsWith(`arn:aws:cloudformation:${context.target.appRegion}:${context.expectations.accountId}:changeSet/`)) throw new Error("Binding create receipt identity mismatch.");
      receipt = { changeSetId: created.Id, completed: false, parameters: { ...current, ...values } };
      await writeFile(resolve(directory, "binding-receipt.json"), JSON.stringify({ ...receipt, stackId: app.id, attempt }), { flag: "wx", flush: true });
      await aws("cloudformation", "wait", ["change-set-create-complete", "--change-set-name", created.Id]);
      const preview = await aws<BindingChange>("cloudformation", "describe-change-set", ["--change-set-name", created.Id]);
      assertChange(preview);
      assertApplicationTemplate((await aws<{TemplateBody:unknown}>("cloudformation","get-template",["--stack-name",app.id,"--change-set-name",created.Id,"--template-stage","Original"])).TemplateBody,template.body);
      if (!preview.Tags || canonical(preview.Tags.slice().sort((a,b)=>a.Key.localeCompare(b.Key))) !== canonical(actual.Tags!.slice().sort((a,b)=>a.Key.localeCompare(b.Key)))) throw new Error("Binding preview ownership tags drifted.");
      if (preview.Status !== "CREATE_COMPLETE" || preview.ExecutionStatus !== "AVAILABLE" || !preview.Parameters || new Set(preview.Parameters.map(p=>p.ParameterKey)).size !== preview.Parameters.length || canonical(Object.fromEntries(preview.Parameters.map(p=>[p.ParameterKey,p.ParameterValue]))) !== canonical(receipt.parameters)) throw new Error("Binding preview state/parameters drifted.");
      const functions = ["ApiFunction", "UpdateFxRatesFunction", "UpdatePricesFunction", "GeneratePortfolioSnapshotsFunction", "BackupLedgerDataFunction"];
      if (preview.NextToken || !preview.Changes?.length || preview.Changes.some(({ ResourceChange: c }) => !c || (c.ResourceType === "AWS::Scheduler::Schedule" ? !options.allowUnchangedScheduleReferences : c.ResourceType !== "AWS::Lambda::Function" || !functions.includes(c.LogicalResourceId) || c.Action !== "Modify" || c.Replacement !== "False" || !c.Details?.length || c.Details.some(d => d.Target?.Name !== "Environment" || d.Target.RequiresRecreation !== "Never")))) throw new Error("Database binding preview exceeds held environment-metadata updates.");
      if (preview.Changes.some(c=>c.ResourceChange?.ResourceType === "AWS::Scheduler::Schedule")) await verifyStableScheduleReferences(preview.Changes,current,receipt.parameters,template.body,context.expectations.accountId,context.target.appRegion,aws);
      await journal({ phase: "change-set-execute", status: "intent" });
      await aws("cloudformation", "execute-change-set", ["--change-set-name", created.Id, "--stack-name", app.id]);
      for (let n = 0; n < maxPolls; n++) {
        const change = await aws<BindingChange>("cloudformation", "describe-change-set", ["--change-set-name", created.Id]);
        assertChange(change);
        const raw = await readStack();
        if (change.Status !== "CREATE_COMPLETE" || !["AVAILABLE", "EXECUTE_IN_PROGRESS", "EXECUTE_COMPLETE"].includes(change.ExecutionStatus ?? "")) throw new Error("Binding execution failed or is unknown; retain the lock.");
        if (change.ExecutionStatus === "EXECUTE_COMPLETE" && raw.ChangeSetId === created.Id && raw.StackStatus === "UPDATE_COMPLETE") {
          if (raw.RoleARN !== role || canonical(parameters(raw)) !== canonical(receipt.parameters)) throw new Error("Completed binding role/parameters drifted.");
          await journal({ phase: "change-set-execute", status: "correlated-completion" });
          receipt.completed = true;
          return;
        }
        if (raw.ChangeSetId === created.Id && /FAILED|ROLLBACK/.test(raw.StackStatus)) throw new Error("Binding stack failed; retain the lock.");
        await pause(3000);
      }
      throw new Error("Binding completion timed out; retain the lock and reconcile the receipt.");
    },
    async readBinding() {
      if (!receipt?.completed) throw new Error("Binding has no correlated completion receipt.");
      const raw = await readStack();
      if (raw.ChangeSetId !== receipt.changeSetId || raw.StackStatus !== "UPDATE_COMPLETE" || raw.RoleARN !== role || canonical(parameters(raw)) !== canonical(receipt.parameters)) throw new Error("Binding completion readback drifted.");
      const values = Object.fromEntries(raw.Outputs.map(o => [o.OutputKey, o.OutputValue]));
      assertApplicationTemplate((await aws<{TemplateBody:unknown}>("cloudformation","get-template",["--stack-name",app.id,"--template-stage","Original"])).TemplateBody,template.body);
      const observed = observeStack(raw);
      if (observed.database.state !== "bound" || observed.database.projectRef !== context.handoff!.projectRef || observed.database.readinessEvidence !== context.handoff!.restoreEvidence || observed.runtime || observed.schedules || values.EnableRuntime !== "false" || values.EnableScheduledJobs !== "false") throw new Error("Binding metadata readback drifted.");
      await createTargetProbe(context.target, aws).runtimeState(observed, context.target);
      return { projectRef: values.ExpectedSupabaseProjectRef, evidence: values.DatabaseReadinessEvidence, held: values.EnableRuntime === "false" && values.DatabaseBindingState === "bound", schedulesDisabled: values.EnableScheduledJobs === "false" };
    }
  };
}
