import assert from "node:assert/strict";
import { resolveLambdaEnvironment, runtimeFunctionIds } from "./lambda-environment";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { applicationReviewFixture } from "./application-fixtures";
import { fixtureProbe, fixtureStack } from "./fixtures";
import { verifyInfrastructureTarget } from "./target";
import { createProvisioningDependencies, type AwsCommand } from "./aws";
import { provisionNewTest } from "./provision";
import { assertApplicationChanges, validateApplicationReview } from "./application";
import type { ParameterTransport } from "./ssm";
import { resolveSchedule } from "../deployment-schedules";
import { sha256, type JsonObject } from "../deployment-policy";

/** Exercises production orchestration; only AWS, state and SAM upload/build boundaries are synthetic. */
export async function verifyApplicationSafety(environment: "test" | "prod" = "test"): Promise<void> {
  const prefix = `fl-${environment}`;
  const root = await mkdtemp(join(tmpdir(), "fl-application-safety-"));
  try {
    for (const outcome of ["success", "role-pending", "extra-member", "missing-member", "duplicate-member", "late-member", "parameters", "tags", "capabilities", "failure-policy", "wrong-role", "missing-final-role", "wrong-final-role", "late-template", "late-file", "late-request", "upload-lost", "upload-version", "upload-checksum", "readback-bytes", "occupied-object", "member-readback", "runtime-active", "hold-output", "acceptance-journal", "unknown", "failed-stack"] as const) {
      let { review, packaged } = await applicationReviewFixture(`fixture-app-${outcome}`);
      if (environment === "prod") {
        review = JSON.parse(JSON.stringify(review).replaceAll("fl-test", "fl-prod"));
        packaged = JSON.parse(JSON.stringify(packaged).replaceAll("fl-test", "fl-prod"));
        review.target.identity.environment = "prod"; review.target.branch = "main";
        review.expectations.environment = "prod"; review.expectations.branch = "main";
        review.expectations.sourceCommit = "a".repeat(40);
        review.expectations.protectedStacks = ["family-ledger-test", "fl-test"].map(name => ({ name, id: `arn:aws:cloudformation:ap-southeast-2:000000000000:stack/${name}/protected-id`, region: review.target.appRegion, sha256: "b".repeat(64) }));
        review.parameters.EnvironmentName = "prod"; review.tags.Environment = "prod";
      }
      const directory = join(root, outcome), packageFile = join(root, `${outcome}.yaml`);
      await writeFile(packageFile, JSON.stringify(packaged));
      const delivery = fixtureStack("fl-test-delivery");
      delivery.name = `${prefix}-delivery`; delivery.id = delivery.id.replace("fl-test", prefix); delivery.tags.Environment = environment; delivery.tags.Deployment = prefix;
      delivery.outputs = { ArtifactBucket: `${prefix}-artifacts-000000000000-ap-southeast-2`, ProvisioningRoleArn: `arn:aws:iam::000000000000:role/${prefix}-provisioning-role` };
      const probe = { ...fixtureProbe([delivery]), branch: async () => review.target.branch, caller: async () => ({ accountId: review.expectations.accountId, arn: review.expectations.roleArn }), source: async () => ({ commit: "a".repeat(40), clean: true }), protectedStack: async () => "b".repeat(64) };
      const proof = await verifyInfrastructureTarget(review.target, review.expectations, probe, "application");
      const stackId = `arn:aws:cloudformation:ap-southeast-2:000000000000:stack/${prefix}/fixture-id`, changeSetId = `arn:aws:cloudformation:ap-southeast-2:000000000000:changeSet/application-${review.attempt}-${prefix}/fixture-id`;
      const outputs = { DatabaseBindingState: "unbound", EndpointBindingState: "unresolved", EnableRuntime: "false", EnableScheduledJobs: "false", WebUrl: "https://fixture123.cloudfront.net", ApiUrl: "https://fixture123.execute-api.ap-southeast-2.amazonaws.com", StatementBucketName: `${prefix}-attachments-000000000000-ap-southeast-2`, StatementOrigin: `https://${prefix}-attachments-000000000000-ap-southeast-2.s3.ap-southeast-2.amazonaws.com`, WebDistributionId: "EFIXTURE123", HttpApiId: "fixture123" };
      const values = new Map<string,string>(), objects = new Map<string,Buffer>(), events: string[] = [];
      let request: JsonObject | undefined, requestFile: string | undefined, executed = false, described = 0, templateReads = 0;
      const transport: ParameterTransport = { get: async k=>values.get(k), put: async (k,v,overwrite)=> { assert.equal(overwrite,false); if (values.has(k)) throw new Error("Synthetic occupied lock"); values.set(k,v); }, tag: async()=>{}, delete: async k=> { events.push("unlock"); values.delete(k); } };
      const pairs = (record: Record<string,string>, key: string, value: string)=> Object.entries(record).map(([k,v])=>({ [key]:k,[value]:v }));
      const changes = ()=>Object.entries(review.members).map(([LogicalResourceId,ResourceType])=>({ ResourceChange: { LogicalResourceId, ResourceType, Action: "Add", Replacement: "False" } }));
      const aws = (async (service: string, operation: string, args: readonly string[] = [])=> {
        events.push(`${service}/${operation}`);
        const arg = (name:string)=>args[args.indexOf(name)+1];
        if (operation === "put-object") {
          assert.equal(arg("--if-none-match"),"*"); assert.equal(arg("--expected-bucket-owner"),"000000000000");
          const bytes = await readFile(arg("--body")); objects.set(arg("--key"),bytes);
          if (outcome === "upload-lost" || outcome === "occupied-object") throw new Error("Synthetic unresolved/conditional upload failure");
          return { VersionId: outcome === "upload-version" ? undefined : "fixture+version", ChecksumSHA256: outcome === "upload-checksum" ? "wrong" : Buffer.from(sha256(bytes),"hex").toString("base64") };
        }
        if (operation === "get-object") {
          assert.equal(arg("--version-id"),"fixture+version"); const bytes=objects.get(arg("--key"))!;
          await writeFile(args.at(-1)!, outcome === "readback-bytes" ? "corrupt" : bytes);
          return { VersionId: "fixture+version", ChecksumSHA256: Buffer.from(sha256(bytes),"hex").toString("base64") };
        }
        if (operation === "create-change-set") {
          requestFile = arg("--cli-input-json").slice(7);
          request = JSON.parse(await readFile(requestFile,"utf8"));
          assert.equal(request?.TemplateBody,undefined,"Oversized application cannot use inline TemplateBody");
          assert(String(request?.TemplateURL).includes("?versionId=fixture%2Bversion"));
          assert.equal(request?.RoleARN,delivery.outputs.ProvisioningRoleArn);
          return { Id:changeSetId, StackId:stackId };
        }
        if (operation === "describe-change-set") {
          if (!args.includes("--next-token")) described++;
          let entries = changes();
          if (outcome === "extra-member") entries.push({ResourceChange:{LogicalResourceId:"ForeignResource",ResourceType:"AWS::S3::Bucket",Action:"Add",Replacement:"False"}});
          if (outcome === "missing-member" || outcome === "late-member" && described > 1 && !executed) entries=entries.slice(1);
          if (outcome === "duplicate-member") entries.push(entries[0]);
          // Two pages exercise real pagination and exact identity preservation.
          const second = args.includes("--next-token");
          return { ChangeSetId:changeSetId, StackId:stackId, StackName:prefix, ChangeSetName:request?.ChangeSetName, Status:"CREATE_COMPLETE", ExecutionStatus:executed?"EXECUTE_COMPLETE":"AVAILABLE", Parameters:pairs(outcome === "parameters" ? {...review.parameters,EnableRuntime:"true"}:review.parameters,"ParameterKey","ParameterValue"), Tags:pairs(outcome === "tags" ? {...review.tags,Deployment:"foreign"}:review.tags,"Key","Value"), Capabilities:outcome === "capabilities"?[]:["CAPABILITY_NAMED_IAM","CAPABILITY_AUTO_EXPAND"], OnStackFailure:outcome === "failure-policy"?"ROLLBACK":"DO_NOTHING", Changes:second?entries.slice(20):entries.slice(0,20), NextToken:second?undefined:"next-fixture-page" };
        }
        if (operation === "describe-stacks") {
          if (arg("--stack-name") === `${prefix}-delivery`) return { Stacks:[{StackName:delivery.name,StackId:delivery.id,StackStatus:delivery.status,Outputs:pairs(delivery.outputs,"OutputKey","OutputValue")}] };
          const role=outcome==="wrong-role"||outcome==="wrong-final-role"&&executed?"foreign":outcome==="role-pending"&&!executed||outcome==="missing-final-role"&&executed?undefined:delivery.outputs.ProvisioningRoleArn;
          return { Stacks:[{ StackName:prefix,StackId:stackId,ChangeSetId:executed?changeSetId:undefined,RoleARN:role,StackStatus:executed?outcome==="failed-stack"?"CREATE_FAILED":"CREATE_COMPLETE":"REVIEW_IN_PROGRESS",Tags:pairs(review.tags,"Key","Value"),Parameters:pairs(review.parameters,"ParameterKey","ParameterValue"),Outputs:pairs(outputs,"OutputKey","OutputValue").filter(p=>!(outcome==="hold-output"&&executed&&p.OutputKey==="EnableRuntime")) }] };
        }
        if (operation === "get-template") {
          templateReads++;
          if (outcome === "late-file" && templateReads === 1) await writeFile(packageFile,JSON.stringify({...packaged,Description:"tampered"}));
          if (outcome === "late-request" && templateReads === 1) await writeFile(requestFile!,JSON.stringify({...request,RoleARN:"tampered"}));
          return {TemplateBody:outcome==="late-template"&&templateReads>1?{...packaged,Description:"tampered"}:packaged};
        }
        if (operation === "execute-change-set") { executed=true; if(outcome==="unknown")throw new Error("Synthetic lost execution result"); return {}; }
        if (operation === "list-stack-resources") {
          const entries=Object.entries(review.members).map(([LogicalResourceId,ResourceType])=>({LogicalResourceId,ResourceType,PhysicalResourceId:LogicalResourceId,ResourceStatus:"CREATE_COMPLETE"}));
          if(outcome==="member-readback")entries.pop();
          const second=args.includes("--next-token");return {StackResourceSummaries:second?entries.slice(20):entries.slice(0,20),NextToken:second?undefined:"members-page"};
        }
        if (operation === "get-function-configuration") { const purpose=arg("--function-name").slice(`${prefix}-`.length);return {State:"Active",LastUpdateStatus:"Successful",Role:`arn:aws:iam::000000000000:role/${prefix}-${purpose==="api"?"api":"jobs"}-role`,Environment:{Variables:resolveLambdaEnvironment(packaged,runtimeFunctionIds[purpose],review.parameters,"000000000000","ap-southeast-2")}}; }
        if(operation==="get-function-concurrency")return {ReservedConcurrentExecutions:outcome==="runtime-active"?1:0};
        if(operation==="list-schedules")return {Schedules:["update-fx-rates","update-prices","fundrock-nav","portfolio-snapshots","backup-ledger-data"].map(x=>({Name:`${prefix}-${x}`,State:"DISABLED"}))};
        if(operation==="get-schedule"){
          const arns=Object.fromEntries(Object.entries({UpdateFxRatesFunction:"update-fx-rates",UpdatePricesFunction:"update-prices",GeneratePortfolioSnapshotsFunction:"portfolio-snapshots",BackupLedgerDataFunction:"backup-ledger-data"}).map(([id,name])=>[id,`arn:aws:lambda:ap-southeast-2:000000000000:function:${prefix}-${name}`]));arns.SchedulerExecutionRole=`arn:aws:iam::000000000000:role/${prefix}-scheduler-role`;
          for(const resource of Object.values(packaged.Resources as Record<string,JsonObject>))if(resource.Type==="AWS::Scheduler::Schedule"){const expected=resolveSchedule(resource.Properties,{...review.parameters,JobsScheduleGroup:`${prefix}-jobs`},arns) as JsonObject;if(expected.Name===arg("--name"))return expected;}
        }
        if(operation==="get-api")return {};
        if(operation==="list-distributions")return {DistributionList:{Items:[...review.expectations.existingCloudFrontDistributionArns,`arn:aws:cloudfront::000000000000:distribution/${outputs.WebDistributionId}`].map(ARN=>({ARN}))}};
        throw new Error(`Unexpected synthetic application operation ${operation}`);
      }) as AwsCommand;
      const adapter=createProvisioningDependencies(review.target,review.expectations,aws,"application",review.attempt,{},proof,{directory,probe,stateTransport:transport,applicationReview:review,pause:async()=>{throw new Error("Unexpected application polling deadline");}});
      const deps={...adapter,revalidate:async()=>{},package:async()=>packageFile,journal:async(entry:Record<string,unknown>)=>{if(outcome==="acceptance-journal"&&entry.status==="prepared")throw new Error("Synthetic final acceptance receipt failure");await adapter.journal(entry);}};
      const success=outcome==="success"||outcome==="role-pending";
      if(success)await assert.doesNotReject(()=>provisionNewTest(proof,"application",deps));else await assert.rejects(()=>provisionNewTest(proof,"application",deps));
      assert.equal(values.size,success?0:1,`${outcome}: incomplete application acceptance retains the owner lock`);
      assert.equal(events.includes("unlock"),success);
      if(!["success","role-pending","missing-final-role","wrong-final-role","member-readback","runtime-active","hold-output","acceptance-journal","unknown","failed-stack"].includes(outcome))assert(!executed,`${outcome}: drift must be rejected before execution`);
      if(outcome.startsWith("upload-")||outcome==="occupied-object")assert.equal(events.filter(x=>x==="s3api/put-object").length,1,"No hidden upload retry/adoption");
      if(outcome==="success"){
        const before=(await readFile(join(directory,"journal.jsonl"),"utf8"));
        await assert.rejects(()=>adapter.lock(),"Completed attempt directory cannot be reused");
        assert.equal(await readFile(join(directory,"journal.jsonl"),"utf8"),before,"Replay refusal preserves prior evidence");
      }
      assert(!events.some(x=>/delete-stack|delete-object|put-role|cancel/.test(x)),"Creation safety never performs cleanup or permission expansion");
    }
    const {review}=await applicationReviewFixture();
    assert.throws(()=>validateApplicationReview(undefined,review.target,review.expectations,review.attempt));
    for(const mutation of [{...review,target:{...review.target,enableRuntime:true}},{...review,attempt:"another-attempt"},{...review,members:{Foreign:"AWS::Route53::RecordSet"}}])assert.throws(()=>validateApplicationReview(mutation,review.target,review.expectations,review.attempt));
    assert.throws(()=>assertApplicationChanges([{logicalId:"Foreign",type:"AWS::S3::Bucket",action:"Add",replacement:"False"}],review.members));
    const entry={logicalId:"ApiFunction",type:"AWS::Lambda::Function",action:"Add" as const,replacement:"False" as const};
    for(const mutation of [{...entry,action:"Import" as const},{...entry,action:"Remove" as const},{...entry,replacement:"True" as const},{...entry,type:"AWS::S3::Bucket"},{...entry,physicalId:"existing"}])assert.throws(()=>assertApplicationChanges([mutation],{ApiFunction:"AWS::Lambda::Function"}));
  } finally { await rm(root,{recursive:true,force:true}); }
}
