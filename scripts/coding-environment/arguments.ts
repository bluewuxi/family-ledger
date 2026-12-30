export interface CommandInput { command: string; options: Record<string, string[]>; json: boolean }
export function parseArguments(args: string[]): CommandInput {
  const input = [...args];
  if (input[0] === '--') input.shift();
  const verb = input.shift();
  const command = verb === 'task' ? `task ${input.shift()}` : verb;
  const schemas: Record<string, { allowed: string[]; required: string[]; repeat?: string[]; json?: boolean }> = {
    doctor: { allowed: ['client'], required: [], json: true },
    'task start': { allowed: ['id', 'path', 'contract'], required: ['id', 'path', 'contract'], repeat: ['path', 'contract'] },
    'task save': { allowed: ['id', 'brief'], required: ['id', 'brief'] },
    'task inspect': { allowed: ['id'], required: ['id'], json: true },
  };
  if (!command || !schemas[command]) throw new Error('Unknown command');
  const schema = schemas[command], options: Record<string, string[]> = {};
  let json = false;
  while (input.length) {
    const flag = input.shift()!;
    if (flag === '--json' && schema.json && !json) { json = true; continue; }
    const name = flag.slice(2);
    if (!flag.startsWith('--') || !schema.allowed.includes(name) || options[name] && !schema.repeat?.includes(name)) throw new Error('Unknown or repeated option');
    const value = input.shift();
    if (!value || value.startsWith('--') || /[\r\n\0]/.test(value)) throw new Error('Missing or invalid option value');
    (options[name] ??= []).push(value);
  }
  if (schema.required.some(name => !options[name])) throw new Error('Required option missing');
  if (command === 'doctor') {
    if (options.client && !['generic', 'codex', 'opencode'].includes(options.client[0])) throw new Error('Invalid client selection');
    options.client ??= ['generic'];
  }
  return { command, options, json };
}
