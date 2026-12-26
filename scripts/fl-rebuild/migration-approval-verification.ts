import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { assertManifest, encodeState, sha256 } from "../deployment-policy";
import { approvedMigrations, lockMigrationApproval, prepareMigrationApproval } from "./migration-approval";

export async function verifyMigrationApproval(): Promise<void> {
  let releases = 0;
  const acquire = async () => async () => { releases++; };
  const checked = "checked";
  await assert.rejects(lockMigrationApproval(undefined, acquire, async () => checked), /preflight/);
  for (const read of [async () => "new", async () => undefined, async () => { throw new Error("Synthetic read failure"); }]) {
    await assert.rejects(lockMigrationApproval(checked,acquire,read));
  }
  assert.equal(releases,3);
  const unlock = await lockMigrationApproval(checked,acquire,async () => checked);
  assert.equal(releases,3);
  await unlock();
  assert.equal(releases,4);
  const root = mkdtempSync(join(tmpdir(), "ledger-migration-gate-"));
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^GIT_/i.test(k)));
  const git = (...args: string[]) => execFileSync("git", ["-c","core.autocrlf=false","-c","user.name=Fixture",
    "-c","user.email=fixture@example.invalid","-c","commit.gpgSign=false", ...args], {
    cwd: root, windowsHide: true, encoding: "utf8", stdio: "pipe",
    env: {...env, GIT_CONFIG_NOSYSTEM:"1", GIT_CONFIG_GLOBAL:join(root,"no-global-config")}
  }).trim();
  const sql = "supabase/migrations/one.sql";
  const files = { [sql]: sha256("select 1;\n") };
  try {
    git("init","--quiet","--template=","--object-format=sha1");
    mkdirSync(join(root,"supabase","migrations"),{recursive:true});
    writeFileSync(join(root,sql),"select 1;\n");
    const snapshot = (parent?: string) => {
      git("add","-A");
      const sha = git("commit-tree",git("write-tree"),...(parent ? ["-p",parent] : []),"-m","fixture");
      git("update-ref","HEAD",sha);
      return sha;
    };
    const first = snapshot();
    const value = prepareMigrationApproval(first,"fixture",root);
    assert.equal(value,first);
    assert.equal(Buffer.byteLength(value),40);
    assert.deepEqual(approvedMigrations(value,first,root),files);
    assert.throws(()=>prepareMigrationApproval(first," ",root));
    writeFileSync(join(root,"application.txt"),"unrelated");
    assert.throws(()=>prepareMigrationApproval(first,"fixture",root));
    const next = snapshot(first);
    assert.throws(()=>prepareMigrationApproval(first,"fixture",root));
    assert.deepEqual(approvedMigrations(first,next,root),files);
    assert.throws(()=>approvedMigrations(first,first,root));
    for (const bad of ["",first.slice(0,8),first+" ", "HEAD","0".repeat(40),git("rev-parse","HEAD^{tree}"),
      "br1:invalid",encodeState({files:{}})]) assert.throws(()=>approvedMigrations(bad,next,root));
    for (const record of [encodeState({files}), gzipSync(JSON.stringify({files})).toString("base64")]) {
      const old = approvedMigrations(record,next,root);
      assert.deepEqual(old,files);
      assert.throws(()=>assertManifest({...files,[sql]:sha256("changed")},old,"migrations"));
    }
    const sibling = snapshot();
    assert.throws(()=>approvedMigrations(first,sibling,root));
    const change = (action: () => void) => {
      git("restore","--source",next,"--staged","--worktree","--",".");
      action();
      const target = snapshot(next);
      assert.throws(()=>approvedMigrations(first,target,root),/Migration changes/);
      return target;
    };
    change(()=>writeFileSync(join(root,sql),"select 2;"));
    change(()=>git("mv",sql,"supabase/migrations/other.sql"));
    change(()=>rmSync(join(root,sql)));
    const large = change(()=>{
      for(let i=0;i<100;i++) writeFileSync(join(root,"supabase/migrations",i+".sql"),sha256(String(i)));
    });
    const expanded = approvedMigrations(prepareMigrationApproval(large,"fixture",root),large,root);
    assert.equal(Object.keys(expanded).length,101);
    assert.throws(()=>encodeState({files:expanded}),/exceeds SSM/);
    assert.throws(()=>approvedMigrations(first,large,join(root,"absent")));
  } finally {
    rmSync(root,{recursive:true,force:true});
  }
}
