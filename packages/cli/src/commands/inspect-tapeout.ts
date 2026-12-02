import { inspectTapeoutAsset } from '@atropyle/mcp/ops';
import { createAtropyle } from '@atropyle/sdk';
import type { Command } from 'commander';
import { collect } from '../args';
import { deploymentFor, sdkOptionsFor, verifyGroups } from '../client';
import { action, type Ctx } from '../context';
import { EXIT, UsageError } from '../exit';
import { formatInspectTapeout } from '../format';
import { emit } from '../output';

interface Flags {
  files?: string;
  token?: string[];
  verifyRpc?: string[];
}

/** --files: 0 to 500. */
function filesArg(value: string | undefined): number | undefined {
  if (value === undefined) return undefined;
  if (!/^\d{1,3}$/.test(value) || Number(value) > 500) throw new UsageError('--files must be a number from 0 to 500.');
  return Number(value);
}

export function registerInspectTapeout(program: Command, ctx: Ctx): void {
  program
    .command('inspect-tapeout')
    .description(
      'a TapeOut circuit as an asset: who holds its NFT, its ERC-6551 container, the DeWEB site files in it and its balances, read through two RPC operators',
    )
    .argument('<ref>', 'a DeWEB name (4.2.440.tape), a tapekit.org gateway URL, or <processor>:<circuit id>')
    .option('--files <n>', 'site files whose details are read (0 to 500); the others are counted', '100')
    .option('--token <addr>', "an ERC-20 balance to read besides the deployment's fee tokens; repeat for each", collect)
    .option('--verify-rpc <url>', 'an RPC operator; repeat for each; replaces the deployment list', collect)
    .action(
      action(ctx, 'inspect-tapeout', async (g, cmd, ref: string) => {
        const o = cmd.opts<Flags>();
        const maxFiles = filesArg(o.files);
        const choice = { verifyRpc: o.verifyRpc ?? [] };
        const deployment = await deploymentFor(g, ctx.io);
        const options = await sdkOptionsFor(g, ctx.io, { ...choice, deployment });
        const out = await inspectTapeoutAsset(
          createAtropyle(options),
          { ref, ...(maxFiles === undefined ? {} : { maxFiles }), ...(o.token ? { tokens: o.token } : {}) },
          options.verifyTransports
            ? { transports: options.verifyTransports, operators: verifyGroups(deployment, choice) }
            : { operators: verifyGroups(deployment, choice) },
        );
        emit(ctx, g, out, formatInspectTapeout);
        return EXIT.ok;
      }),
    );
}
