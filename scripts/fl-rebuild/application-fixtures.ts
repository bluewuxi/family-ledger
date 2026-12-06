import { readFile } from "node:fs/promises";
import { parseTemplate, sha256, type JsonObject } from "../deployment-policy";
import { fixtureTarget, fixtureExpectations, fixtureStack } from "./fixtures";
import type { ApplicationReview } from "./application";

// Independently recorded from the current SAM 1.107.0 offline translation, not the guard under test.
export const applicationFixtureMembers: Record<string, string> = {
  LogRetentionRole: "AWS::IAM::Role", LogRetentionFunction: "AWS::Lambda::Function", ProjectLogRetention: "Custom::ProjectLogRetention",
  LambdaExecutionRole: "AWS::IAM::Role", ApiExecutionRole: "AWS::IAM::Role", AuthTable: "AWS::DynamoDB::Table",
  StatementBucket: "AWS::S3::Bucket", StatementBucketPolicy: "AWS::S3::BucketPolicy", WebBucket: "AWS::S3::Bucket",
  MarketDataSourceArchiveBucket: "AWS::S3::Bucket", MarketDataSourceArchiveBucketPolicy: "AWS::S3::BucketPolicy", LedgerBackupBucket: "AWS::S3::Bucket",
  WebOriginAccessControl: "AWS::CloudFront::OriginAccessControl", WebSecurityHeadersPolicy: "AWS::CloudFront::ResponseHeadersPolicy", WebDistribution: "AWS::CloudFront::Distribution", WebBucketPolicy: "AWS::S3::BucketPolicy",
  ApiInvokeMarketDataJobsPolicy: "AWS::IAM::Policy", SchedulerExecutionRole: "AWS::IAM::Role",
  UpdateFxRatesSchedulerSchedule: "AWS::Scheduler::Schedule", UpdatePricesSchedulerSchedule: "AWS::Scheduler::Schedule", FundRockNavSchedulerSchedule: "AWS::Scheduler::Schedule", GeneratePortfolioSnapshotsSchedulerSchedule: "AWS::Scheduler::Schedule", BackupLedgerDataSchedulerSchedule: "AWS::Scheduler::Schedule",
  JobsScheduleGroup: "AWS::Scheduler::ScheduleGroup", ProjectResourceGroup: "AWS::ResourceGroups::Group",
  ApiLogGroup: "AWS::Logs::LogGroup", UpdateFxRatesLogGroup: "AWS::Logs::LogGroup", UpdatePricesLogGroup: "AWS::Logs::LogGroup", PortfolioSnapshotsLogGroup: "AWS::Logs::LogGroup", BackupLedgerDataLogGroup: "AWS::Logs::LogGroup", LogRetentionLogGroup: "AWS::Logs::LogGroup",
  ApiFunction: "AWS::Lambda::Function", ApiFunctionApiRootPermission: "AWS::Lambda::Permission", ApiFunctionApiProxyPermission: "AWS::Lambda::Permission", UpdateFxRatesFunction: "AWS::Lambda::Function", UpdatePricesFunction: "AWS::Lambda::Function", GeneratePortfolioSnapshotsFunction: "AWS::Lambda::Function", BackupLedgerDataFunction: "AWS::Lambda::Function",
  LedgerHttpApi: "AWS::ApiGatewayV2::Api", LedgerHttpApiApiGatewayDefaultStage: "AWS::ApiGatewayV2::Stage"
};
export async function applicationReviewFixture(attempt = "fixture-application"): Promise<{ review: ApplicationReview; packaged: JsonObject }> {
  const delivery = fixtureStack("fl-test-delivery");
  const expected = { ...fixtureExpectations, ownedStacks: [{ name: delivery.name, id: delivery.id, attempt: "fixture-attempt" }] };
  const text = await readFile("infra/aws/template.yaml", "utf8"), packaged = parseTemplate(text);
  const parameters = Object.fromEntries(Object.entries(packaged.Parameters as Record<string, JsonObject>).map(([k,v])=>[k,String(v.Default ?? "")]));
  Object.assign(parameters, { EnvironmentName: "test", ProvisioningAttempt: attempt, DomainMode: "generated", DatabaseBindingState: "unbound", EndpointBindingState: "unresolved", EnableRuntime: "false", EnableScheduledJobs: "false" });
  for (const [id, resource] of Object.entries(packaged.Resources as Record<string, JsonObject>)) if (resource.Type === "AWS::Serverless::Function") {
    const props = resource.Properties as JsonObject;
    props.CodeUri = `s3://fl-test-artifacts-000000000000-ap-southeast-2/prepared/${attempt}/${id}`;
    props.Handler = String(props.Handler).split("/").at(-1);
  }
  return { review: { version: 1, stage: "application", attempt, target: fixtureTarget, expectations: expected, templateSourceSha256: sha256(text), parameters, tags: { Project: "family-ledger", Environment: "test", Component: "application", Deployment: "fl-test", ProvisioningAttempt: attempt }, members: { ...applicationFixtureMembers } }, packaged };
}
