import { canonical, type JsonObject } from "../deployment-policy";

export const runtimeFunctionIds: Readonly<Record<string, string>> = { api: "ApiFunction", "update-fx-rates": "UpdateFxRatesFunction", "update-prices": "UpdatePricesFunction", "portfolio-snapshots": "GeneratePortfolioSnapshotsFunction", "backup-ledger-data": "BackupLedgerDataFunction" };

/** Resolve only the SAM environment forms used by this template; unknown forms fail closed. */
export function resolveLambdaEnvironment(template: JsonObject, logicalId: string, parameters: Record<string, string>, account: string, region: string): Record<string, string> {
  const resources = template.Resources as Record<string, { Type: string; Properties: JsonObject }>;
  if (resources[logicalId]?.Type !== "AWS::Serverless::Function") throw new Error("Unknown runtime function.");
  const values: Record<string, unknown> = Object.fromEntries(Object.entries(template.Parameters as Record<string, { Default?: unknown }>).filter(([, p]) => p.Default !== undefined).map(([key, p]) => [key, p.Default]));
  Object.assign(values, parameters, { "AWS::AccountId": account, "AWS::Region": region, "AWS::Partition": "aws" });
  const absent = Symbol("AWS::NoValue"), conditions = template.Conditions as Record<string, unknown>;
  const visiting = new Set<string>();
  function evaluate(value: unknown): unknown {
    if (typeof value === "string" || typeof value === "boolean" || typeof value === "number") return value;
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Unsupported Lambda environment expression.");
    const node = value as JsonObject;
    if (node.Ref === "AWS::NoValue") return absent;
    if (typeof node.Ref === "string") {
      if (node.Ref in values) return values[node.Ref];
      if (visiting.has(node.Ref)) throw new Error("Cyclic Lambda environment reference.");
      const resource = resources[node.Ref];
      const key = resource?.Type === "AWS::DynamoDB::Table" ? "TableName" : resource?.Type === "AWS::S3::Bucket" ? "BucketName" : resource?.Type === "AWS::Serverless::Function" ? "FunctionName" : undefined;
      if (!key) throw new Error("Unknown Lambda environment reference.");
      visiting.add(node.Ref); const resolved = evaluate(resource.Properties[key]); visiting.delete(node.Ref); return resolved;
    }
    if (Array.isArray(node["Fn::Equals"]) && node["Fn::Equals"].length === 2) return evaluate(node["Fn::Equals"][0]) === evaluate(node["Fn::Equals"][1]);
    if (Array.isArray(node["Fn::If"]) && node["Fn::If"].length === 3) {
      const [condition, yes, no] = node["Fn::If"];
      if (typeof condition !== "string" || !(condition in conditions)) throw new Error("Unknown Lambda environment condition.");
      const result = evaluate(conditions[condition]);
      if (typeof result !== "boolean") throw new Error("Invalid Lambda environment condition.");
      return evaluate(result ? yes : no);
    }
    if (typeof node["Fn::Sub"] === "string") return node["Fn::Sub"].replace(/\$\{([^}]+)\}/g, (_all, key: string) => {
      const result = evaluate({ Ref: key });
      if (typeof result !== "string") throw new Error("Invalid Lambda environment substitution.");
      return result;
    });
    throw new Error("Unsupported Lambda environment intrinsic.");
  }
  const globals = template.Globals as { Function?: { Environment?: { Variables?: JsonObject } } };
  const local = resources[logicalId].Properties.Environment as { Variables?: JsonObject } | undefined;
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries({ ...globals?.Function?.Environment?.Variables, ...local?.Variables })) {
    const resolved = evaluate(value);
    if (resolved === absent) continue;
    if (typeof resolved !== "string") throw new Error("Lambda environment values must resolve to strings.");
    result[key] = resolved;
  }
  return result;
}

export function assertLambdaEnvironment(actual: Record<string, string>, expected: Record<string, string>): void {
  if (canonical(actual) !== canonical(expected)) throw new Error("Live Lambda environment differs from the complete approved configuration.");
}
