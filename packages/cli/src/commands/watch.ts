import { WATCH_MAX_TIMEOUT, watchVault } from '@atropyle/mcp/ops';
import type { Command } from 'commander';
import { addressArg, durationArg } from '../args';
import { clientFor } from '../client';
import { action, type Ctx } from '../context';
import { EXIT, UsageError } from '../exit';
import { formatWatch } from '../format';
import { emit } from '../output';

interface Flags {
  timeout?: string;
  interval?: string;
  fromBlock?: string;
}

function secondsArg(value: string, name: string, min: number, max: number): number {
  const v = durationArg(value, name);
  if (v < min || v > max) throw new UsageError(`${name} must be from ${min}s to ${max}s.`);
  return v;
}

function blockArg(value: string): string {
  const v = value.trim();
  if (!/^\d{1,20}$/.test(v)) throw new UsageError('--from-block must be a block number.');
  return v;
}

export function registerWatch(program: Command, ctx: Ctx): void {
  program
    .command('watch')
    .description(
      "wait for a vault's next event, or a deadline that passes, until the timeout; then print what happened and the next deadline",
    )
    .argument('<vault>', 'vault address')
    .option(
      '--timeout <duration>',
      `wait at most this long, such as 50s or 5m (at most ${WATCH_MAX_TIMEOUT / 60}m)`,
      '50s',
    )
    .option('--interval <duration>', 'time between two polls of the latest block, 2s to 60s', '5s')
    .option('--from-block <n>', 'report events from this block on: the resume.fromBlock of the previous watch')
    .action(
      action(ctx, 'watch', async (g, cmd, vault: string) => {
        const o = cmd.opts<Flags>();
        const input = {
          vault: addressArg(vault, 'vault'),
          timeout: secondsArg(o.timeout ?? '50s', '--timeout', 1, WATCH_MAX_TIMEOUT),
          interval: secondsArg(o.interval ?? '5s', '--interval', 2, 60),
          ...(o.fromBlock === undefined ? {} : { fromBlock: blockArg(o.fromBlock) }),
        };
        const atro = await clientFor(g, ctx.io);
        // A countdown on stderr for a person at a terminal; agents read the one JSON object on stdout.
        const live = ctx.io.isTTY && !g.json;
        let shown = false;
        try {
          const out = await watchVault(atro, input, {
            ...(live
              ? {
                  onTick: (t) => {
                    shown = true;
                    ctx.io.err(`\r${t.message}   `);
                  },
                }
              : {}),
          });
          if (shown) ctx.io.err('\n');
          emit(ctx, g, out, formatWatch);
          return EXIT.ok;
        } catch (e) {
          if (shown) ctx.io.err('\n');
          throw e;
        }
      }),
    );
}
