import { execFileSync, spawnSync } from "node:child_process";
import { decodeState, sha256, type Manifest } from "../deployment-policy";

const directory = "supabase/migrations";
const fullSha = /^[0-9a-f]{40}$/;

function gitEnvironment() {
  const env = { ...process.env, GIT_NO_LAZY_FETCH: "1", GIT_TERMINAL_PROMPT: "0" };
  // Bind plumbing to this checkout even when invoked from another Git process.
  for (const name of ["GIT_DIR","GIT_WORK_TREE","GIT_INDEX_FILE","GIT_COMMON_DIR","GIT_OBJECT_DIRECTORY","GIT_ALTERNATE_OBJECT_DIRECTORIES"]) {
    delete (env as NodeJS.ProcessEnv)[name];
  }
  return env;
}

function git(root: string, ...args: string[]): Buffer {
  return execFileSync("git", ["--no-replace-objects", ...args], {
    cwd: root, stdio: ["ignore", "pipe", "pipe"], windowsHide: true, maxBuffer: 32 * 1024 * 1024,
    env: gitEnvironment()
  });
}

function requireCommit(root: string, sha: string): void {
  if (!fullSha.test(sha) || git(root, "cat-file", "-t", sha).toString().trim() !== "commit") {
    throw new Error("Expected a full, locally available migration commit SHA.");
  }
}

// Rebuild the independent file hashes from Git blobs. The publisher still compares
// them to the checked-out files, including when approval and deployment SHAs match.
function committedMigrations(root: string, sha: string): Manifest {
  const tree = git(root, "ls-tree", "-rz", sha, "--", directory).toString().split("\0").filter(Boolean);
  if (!tree.length) throw new Error("Missing migration tree.");
  const files: Manifest = {};
  for (const entry of tree) {
    const match = /^100(?:644|755) blob ([0-9a-f]{40})\t(supabase\/migrations\/[^\r\n\t]+)$/.exec(entry);
    if (!match || Object.hasOwn(files, match[2])) throw new Error("Invalid migration tree entry.");
    files[match[2]] = sha256(git(root, "cat-file", "blob", match[1]));
  }
  return files;
}

/** Prepare the operator's parameter value only. Evidence belongs in the release record. */
export function prepareMigrationApproval(verified: string, evidence: string, root = process.cwd()): string {
  requireCommit(root, verified);
  if (!evidence.trim() || git(root, "rev-parse", "HEAD").toString().trim() !== verified ||
      git(root, "status", "--porcelain", "--untracked-files=all").length) {
    throw new Error("Migration registration requires evidence and the clean verified HEAD.");
  }
  committedMigrations(root, verified);
  return verified;
}

export function approvedMigrations(value: string, target: string, root = process.cwd()): Manifest {
  if (!fullSha.test(value)) {
    // Only the two historical encodings can enter the legacy comparison.
    if (!/^(?:br1:|H4sI)[A-Za-z0-9+/]+={0,2}$/.test(value)) throw new Error("Invalid migration approval.");
    const legacy = decodeState<{ files?: Manifest }>(value);
    if (!legacy?.files || Array.isArray(legacy.files) || !Object.keys(legacy.files).length ||
        !Object.entries(legacy.files).every(([path, hash]) =>
          path.startsWith(directory + "/") && typeof hash === "string" && /^[0-9a-f]{64}$/.test(hash))) {
      throw new Error("Incomplete legacy migration approval.");
    }
    return legacy.files;
  }
  try {
    requireCommit(root, value);
    requireCommit(root, target);
    if (git(root, "rev-parse", "HEAD").toString().trim() !== target) throw new Error("Wrong release checkout.");
    git(root, "merge-base", "--is-ancestor", value, target);
  } catch {
    throw new Error("Cannot verify the migration approval commit and release ancestry.");
  }
  const diff = spawnSync("git", ["--no-replace-objects", "diff", "--quiet", "--no-ext-diff", "--no-textconv",
    "--ignore-submodules=none", value, target, "--", directory], { cwd: root, env: gitEnvironment(), windowsHide: true, stdio: "ignore" });
  if (diff.status === 1) throw new Error("Migration changes require independent verification and registration.");
  if (diff.status !== 0 || diff.error) throw new Error("Migration Git comparison failed.");
  return committedMigrations(root, value);
}

/** Registration uses the same owner lock. Reject a change between preflight and acquisition. */
export async function lockMigrationApproval(checked: string | undefined,
  acquire: () => Promise<() => Promise<void>>, read: () => Promise<string | undefined>) {
  if (!checked) throw new Error("Missing migration approval preflight.");
  const unlock = await acquire();
  try {
    if (await read() !== checked) throw new Error("Migration approval changed before locking.");
    return unlock;
  } catch (error) {
    await unlock();
    throw error;
  }
}
