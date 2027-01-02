import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { normalizePath, privatePath } from "../coding-environment/paths";

// Keep the publisher independent of the native-TypeScript CI entry point.
function narrativePath(path: string): boolean {
  try {
    return normalizePath(path) === path && !privatePath(path) &&
      !path.split("/").some(part => part.startsWith(".") || /^(agents|skill)\.md$/i.test(part)) &&
      (path === "README.md" || /^docs\/.+\.md$/.test(path));
  } catch { return false; }
}

const fixtures = new Set([
  "scripts/verify-ci-policy.ts",
  "scripts/verify-fl-resources.ts",
  // Files in fl-rebuild require a new delivery approval and a full publication.
]);
const registry = "scripts/verification/registry-data.json";
const commit = /^(?!0{40}$)[a-f0-9]{40}$/;

export function verificationEdits(raw: string): string[] | undefined {
  const entries = raw.split("\0");
  if (entries.pop() !== "" || entries.length % 2) return;
  const paths = new Set<string>();
  for (let i = 0; i < entries.length; i += 2) {
    const path = entries[i + 1];
    if (!/^:100644 100644 [0-9a-f]{40} [0-9a-f]{40} M$/.test(entries[i]) ||
        !/^[a-zA-Z0-9_./-]+$/.test(path) || paths.has(path) ||
        !(fixtures.has(path) || path === registry || narrativePath(path))) return;
    paths.add(path);
  }
  const edited = [...paths].filter(p => fixtures.has(p));
  if (paths.has(registry) && edited.length) return edited;
}

// Both trees must carry the canonical registry. Only the edited files' existing audit hashes can differ.
export function verificationOnly(root: string, base: string, head: string): boolean {
  if (!commit.test(base) || !commit.test(head) || base === head) return false;
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
  const git = (...args: string[]) => new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
    execFileSync("git", ["--no-replace-objects", ...args], {
      cwd: root, windowsHide: true, timeout: 15000, maxBuffer: 8 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"], env: { ...env, GIT_NO_LAZY_FETCH: "1", GIT_TERMINAL_PROMPT: "0" }
    }));
  try {
    if (git("rev-parse", "--is-shallow-repository").trim() !== "false" ||
        git("rev-parse", "--verify", "HEAD").trim() !== head ||
        [base, head].some(id => git("cat-file", "-t", id).trim() !== "commit")) return false;
    git("merge-base", "--is-ancestor", base, head);
    const edits = verificationEdits(git("diff", "--raw", "--no-abbrev", "--no-renames", "--no-ext-diff",
      "--no-textconv", "--ignore-submodules=none", "-z", base, head, "--"));
    if (!edits) return false;
    const blob = (id: string, path: string) => git("cat-file", "blob", id + ":" + path);
    const original = blob(base, registry);
    const expected = JSON.parse(original);
    const serialize = () => JSON.stringify(expected, null, 2) + "\n";
    if (serialize() !== original) return false;
    for (const path of edits) {
      const digest = (id: string) => createHash("sha256").update(blob(id, path).replaceAll("\r\n", "\n")).digest("hex");
      if (expected.auditFiles[path] !== digest(base)) return false;
      expected.auditFiles[path] = digest(head);
    }
    return serialize() === blob(head, registry);
  } catch {
    return false;
  }
}

export function acceptedApplication(success?: string, status?: string): string | undefined {
  if (success === undefined && status === undefined) return; // Initial full publication.
  if (!success || success !== status) throw new Error("TEST release records require reconciliation.");
  const record = JSON.parse(success);
  if (JSON.stringify(record) !== success || Object.keys(record).sort().join() !== "commit,digest,status" ||
      record.status !== "accepted" || typeof record.commit !== "string" || !commit.test(record.commit) ||
      typeof record.digest !== "string" || !/^[a-f0-9]{64}$/.test(record.digest)) {
    throw new Error("Invalid TEST release receipt.");
  }
  return record.commit;
}

interface Preparation {
  stackId: string;
  candidate: string;
  runId: string;
  attempt: string;
  approval: { commit?: string; evidence?: string };
}

// The pinned preparation journals quiescence before registering its exact approved baseline.
// Its journal can only require a full release, never establish accepted application state.
function registeredPreparation(raw: string, context: Preparation): boolean {
  const { stackId, candidate, runId, attempt, approval } = context;
  const match = /^CI ([1-9]\d*)-([1-9]\d*)$/.exec(approval.evidence ?? "");
  if (!match || match[1] !== runId || !/^[1-9]\d*$/.test(attempt) || BigInt(match[2]) > BigInt(attempt) ||
      !commit.test(candidate) || approval.commit !== candidate) return false;
  const run = runId + "-" + match[2];
  const changeSetName = "release-runtime-" + run;
  const entry = JSON.parse(raw);
  const prefix = stackId.split(":stack/")[0] + ":changeSet/" + changeSetName + "/";
  if (entry.changeSetId !== undefined && (typeof entry.changeSetId !== "string" ||
      !entry.changeSetId.startsWith(prefix) || !/^[a-zA-Z0-9-]+$/.test(entry.changeSetId.slice(prefix.length)))) return false;
  return raw === JSON.stringify({ owner: "test-runtime-" + run, commit: candidate, phase: "quiescent",
    stackId, changeSetName, changeSetId: entry.changeSetId });
}

export async function verifyPublicationBase(input: {
  preparation?: Preparation;
  readRelease: () => Promise<{ success?: string; status?: string }>;
  eligible: (base: string) => boolean;
  verifyLive: () => Promise<void>;
  unchanged: () => Promise<boolean>;
}): Promise<string | undefined> {
  const before = await input.readRelease();
  if (before.status && before.status !== before.success && input.preparation &&
      registeredPreparation(before.status, input.preparation)) {
    if (before.success !== undefined) acceptedApplication(before.success, before.success);
    if (!await input.unchanged()) throw new Error("TEST preparation approval changed.");
    return;
  }
  const base = acceptedApplication(before.success, before.status);
  if (!base || !input.eligible(base)) return;
  await input.verifyLive();
  const after = await input.readRelease();
  if (after.success !== before.success || after.status !== before.status || !await input.unchanged())
    throw new Error("TEST publication ownership or approval changed.");
  return base;
}
