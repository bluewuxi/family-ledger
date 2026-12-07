import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { canonical, infrastructureShape, parseTemplate, sha256, type JsonObject } from "../deployment-policy";
import type { AwsCommand } from "./aws";
import type { InfrastructureExpectations, RebuildTarget } from "./target";
import type { ResourceChange } from "./runtime";

/** Private review input for one fresh application CREATE; this is not operator authorization. */
export interface ApplicationReview {
  version: 1; stage: "application"; attempt: string;
  target: RebuildTarget; expectations: InfrastructureExpectations;
  templateSourceSha256: string; parameters: Record<string, string>; tags: Record<string, string>;
  members: Record<string, string>;
}
export function assertApplicationEqual(actual: unknown, expected: unknown, message: string): void {
  if (canonical(actual) !== canonical(expected)) throw new Error(message);
}
export function validateApplicationReview(review: ApplicationReview | undefined, target: RebuildTarget, expected: InfrastructureExpectations, attempt: string): ApplicationReview {
  if (!review || review.version !== 1 || review.stage !== "application" || review.attempt !== attempt || !/^[a-f0-9]{64}$/.test(review.templateSourceSha256)) throw new Error("An independently reviewed application CREATE input is required before locking or upload.");
  assertApplicationEqual(review.target, target, "Reviewed application target differs.");
  assertApplicationEqual(review.expectations, expected, "Reviewed application ownership/identity differs.");
  if (target.domainMode !== "generated" || target.endpointBindingState !== "unresolved" || target.database.state !== "unbound" || target.enableRuntime || target.enableScheduledJobs) throw new Error("Application creation must remain disconnected and held.");
  const held = { EnvironmentName: target.identity.environment, ProvisioningAttempt: attempt, DomainMode: "generated", DatabaseBindingState: "unbound", EndpointBindingState: "unresolved", EnableRuntime: "false", EnableScheduledJobs: "false" };
  for (const [key,value] of Object.entries(held)) if (review.parameters[key] !== value) throw new Error("Reviewed application parameters violate the holds.");
  assertApplicationEqual(review.tags, { Project: "family-ledger", Environment: target.identity.environment, Component: "application", Deployment: `fl-${target.identity.environment}`, ProvisioningAttempt: attempt }, "Reviewed application tags differ.");
  if (!review.members || !Object.keys(review.members).length || Object.entries(review.members).some(([id,type])=> !/^[A-Za-z][A-Za-z0-9]*$/.test(id) || !/^(AWS::|Custom::)/.test(type) || /Serverless|Route53|Certificate|DomainName|ApiMapping|CloudFormation::Stack/.test(type))) throw new Error("An exact reviewed application member map without domains or nested stacks is required.");
  return structuredClone(review);
}
export async function assertReviewedApplicationSource(review: ApplicationReview): Promise<JsonObject> {
  const source = await readFile("infra/aws/template.yaml", "utf8");
  if (sha256(source) !== review.templateSourceSha256) throw new Error("Application template source changed after review.");
  const template = parseTemplate(source), definitions = template.Parameters as Record<string, JsonObject>;
  assertApplicationEqual(Object.keys(review.parameters).sort(), Object.keys(definitions).sort(), "All application parameters/defaults must be explicit in review.");
  for (const key of ["SupabaseUrl", "SupabaseUrlSsmParam", "SupabaseServiceKeySsmParam", "ExpectedSupabaseProjectRef", "DatabaseReadinessEvidence", "BoundWebOrigin", "BoundApiOrigin", "BoundStorageOrigin", "HostedZoneId", "CloudFrontCertificateArn"]) if (review.parameters[key] !== "") throw new Error("Initial application input contains database, endpoint or domain bindings.");
  return template;
}
export async function assertApplicationPackage(review: ApplicationReview, packaged: JsonObject): Promise<void> {
  const source = await assertReviewedApplicationSource(review);
  assertScopedPackage(review, packaged, source);
}
export function assertScopedPackage(review: Pick<ApplicationReview, "attempt" | "target" | "expectations">, packaged: JsonObject, source: JsonObject): void {
  assertApplicationEqual(infrastructureShape(packaged), infrastructureShape(source), "Packaged application infrastructure differs from the reviewed source.");
  const bucket = `fl-${review.target.identity.environment}-artifacts-${review.expectations.accountId}-${review.target.appRegion}`, prefix = `prepared/${review.attempt}/`;
  for (const resource of Object.values(packaged.Resources as Record<string, JsonObject>)) {
    if (resource.Type !== "AWS::Serverless::Function") continue;
    const uri = (resource.Properties as JsonObject).CodeUri;
    if (typeof uri !== "string" || !uri.startsWith(`s3://${bucket}/${prefix}`) || !/^[A-Za-z0-9/_-]+$/.test(uri.slice(`s3://${bucket}/`.length))) throw new Error("Application artifacts must use only this attempt's approved bucket/prefix.");
  }
}
export function assertApplicationChanges(changes: readonly ResourceChange[], members: Record<string, string>): void {
  const observed: Record<string, string> = {};
  for (const change of changes) {
    if (Object.hasOwn(observed, change.logicalId) || !Object.hasOwn(members, change.logicalId) || members[change.logicalId] !== change.type || change.action !== "Add" || change.replacement !== "False" || change.physicalId) throw new Error("Application additions differ from the exact reviewed member map.");
    observed[change.logicalId] = change.type;
  }
  assertApplicationEqual(observed, members, "Application additions omit reviewed resources.");
}
export function assertApplicationTemplate(actual: unknown, expected: JsonObject): void {
  assertApplicationEqual(typeof actual === "string" ? parseTemplate(actual) : actual, expected, "Application template readback differs from the exact submitted package.");
}
export async function uploadApplicationTemplate(review: ApplicationReview, template: JsonObject, aws: AwsCommand, directory: string, journal: (entry: Record<string, unknown>)=>Promise<void>): Promise<string> {
  await assertApplicationPackage(review, template);
  return uploadPreparationTemplate(review, template, aws, directory, journal);
}
/** Shared template transport; UPDATE callers preserve the owned live code references. */
export async function uploadPreparationTemplate(review: Pick<ApplicationReview, "attempt" | "target" | "expectations">, template: JsonObject, aws: AwsCommand, directory: string, journal: (entry: Record<string, unknown>)=>Promise<void>): Promise<string> {
  const bytes = JSON.stringify(template), hash = sha256(bytes), checksum = Buffer.from(hash, "hex").toString("base64");
  if (Buffer.byteLength(bytes) > 1024 * 1024) throw new Error("Application exceeds the S3 template size limit.");
  const file = resolve(directory, `template-${hash}.json`);
  await writeFile(file, bytes, { flag: "wx", flush: true });
  const bucket = `fl-${review.target.identity.environment}-artifacts-${review.expectations.accountId}-${review.target.appRegion}`, key = `prepared/${review.attempt}/templates/${hash}.json`, owner = review.expectations.accountId;
  await journal({ stage: "application", status: "template-upload-intent", key, sha256: hash });
  const result = await aws<{ VersionId?: string; ChecksumSHA256?: string }>("s3api", "put-object", ["--bucket", bucket, "--key", key, "--body", file, "--if-none-match", "*", "--expected-bucket-owner", owner, "--checksum-algorithm", "SHA256", "--checksum-sha256", checksum]);
  if (!result.VersionId || result.VersionId === "null" || !/^[A-Za-z0-9._~+/=-]{1,1024}$/.test(result.VersionId) || result.ChecksumSHA256 !== checksum) throw new Error("Template upload outcome/version/checksum is incomplete; reconcile without retry.");
  await journal({ stage: "application", status: "template-uploaded", key, version: result.VersionId, sha256: hash });
  const output = resolve(directory, `template-readback-${randomUUID()}.json`);
  const actual = await aws<{ VersionId?: string; ChecksumSHA256?: string }>("s3api", "get-object", ["--bucket", bucket, "--key", key, "--version-id", result.VersionId, "--expected-bucket-owner", owner, "--checksum-mode", "ENABLED", output]);
  if (actual.VersionId !== result.VersionId || actual.ChecksumSHA256 !== checksum || sha256(await readFile(output)) !== hash) throw new Error("Versioned template readback differs from the submitted bytes.");
  return `https://${bucket}.s3.${review.target.appRegion}.amazonaws.com/${key}?versionId=${encodeURIComponent(result.VersionId)}`;
}
