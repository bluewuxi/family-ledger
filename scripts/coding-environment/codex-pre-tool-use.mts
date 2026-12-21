import { headState, reasons } from './git-write-guard.mts';

async function decision() {
  const chunks: Buffer[] = [];
  let size = 0;
  try {
    for await (const chunk of process.stdin) {
      size += chunk.length;
      if (size > 4 * 1024 * 1024) return 'unverified';
      chunks.push(chunk);
    }
    const event = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (event.hook_event_name === 'PreToolUse' && event.tool_name === 'apply_patch' &&
        typeof event.tool_input?.command === 'string' && event.tool_input.command.trim()) {
      return headState(event.cwd);
    }
  } catch { /* Invalid input has the same public response as an unavailable probe. */ }
  return 'unverified';
}

const state = await decision();
if (state !== 'attached') {
  process.stdout.write(JSON.stringify({ hookSpecificOutput: {
    hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reasons[state],
  } }));
}
