import type { InfrastructureExpectations, RebuildTarget, StackObservation, TargetProbe } from "./target";

// Synthetic metadata only; no adapter in this module can contact AWS or a database.
export const fixtureTarget: RebuildTarget = { identity: { projectId: "family-ledger", resourcePrefix: "fl", environment: "test" }, appRegion: "ap-southeast-2", certificateRegion: "us-east-1", branch: "codex/fl-test-rebuild", domainMode: "generated", endpointBindingState: "unresolved", database: { state: "unbound" }, enableRuntime: false, enableScheduledJobs: false };
export const fixtureExpectations: InfrastructureExpectations = { accountId: "000000000000", roleArn: "arn:aws:iam::000000000000:role/fl-test-operator", branch: "codex/fl-test-rebuild", environment: "test", appRegion: "ap-southeast-2", certificateRegion: "us-east-1", ownedStacks: [], sharedReadOnlyArns: [], existingCloudFrontDistributionArns: ["arn:aws:cloudfront::000000000000:distribution/LEGACYFIXTURE"] };
export function fixtureProbe(stacks: StackObservation[] = []): TargetProbe {
  return { caller: async () => ({ accountId: "000000000000", arn: "arn:aws:sts::000000000000:assumed-role/fl-test-operator/fixture-session" }), branch: async () => "codex/fl-test-rebuild", stack: async name => stacks.find(s => s.name === name) ?? null, collisions: async () => [], runtimeState: async () => {}, distributions: async () => ["arn:aws:cloudfront::000000000000:distribution/LEGACYFIXTURE"] };
}
export function fixtureStack(name: "fl-test" | "fl-test-delivery"): StackObservation {
  return { name, id: `arn:aws:cloudformation:ap-southeast-2:000000000000:stack/${name}/fixture-id`, status: "CREATE_COMPLETE", tags: { Project: "family-ledger", Environment: "test", Deployment: "fl-test", ProvisioningAttempt: "fixture-attempt" }, runtime: false, schedules: false, database: { state: "unbound" }, endpoints: "unresolved", outputs: {} };
}
