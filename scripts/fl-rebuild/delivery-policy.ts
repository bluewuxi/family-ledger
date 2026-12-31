import type { AwsCommand } from "./aws";
import { assertApplicationEqual } from "./application";
import type { JsonObject } from "../deployment-policy";

/** Resolve only the existing delivery template's supported intrinsics for actual IAM readback. */
export async function verifyDeliveryPolicies(template: JsonObject, parameters: Record<string, string>, outputs: Record<string, string>, account: string, region: string, aws: AwsCommand, runtime?: { stackId: string; trustedSha: string }): Promise<void> {
  const values: Record<string, unknown> = { ...parameters, ProtectedDistributionArns: parameters.ProtectedDistributionArns.split(","), ArtifactBucket: outputs.ArtifactBucket, "ArtifactBucket.Arn": `arn:aws:s3:::${outputs.ArtifactBucket}`, "AWS::AccountId": account, "AWS::Region": region, "AWS::Partition": "aws", "ProvisioningRole.Arn": outputs.ProvisioningRoleArn, "CodeExecutionRole.Arn": outputs.CodeExecutionRoleArn, "DeliveryRole.Arn": outputs.DeliveryRoleArn };
  const absent = Symbol("NoValue"), conditions = template.Conditions as Record<string, unknown>;
  if (runtime) {
    if (parameters.EnvironmentName !== "test" || parameters.BindDelivery !== "true" ||
        !/^[a-f0-9]{40}$/.test(runtime.trustedSha) || parameters.TestRuntimeToolSha !== runtime.trustedSha ||
        !runtime.stackId.startsWith(`arn:aws:cloudformation:${region}:${account}:stack/fl-test-delivery/`) ||
        parameters.GithubSubject !== "repo:bluewuxi/family-ledger:environment:fl-test")
      throw new Error("Invalid TEST runtime policy scope.");
    Object.assign(values, {
      "AWS::StackId": runtime.stackId,
      "TestRuntimeExecutionRole.Arn": `arn:aws:iam::${account}:role/fl-test-runtime-execution-role`,
      "TestRuntimeDeliveryRole.Arn": `arn:aws:iam::${account}:role/fl-test-runtime-delivery-role`,
      DeliveryRole: "fl-test-delivery-role"
    });
  } else if (parameters.TestRuntimeToolSha) throw new Error("Independent TEST runtime policy pin required.");
  function resolve(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(resolve).filter(v=>v!==absent);
    if (!value || typeof value !== "object") return value;
    const node = value as JsonObject;
    if (node.Ref === "AWS::NoValue") return absent;
    if (typeof node.Ref === "string") { if (!(node.Ref in values)) throw new Error("Unknown delivery policy reference."); return values[node.Ref]; }
    if (Array.isArray(node["Fn::GetAtt"])) {
      const key = node["Fn::GetAtt"].join(".");
      if (!Object.hasOwn(values,key)) throw new Error("Unknown role attribute.");
      return values[key];
    }
    if (runtime && Array.isArray(node["Fn::Sub"])) {
      const [text, substitutions] = node["Fn::Sub"];
      assertApplicationEqual(substitutions,{Repository:{"Fn::Select":[1,{"Fn::Split":[":",{Ref:"GithubSubject"}]}]}},"Unexpected workflow reference.");
      return resolve({"Fn::Sub":String(text).replace('${Repository}',parameters.GithubSubject.split(":")[1])});
    }
    if (Array.isArray(node["Fn::Equals"])) { const [a,b] = node["Fn::Equals"].map(resolve); return a===b; }
    if (Array.isArray(node["Fn::If"])) { const [condition,yes,no] = node["Fn::If"]; return resolve(resolve(conditions[String(condition)]) ? yes : no); }
    if (typeof node["Fn::Sub"] === "string") return node["Fn::Sub"].replace(/\$\{([^}]+)\}/g, (_all,key:string)=> { if (!(key in values)) throw new Error("Unknown delivery policy substitution."); return String(values[key]); });
    return Object.fromEntries(Object.entries(node).map(([k,v])=>[k,resolve(v)]).filter(([,v])=>v!==absent));
  }
  const resources = template.Resources as Record<string, { Properties: JsonObject }>;
  for (const id of ["ProvisioningRole", "CodeExecutionRole", "DeliveryRole", ...runtime ? ["TestRuntimeExecutionRole","TestRuntimeDeliveryRole"] : []]) {
    const props = resolve(resources[id].Properties) as { RoleName: string; AssumeRolePolicyDocument: unknown; Policies: { PolicyName: string; PolicyDocument: unknown }[] };
    if (runtime && id === "DeliveryRole") {
      const policy = resolve(resources.TestRuntimeSeparation.Properties) as {Roles:string[];PolicyName:string;PolicyDocument:unknown};
      assertApplicationEqual(policy.Roles,[props.RoleName],"Runtime separation must protect the TEST publisher.");
      props.Policies.push(policy);
    }
    const role = (await aws<{ Role: { Arn: string; AssumeRolePolicyDocument: unknown } }>("iam", "get-role", ["--role-name", props.RoleName], "us-east-1")).Role;
    assertApplicationEqual(role.Arn, values[`${id}.Arn`], "Owned delivery role identity drifted.");
    const decode = (v:unknown)=>typeof v === "string" ? JSON.parse(decodeURIComponent(v)) : v;
    assertApplicationEqual(decode(role.AssumeRolePolicyDocument), props.AssumeRolePolicyDocument, "Owned delivery role trust differs from its template.");
    const names = (await aws<{ PolicyNames: string[] }>("iam", "list-role-policies", ["--role-name", props.RoleName], "us-east-1")).PolicyNames;
    assertApplicationEqual(names.sort(), props.Policies.map(p=>p.PolicyName).sort(), "Owned delivery inline policy membership drifted.");
    if ((await aws<{ AttachedPolicies: unknown[] }>("iam", "list-attached-role-policies", ["--role-name", props.RoleName], "us-east-1")).AttachedPolicies.length) throw new Error("Owned delivery role has unexpected managed policies.");
    for (const policy of props.Policies) {
      const actual = await aws<{ PolicyDocument: unknown }>("iam", "get-role-policy", ["--role-name", props.RoleName, "--policy-name", policy.PolicyName], "us-east-1");
      assertApplicationEqual(decode(actual.PolicyDocument), policy.PolicyDocument, "Owned delivery inline policy readback differs.");
    }
  }
}
