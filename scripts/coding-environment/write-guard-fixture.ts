import assert from 'node:assert/strict';
import { join } from 'node:path';
import { setImmediate as nextTurn } from 'node:timers/promises';
import { spawnSync } from 'node:child_process';
import { existsSync, linkSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { probeEnvironment } from './tools';
import { entry, hookPath, pluginPath, pluginSource, registration, validateGuard } from './guard-registration';
import plugin, { type Before } from './opencode-write-guard';
import { headState, reasons } from './git-write-guard.mts';

export async function verifyWriteGuard(root: string, git: (args: string[]) => string, put: (path: string, data: string) => void) {
  const cwd = join(root, 'scripts');
  const definition = registration(root);
  const handler = definition.hooks.PreToolUse[0].hooks[0];
  const register = () => put(hookPath, JSON.stringify(definition, null, 2));
  register();
  assert(!validateGuard(root, true));
  put(pluginPath, pluginSource);
  assert(validateGuard(root, true));
  for (const key of ['apply_patch', 'PreToolUse', 'block', 'node -e']) {
    put(hookPath, JSON.stringify(definition, null, 2).replace(key, 'bad'));
    assert(!validateGuard(root, true));
  }
  register();
  put('.opencode/plugins/duplicate.ts', pluginSource);
  assert(!validateGuard(root, true));
  rmSync(join(root, '.opencode/plugins/duplicate.ts'));
  rmSync(join(root, pluginPath));
  linkSync(join(root, entry), join(root, pluginPath));
  assert(!validateGuard(root, true));
  rmSync(join(root, pluginPath));
  put(pluginPath, pluginSource);
  assert(validateGuard(root, true));

  const ok = { status: 0, signal: null, stdout: 'refs/heads/task/check\n', stderr: '' };
  for (const change of [{ status: 2 }, { status: 1 }, { signal: 'SIGTERM' }, { stderr: 'warning' },
    { error: new Error('timeout') }, { status: 1, stdout: '', stderr: 'error' },
    ...['', 'refs/tags/v1', 'refs/heads/', 'refs/heads/a b', 'refs/heads/a\nb'].map(stdout => ({ stdout }))]) {
    assert.equal(headState(cwd, () => ({ ...ok, ...change })), 'unverified');
  }
  assert.equal(headState(cwd, () => { throw new Error(); }), 'unverified');
  const env = { ...probeEnvironment(process.env), GIT_DIR: 'missing', GIT_WORK_TREE: 'missing' };
  const event = (directory: string, patch = 'PRIVATE_SENTINEL') => JSON.stringify({
    hook_event_name: 'PreToolUse', tool_name: 'apply_patch', cwd: directory, tool_input: { command: patch },
  });
  const launch = (input: string, directory = cwd, timeout = 6000) =>
    spawnSync(handler.command, { shell: true, windowsHide: true, cwd: directory, input, env, timeout, encoding: 'utf8' });
  const codex = (input: string, directory = cwd) => {
    const result = launch(input, directory);
    assert.equal(result.status, 0);
    assert(!result.stderr && !result.stdout.includes('PRIVATE_SENTINEL'));
    if (!result.stdout) return;
    const output = JSON.parse(result.stdout);
    const reason = output.hookSpecificOutput.permissionDecisionReason;
    assert.deepEqual(output, { hookSpecificOutput: {
      hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason,
    } });
    return reason;
  };
  for (const input of ['{', '{}', event('.'), event(cwd, ''), event(cwd).replace('command', 'patch'), event(cwd).replace('apply_patch', 'read'), event(join(cwd, 'absent'))])
    assert.equal(codex(input), reasons.unverified);
  assert.equal(codex(event(cwd), root), undefined);
  assert.equal((launch(event(cwd), cwd, 1).error as NodeJS.ErrnoException)?.code, 'ETIMEDOUT');
  const callbacks: Before[] = [];
  let probes = 0;
  const location = { get directory() { probes++; return directory; } };
  let directory = cwd;
  const setupResult = await plugin.setup({ location, tool: { async hook(name, callback) {
    assert.equal(name, 'execute.before');
    await nextTurn();
    callbacks.push(callback);
    return { dispose: async () => {} };
  } } });
  assert.equal(setupResult, undefined);
  assert.equal(callbacks.length, 1, 'Setup must wait for registration to finish');
  const failure = new Error('Synthetic registration failure');
  await assert.rejects(plugin.setup({ location, tool: { async hook() {
    await nextTurn();
    throw failure;
  } } }), (error: unknown) => error === failure);
  const before = callbacks[0];
  const savedPath = process.env.PATH;
  try {
    process.env.PATH = join(root, 'no-git');
    await assert.rejects(before({ tool: 'write', input: {} }), { message: reasons.unverified });
  } finally { process.env.PATH = savedPath; }
  const snapshot = () => readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter(path => path.split(/[\\/]/)[0] !== '.git').sort().map(path => {
      const file = join(root, path);
      return [path, statSync(file).isDirectory() ? null : readFileSync(file, 'utf8')];
    });
  const original = git(['branch', '--show-current']).trim();
  const revision = git(['rev-parse', 'HEAD']);
  git(['branch', 'task/guard']);
  git(['branch', 'codex/retained']);
  for (const [target, expected] of [['task/guard', 'attached'], ['--detach', 'detached'], ['codex/retained', 'attached']] as const) {
    git(['switch', target]);
    assert.equal(git(['rev-parse', 'HEAD']), revision);
    assert.equal(headState(cwd), expected);
    process.env.GIT_DIR = 'missing';
    process.env.GIT_WORK_TREE = 'missing';
    try {
      const result = await before({ tool: 'patch', input: {} }).then(() => undefined, (error: Error) => error.message);
      assert.equal(result, expected === 'attached' ? undefined : reasons.detached);
    } finally {
      delete process.env.GIT_DIR;
      delete process.env.GIT_WORK_TREE;
    }
    for (const tool of ['read', 'shell', 'worktree_remove', 'edit_more']) {
      assert(!new RegExp(definition.hooks.PreToolUse[0].matcher).test(tool));
      await before({ tool, input: null });
    }
    for (const tool of ['apply_patch', 'patch', 'write', 'edit']) {
      const operations = tool === 'write' ? ['create'] : tool === 'edit' ? ['update'] :
        ['create', 'update', 'delete', 'move', 'multi'];
      for (const op of operations) {
        const name = tool + '-' + target.replaceAll('/', '-') + '-' + op;
        const file = 'scripts/' + name;
        const added = name + '-dir/new';
        if (op !== 'create') put(file, 'old\n');
        const update = '*** Update File: ' + name + '\n' +
          (op === 'move' ? '*** Move to: ' + name + '-moved\n' : '') + '@@\n-old\n+new\n';
        const create = '*** Add File: ' + added + '\n+new\n';
        const patch = '*** Begin Patch\n' + (op === 'create' ? create : op === 'delete' ?
          '*** Delete File: ' + name + '\n' : op === 'multi' ? update + create : update) + '*** End Patch';
        const input = Object.freeze(tool === 'edit' ? { filePath: name, oldString: 'old', newString: 'new' } :
          tool === 'write' ? { filePath: added, content: 'new\n' } : { patchText: patch });
        const prior = snapshot();
        const index = git(['ls-files', '--stage']);
        const reason = tool === 'apply_patch' ? codex(event(cwd, patch)) :
          await before(Object.freeze({ tool, input })).then(() => undefined, (error: Error) => error.message);
        let writes = 0;
        const dispatch = (permission: 'allow' | 'ask' | 'deny') => {
          if (reason) return 'blocked';
          if (permission !== 'allow') return permission;
          writes++;
          if (op === 'create' || op === 'multi') put('scripts/' + added, 'new\n');
          if (op === 'delete' || op === 'move') rmSync(join(root, file));
          if (op === 'move') put(file + '-moved', 'new\n');
          if (op === 'update' || op === 'multi') put(file, 'new\n');
          return permission;
        };
        assert.equal(reason, expected === 'attached' ? undefined : reasons.detached);
        for (const permission of ['ask', 'deny', 'allow'] as const)
          assert.equal(dispatch(permission), reason ? 'blocked' : permission);
        assert.equal(writes, reason ? 0 : 1);
        assert.equal(git(['ls-files', '--stage']), index);
        if (reason) assert.deepEqual(snapshot(), prior);
        else {
          const next = new Map(prior as [string, string | null][]);
          const path = (relative: string) => join('scripts', relative);
          if (op === 'create' || op === 'multi') {
            next.set(path(name + '-dir'), null);
            next.set(path(added), 'new\n');
          }
          if (op === 'move' || op === 'delete') next.delete(path(name));
          if (op === 'move') next.set(path(name + '-moved'), 'new\n');
          if (op === 'update' || op === 'multi') next.set(path(name), 'new\n');
          assert.deepEqual(new Map(snapshot() as [string, string | null][]), next);
        }
      }
    }
  }
  git(['switch', original]);
  assert.equal(probes, 25);
  directory = 'relative';
  await assert.rejects(before({ tool: 'edit', input: {} }), { message: reasons.unverified });
  const source = readFileSync(join(root, entry), 'utf8');
  rmSync(join(root, entry));
  assert.notEqual(launch(event(cwd)).status, 0);
  put(entry, source);
  rmSync(join(root, hookPath));
  rmSync(join(root, '.opencode/plugins'), { recursive: true });
  assert(!existsSync(join(root, hookPath)));
}
