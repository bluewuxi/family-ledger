import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { baseline, taskPath, readJson, object, string } from '../coding-environment/records';
import { normalizePath, privatePath } from '../coding-environment/paths';
import { captureWorkspace, digest } from '../coding-environment/workspace';
import { captureCheckInputs, runtimeIdentity, type CheckInputSnapshot } from './inputs';
import { loadRegistry, type VerificationCheck } from './registry';

type Status = 'passed' | 'failed' | 'blocked' | 'not-run';
export interface CheckRunEvidence {
  version: 1; id: string; taskId: string; checkId: string; command: string; definitionFingerprint: string;
  status: Status; workspaceFingerprint: string; before?: CheckInputSnapshot; after?: CheckInputSnapshot;
  runtime: ReturnType<typeof runtimeIdentity>; timestamp: string;
}
export interface EvidenceCheck { id: string; command?: string; status: Status; workspaceFingerprint: string; inputEvidenceRef?: string }
export interface CheckCurrency { id: string; currency: 'current' | 'stale' | 'unsupported'; reasons: string[] }
const hash = (value: unknown) => { if (typeof value !== 'string' || !/^[a-f0-9]{64}$/.test(value)) throw new Error('Invalid evidence hash'); };
function runtime(value: unknown): void { object(value, ['node', 'platform', 'arch']); Object.values(value).forEach(string); }
export function definitionIdentity(check: VerificationCheck): string { return digest(JSON.stringify(check)); }
export function taskWorkspace(root: string, id: string) { return captureWorkspace(root, baseline(root, id).scope); }
export function persistEvidence(root: string, taskId: string, check: VerificationCheck, state: { status: Status; workspaceFingerprint: string; before?: CheckInputSnapshot; after?: CheckInputSnapshot }): string {
  baseline(root, taskId);
  const id = randomUUID(), ref = `checks/${id}.json`, directory = taskPath(root, taskId, 'checks');
  mkdirSync(directory, { recursive: true });
  const evidence: CheckRunEvidence = { version: 1, id, taskId, checkId: check.id, command: check.command ?? check.steps.map(s => `${s.tool} ${s.args.join(' ')}`).join(' && '), definitionFingerprint: definitionIdentity(check), ...state, runtime: runtimeIdentity(), timestamp: new Date().toISOString() };
  const text = JSON.stringify(evidence);
  if (Buffer.byteLength(text) > 2 * 1024 * 1024) throw new Error('Evidence exceeds local record limit');
  const temporary = taskPath(root, taskId, `checks/${id}.tmp`), target = taskPath(root, taskId, ref);
  try { writeFileSync(temporary, `${text}\n`, { flag: 'wx', mode: 0o600 }); taskPath(root, taskId, ref); renameSync(temporary, target); }
  finally { if (existsSync(temporary)) rmSync(temporary); }
  return ref;
}
function snapshot(value: unknown, checkId: string): asserts value is CheckInputSnapshot {
  if (!value || typeof value !== 'object') throw new Error('Invalid input snapshot');
  const v = value as CheckInputSnapshot;
  if (v.version !== 1 || v.checkId !== checkId) throw new Error('Snapshot identity mismatch');
  if (v.mode === 'workspace') {
    object(v, ['version', 'mode', 'checkId', 'workspaceFingerprint', 'reasons']); hash(v.workspaceFingerprint);
    if (!Array.isArray(v.reasons) || !v.reasons.length) throw new Error('Invalid fallback reasons'); v.reasons.forEach(string); return;
  }
  object(v, ['version', 'mode', 'checkId', 'definitionFingerprint', 'inputFingerprint', 'head', 'branch', 'entries', 'runtime']);
  if (v.mode !== 'scoped') throw new Error('Unsupported snapshot');
  hash(v.definitionFingerprint); hash(v.inputFingerprint); string(v.head); string(v.branch); runtime(v.runtime);
  if (!Array.isArray(v.entries) || !v.entries.length) throw new Error('Invalid snapshot inventory');
  let previous = '';
  for (const entry of v.entries) {
    object(entry, ['path', 'contentHash'], ['indexHash']); string(entry.path);
    if (normalizePath(entry.path) !== entry.path || privatePath(entry.path) || entry.path <= previous) throw new Error('Invalid input path order');
    previous = entry.path; hash(entry.contentHash); if (entry.indexHash !== undefined) hash(entry.indexHash);
  }
  const canonical = { version: v.version, mode: v.mode, checkId: v.checkId, definitionFingerprint: v.definitionFingerprint, head: v.head, branch: v.branch, entries: v.entries, runtime: v.runtime };
  if (digest(JSON.stringify(canonical)) !== v.inputFingerprint) throw new Error('Input fingerprint mismatch');
}
export function readEvidence(root: string, taskId: string, check: EvidenceCheck): CheckRunEvidence {
  if (!check.inputEvidenceRef || !/^checks\/[a-f0-9-]{36}\.json$/.test(check.inputEvidenceRef)) throw new Error('Invalid input evidence reference');
  const value = readJson(taskPath(root, taskId, check.inputEvidenceRef));
  object(value, ['version', 'id', 'taskId', 'checkId', 'command', 'definitionFingerprint', 'status', 'workspaceFingerprint', 'runtime', 'timestamp'], ['before', 'after']);
  if (value.version !== 1 || value.taskId !== taskId || value.checkId !== check.id || value.command !== check.command || value.status !== check.status || value.workspaceFingerprint !== check.workspaceFingerprint || `checks/${value.id}.json` !== check.inputEvidenceRef) throw new Error('Evidence does not match original verification record');
  if (!['passed', 'failed', 'blocked', 'not-run'].includes(value.status as string)) throw new Error('Invalid evidence outcome');
  string(value.command); hash(value.definitionFingerprint); hash(value.workspaceFingerprint); runtime(value.runtime);
  if (typeof value.timestamp !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value.timestamp) || !Number.isFinite(Date.parse(value.timestamp))) throw new Error('Invalid evidence time');
  if (value.before !== undefined) snapshot(value.before, check.id);
  if (value.after !== undefined) snapshot(value.after, check.id);
  if ((value.status === 'passed' || value.status === 'failed') && (!value.before || !value.after)) throw new Error('Executed outcome requires before and after evidence');
  if (value.status === 'not-run' && (value.before || value.after)) throw new Error('Unstarted check cannot have input proof');
  return value as unknown as CheckRunEvidence;
}
export function inspectCheckCurrency(root: string, taskId: string, check: EvidenceCheck, workspaceFingerprint: string, excluded: boolean): CheckCurrency {
  const result = (currency: CheckCurrency['currency'], reason: string): CheckCurrency => ({ id: check.id, currency, reasons: [reason] });
  const evidence = check.inputEvidenceRef ? readEvidence(root, taskId, check) : undefined;
  if (check.status !== 'passed') return result('unsupported', 'No successful run recorded.');
  if (!evidence) return result(check.workspaceFingerprint === workspaceFingerprint && !excluded ? 'current' : 'stale', 'Whole-workspace fallback without scoped run evidence.');
  const currentCheck = loadRegistry(root).checks.find(c => c.id === check.id);
  if (!currentCheck) return result(check.workspaceFingerprint === workspaceFingerprint && !excluded ? 'current' : 'stale', 'Unregistered check uses whole-workspace fallback.');
  if (definitionIdentity(currentCheck) !== evidence.definitionFingerprint) return result('stale', 'Executable definition changed.');
  let current: CheckInputSnapshot;
  try { current = captureCheckInputs(root, check.id); }
  catch { return result('unsupported', 'Effect audit or input prerequisites are not current.'); }
  if (JSON.stringify(evidence.runtime) !== JSON.stringify(runtimeIdentity())) return result('stale', 'Runtime identity changed.');
  if (evidence.before?.mode === 'scoped' && evidence.after?.mode === 'scoped' && current.mode === 'scoped') {
    return result(evidence.before.inputFingerprint === evidence.after.inputFingerprint && current.inputFingerprint === evidence.before.inputFingerprint ? 'current' : 'stale', 'Compared original before/after and current scoped inputs.');
  }
  if (evidence.before?.mode === 'scoped' || evidence.after?.mode === 'scoped') return result('unsupported', 'Scoped input coverage is unavailable or changed during execution.');
  return result(evidence.before?.mode === 'workspace' && evidence.after?.mode === 'workspace' && evidence.before.workspaceFingerprint === evidence.after.workspaceFingerprint && check.workspaceFingerprint === workspaceFingerprint && !excluded ? 'current' : 'stale', 'Whole-workspace run currency.');
}
