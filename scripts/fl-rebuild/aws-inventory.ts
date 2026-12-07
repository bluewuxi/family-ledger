import { type AwsCommand } from "./aws";
import type { InventoryDependencies, InventoryResource } from "./inventory";
import { parseTemplate, type JsonObject } from "../deployment-policy";

export function createInventoryDependencies(aws: AwsCommand, environment: "test" | "prod" = "test"): InventoryDependencies {
  return {
    async resources(stackId) {
      const members = await aws<{ StackResourceSummaries: { LogicalResourceId: string; PhysicalResourceId?: string; ResourceType: string; ResourceStatus: string }[] }>("cloudformation", "list-stack-resources", ["--stack-name", stackId]);
      const body = (await aws<{ TemplateBody: string | JsonObject }>("cloudformation", "get-template", ["--stack-name", stackId])).TemplateBody;
      const source = (typeof body === "string" ? parseTemplate(body) : body).Resources as Record<string, { DeletionPolicy?: string }>;
      const account = stackId.split(":")[4], region = stackId.split(":")[3];
      const apiId = members.StackResourceSummaries.find(r => r.ResourceType === "AWS::ApiGatewayV2::Api")?.PhysicalResourceId;
      const resources: InventoryResource[] = [];
      for (const item of members.StackResourceSummaries) {
        if (!item.PhysicalResourceId) throw new Error("A new resource has no physical identity.");
        const name = item.PhysicalResourceId;
        let tags: Record<string, string> | undefined;
        if (item.ResourceType === "AWS::IAM::Role") {
          const result = await aws<{ Tags: { Key: string; Value: string }[] }>("iam", "list-role-tags", ["--role-name", name]);
          tags = Object.fromEntries(result.Tags.map(t => [t.Key, t.Value]));
        } else if (item.ResourceType === "AWS::S3::Bucket") {
          const result = await aws<{ TagSet: { Key: string; Value: string }[] }>("s3api", "get-bucket-tagging", ["--bucket", name]);
          tags = Object.fromEntries(result.TagSet.map(t => [t.Key, t.Value]));
        } else if (item.ResourceType === "AWS::CloudFront::Distribution") {
          const result = await aws<{ Tags: { Items: { Key: string; Value: string }[] } }>("cloudfront", "list-tags-for-resource", ["--resource", `arn:aws:cloudfront::${account}:distribution/${name}`], "us-east-1");
          tags = Object.fromEntries(result.Tags.Items.map(t => [t.Key, t.Value]));
        } else if (item.ResourceType === "AWS::Lambda::Function") {
          tags = (await aws<{ Tags: Record<string, string> }>("lambda", "list-tags", ["--resource", `arn:aws:lambda:${region}:${account}:function:${name}`])).Tags;
        } else if (item.ResourceType === "AWS::Logs::LogGroup") {
          tags = (await aws<{ tags: Record<string, string> }>("logs", "list-tags-for-resource", ["--resource-arn", `arn:aws:logs:${region}:${account}:log-group:${name}`])).tags;
        } else if (item.ResourceType === "AWS::ApiGatewayV2::Api") {
          tags = (await aws<{ Tags: Record<string, string> }>("apigatewayv2", "get-api", ["--api-id", name])).Tags;
        } else if (item.ResourceType === "AWS::ApiGatewayV2::Stage" && apiId) {
          tags = (await aws<{ Tags: Record<string, string> }>("apigatewayv2", "get-stage", ["--api-id", apiId, "--stage-name", "$default"])).Tags;
        } else {
          // The tagging API is metadata-only and returns no SSM values or auth records.
          const result = await aws<{ ResourceTagMappingList: { ResourceARN: string; Tags: { Key: string; Value: string }[] }[] }>("resourcegroupstaggingapi", "get-resources", ["--tag-filters", `Key=Deployment,Values=fl-${environment}`]);
          const mapping = result.ResourceTagMappingList.find(r => r.ResourceARN === name || r.ResourceARN.endsWith("/" + name) || r.ResourceARN.endsWith(":" + name));
          if (mapping) tags = Object.fromEntries(mapping.Tags.map(t => [t.Key, t.Value]));
        }
        resources.push({ logicalId: item.LogicalResourceId, name, type: item.ResourceType, stackId, tags, retained: item.ResourceStatus === "DELETE_SKIPPED" || source[item.LogicalResourceId]?.DeletionPolicy === "Retain" });
      }
      return resources;
    },
    async schedules(group) {
      const result = await aws<{ Schedules: { Name: string; State: string }[] }>("scheduler", "list-schedules", ["--group-name", group]);
      return result.Schedules.map(s => ({ name: s.Name, state: s.State }));
    }
  };
}
