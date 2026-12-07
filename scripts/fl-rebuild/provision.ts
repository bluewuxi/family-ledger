import { resourceTags } from "../../packages/shared/src/resourceIdentity";
import { endpointParameters } from "./bind-endpoints";
import { applyNewPreview, createRebuildRuntime, type RebuildDependencies } from "./runtime";
import { stackNames, verifiedContext, type InfrastructureStage, type VerifiedInfrastructureTarget } from "./target";
import { preparationFailureReport } from "./errors";
import { endpointUpdateProperties } from "./endpoint-changes";

export interface ProvisioningLedger { stage: InfrastructureStage; stack: string; id: string; status: "prepared"; database: "unbound"; runtimeAccepted: false }
export interface ProvisioningDependencies extends RebuildDependencies {
  attempt: string;
  bootstrapParameters: Record<string, string>;
  applicationParameters?: Record<string, string>;
}
export async function provisionNewTest(verified: VerifiedInfrastructureTarget, stage: InfrastructureStage, dependencies: ProvisioningDependencies): Promise<ProvisioningLedger> {
  const context = verifiedContext(verified, stage), target = context.target, names = stackNames(target), prefix = `fl-${target.identity.environment}`;
  if (target.database.state !== "unbound" || target.enableRuntime || target.enableScheduledJobs) throw new Error("Provisioning must remain unbound and held.");
  if (!/^[a-zA-Z0-9-]{8,80}$/.test(dependencies.attempt)) throw new Error("A new provisioning attempt identity is required.");
  const stack = stage === "bootstrap" || stage === "delivery-bindings" ? names.bootstrap : names.application;
  const existing = context.stacks.find(s => s.name === stack);
  if ((stage === "bootstrap" || stage === "application") && existing) throw new Error("Creation already completed; do not recreate or adopt resources.");
  const runtime = createRebuildRuntime(verified, dependencies);
  // No packaging/upload, preview creation or journal write precedes this explicit operation gate.
  await dependencies.authorize(stage);
  let unlock: () => Promise<void>;
  try { unlock = await dependencies.lock(); }
  catch (error) {
    // A lost response may still have created the lock. Record safe evidence; never retry or delete it here.
    try { await dependencies.journal({ ...preparationFailureReport(error), stage, attempt: dependencies.attempt, status: "lock-acquisition-failed-reconcile-before-retry", failurePhase: "lock-acquisition" }); }
    catch { /* Preserve the original classified failure even if local evidence storage is unavailable. */ }
    throw error;
  }
  let accepted = false;
  try {
  await dependencies.revalidate();
  let template = stage === "bootstrap" || stage === "delivery-bindings" ? "infra/aws/rebuild-delivery.yaml" : "infra/aws/template.yaml";
  let parameters: Record<string, string> = { EnvironmentName: target.identity.environment, ProvisioningAttempt: existing?.tags.ProvisioningAttempt ?? dependencies.attempt };
  if (stage === "bootstrap" || stage === "delivery-bindings") {
    const { OidcProviderArn, GithubSubject, GithubAudience } = dependencies.bootstrapParameters;
    if (!context.expectations.sharedReadOnlyArns.includes(OidcProviderArn) || !GithubSubject || /[*?\r\n]/.test(GithubSubject) || !GithubSubject.endsWith(`:environment:${prefix}`) || GithubAudience !== "sts.amazonaws.com") throw new Error("Exact independently approved shared OIDC provider and subject are required.");
    parameters = { ...parameters, OidcProviderArn, GithubSubject, GithubAudience, BindDelivery: "false", ProtectedDistributionArns: context.expectations.existingCloudFrontDistributionArns.join(",") };
    if (stage === "delivery-bindings") {
      const app = context.stacks.find(s => s.name === names.application);
      if (!app || app.endpoints !== "resolved") throw new Error("Resolved owned application outputs are required before delivery qualification.");
      for (const key of ["WebBucketName", "WebDistributionId", "ApiFunctionArn", "JobsFunctionArns"]) if (!app.outputs[key]) throw new Error("Required new delivery output is missing.");
      parameters = { ...parameters, BindDelivery: "true", OwnedApplicationId: app.id.split("/").at(-1)!, WebBucketName: app.outputs.WebBucketName, WebDistributionId: app.outputs.WebDistributionId };
    }
  } else {
    if (stage === "application") parameters = { ...dependencies.applicationParameters, ...parameters };
    parameters = { ...parameters, DomainMode: "generated", DatabaseBindingState: "unbound", EnableRuntime: "false", EnableScheduledJobs: "false", EndpointBindingState: "unresolved" };
    const delivery = context.stacks.find(s => s.name === names.bootstrap);
    const bucket = delivery?.outputs.ArtifactBucket;
    if (!bucket || bucket !== `${prefix}-artifacts-${context.expectations.accountId}-${target.appRegion}`) throw new Error("The separately created new artifact bucket is required.");
    if (stage === "endpoint-bindings") {
      const app = context.stacks.find(s => s.name === names.application)!;
      const scope: Record<string, string> = { BindProvisioning: "true", ProvisioningAttempt: delivery!.tags.ProvisioningAttempt };
      for (const [parameter, output] of Object.entries({ OwnedApiId: "HttpApiId", OwnedDistributionId: "WebDistributionId", OwnedHeadersPolicyId: "HeadersPolicyId" })) {
        const value = app.outputs[output];
        if (!value || !/^[A-Za-z0-9-]+$/.test(value)) throw new Error("Exact new-resource identifiers are required before provisioning-role binding.");
        scope[parameter] = value;
      }
      const rolePreview = await dependencies.preview({ stack: names.bootstrap, kind: "UPDATE", template: "infra/aws/rebuild-delivery.yaml", parameters: scope, tags: { ...delivery!.tags } });
      await applyNewPreview(runtime, rolePreview, { ProvisioningRole: ["Policies"] });
    }
    template = await dependencies.package({ artifactBucket: bucket, stack: names.application });
    if (stage === "endpoint-bindings") parameters = { ...parameters, ...endpointParameters(verified) };
  }
  const preview = await dependencies.preview({ stack, kind: existing ? "UPDATE" : "CREATE", template, parameters, tags: { ...resourceTags(target.identity, stage === "bootstrap" || stage === "delivery-bindings" ? "delivery" : "application"), ProvisioningAttempt: parameters.ProvisioningAttempt } });
  const updates = stage === "endpoint-bindings" ? endpointUpdateProperties : stage === "delivery-bindings" ? { CodeExecutionRole: ["Policies"], DeliveryRole: ["Policies"] } : {};
  await applyNewPreview(runtime, preview, updates);
  const observed = await dependencies.readStack(stack);
  if (!["CREATE_COMPLETE", "UPDATE_COMPLETE"].includes(observed.status) || observed.tags.Deployment !== prefix || observed.tags.ProvisioningAttempt !== parameters.ProvisioningAttempt) throw new Error("New stack completion/ownership readback failed.");
  if (stage === "bootstrap" && (observed.outputs.ArtifactBucket !== `${prefix}-artifacts-${context.expectations.accountId}-${target.appRegion}` || observed.outputs.ProvisioningRoleArn !== `arn:aws:iam::${context.expectations.accountId}:role/${prefix}-provisioning-role`)) throw new Error("Bootstrap outputs are missing or differ from the new deployment.");
  if (stage === "application" && (observed.outputs.DatabaseBindingState !== "unbound" || observed.outputs.EnableRuntime !== "false" || observed.outputs.EnableScheduledJobs !== "false" || !observed.outputs.WebUrl || !observed.outputs.ApiUrl)) throw new Error("Held application metadata readback failed.");
  if (stage === "endpoint-bindings" && (observed.outputs.EndpointBindingState !== "resolved" || observed.outputs.EnableRuntime !== "false" || observed.outputs.EnableScheduledJobs !== "false")) throw new Error("Endpoint binding readback failed; runtime remains unaccepted.");
  const ledger: ProvisioningLedger = { stage, stack, id: observed.id, status: "prepared", database: "unbound", runtimeAccepted: false };
  await dependencies.journal({ ...ledger });
  accepted = true;
  return ledger;
  } finally {
    if (stage !== "bootstrap" && !accepted) {
      // Preserve the original failure even when the retention receipt cannot be written.
      try { await dependencies.journal({ stage, attempt: dependencies.attempt, status: "preparation-lock-retained-acceptance-incomplete" }); }
      catch { /* Missing acceptance is never permission to release the owner lock. */ }
    } else await unlock();
  }
}
