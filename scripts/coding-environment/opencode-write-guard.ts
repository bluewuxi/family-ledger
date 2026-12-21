import { headState, reasons } from './git-write-guard.mts';

export type Before = (event: { tool: string; input: unknown }) => Promise<void>;
type Context = {
  location: { directory: string };
  tool: { hook(name: 'execute.before', callback: Before): Promise<{ dispose(): Promise<void> }> };
};

export default {
  id: 'family-ledger-git-write-guard',
  async setup(ctx: Context): Promise<void> {
    await ctx.tool.hook('execute.before', async ({ tool }) => {
      if (tool !== 'edit' && tool !== 'write' && tool !== 'patch') return;
      const state = headState(ctx.location?.directory);
      if (state !== 'attached') throw new Error(reasons[state]);
    });
  },
};
