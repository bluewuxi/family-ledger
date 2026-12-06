import { AddTagsToResourceCommand, DeleteParameterCommand, GetParameterCommand, PutParameterCommand, SSMClient } from "@aws-sdk/client-ssm";
import { deploymentPaths, type ParameterTransport } from "./ssm";
import { verifiedContext, type VerifiedInfrastructureTarget } from "./target";
import type { VerifiedBoundTarget } from "./target";
import { resourceTags } from "../../packages/shared/src/resourceIdentity";
import { preparationFailureReport, stateOperationError, type StateOperation } from "./errors";

export function createStateTransport(proof: VerifiedInfrastructureTarget, sender?: Pick<SSMClient, "send">): ParameterTransport {
  const context = verifiedContext(proof), paths = new Set(Object.values(deploymentPaths(proof)));
  const client = sender ?? new SSMClient({ region: context.target.appRegion, endpoint: `https://ssm.${context.target.appRegion}.amazonaws.com`, maxAttempts: 1 });
  async function send<T>(operation: StateOperation, invoke: () => Promise<T>): Promise<T> {
    try { return await invoke(); }
    catch (error) { throw stateOperationError(operation, error); }
  }
  function assertPath(name: string, write: boolean) {
    if (!paths.has(name) || write && [deploymentPaths(proof).migrations, deploymentPaths(proof).infrastructure].includes(name)) throw new Error("State operation exceeds the new delivery namespace.");
  }
  return {
    async get(name) {
      assertPath(name, false);
      try { return (await send("GetParameter", () => client.send(new GetParameterCommand({ Name: name, WithDecryption: false })))).Parameter?.Value; }
      catch (error) {
        if ((preparationFailureReport(error).diagnostic as { code?: string } | undefined)?.code === "ParameterNotFound") return undefined;
        throw error;
      }
    },
    async put(name, value, overwrite, tags) {
      assertPath(name, true);
      await send("PutParameter", () => client.send(new PutParameterCommand({ Name: name, Value: value, Type: "String", Overwrite: overwrite, Tags: tags ? Object.entries(tags).map(([Key, Value]) => ({ Key, Value })) : undefined })));
    },
    async tag(name, tags) { assertPath(name, true); await send("AddTagsToResource", () => client.send(new AddTagsToResourceCommand({ ResourceType: "Parameter", ResourceId: name, Tags: Object.entries(tags).map(([Key, Value]) => ({ Key, Value })) }))); },
    async delete(name) { if (name !== deploymentPaths(proof).lock) throw new Error("Only the owner-checked new lock may be deleted."); await send("DeleteParameter", () => client.send(new DeleteParameterCommand({ Name: name }))); }
  };
}
export function createDatabaseSecretWriter(proof: VerifiedBoundTarget<"database-binding">): (name: string, value: string, tags: Record<string, string>) => Promise<void> {
  const context = verifiedContext(proof, "database-binding");
  const client = new SSMClient({ region: context.target.appRegion, endpoint: `https://ssm.${context.target.appRegion}.amazonaws.com`, maxAttempts: 1 });
  return async (name, value, tags) => {
    if (!["/fl/test/secrets/supabase/url", "/fl/test/secrets/supabase/service-key"].includes(name) || !value.trim()) throw new Error("Only verified new database credential creation is permitted.");
    const expected = resourceTags(context.target.identity, "secrets");
    if (Object.entries(expected).some(([key, value]) => tags[key] !== value)) throw new Error("Credential creation tags are incomplete.");
    try { await client.send(new PutParameterCommand({ Name: name, Value: value, Type: "SecureString", Overwrite: false, Tags: Object.entries(expected).map(([Key, Value]) => ({ Key, Value })) })); }
    catch { throw new Error("New database credential creation failed; reconcile the per-key journal without exposing SDK payloads."); }
  };
}
