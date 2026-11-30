import { explainDecision } from '@atropyle/mcp/ops';
import type { Command } from 'commander';
import { collect } from '../args';
import { clientFor } from '../client';
import { action, type Ctx } from '../context';
import { EXIT, UsageError } from '../exit';
import { formatExplainTx } from '../format';
import { emit } from '../output';

interface Flags {
  traceRpc?: string;
  verifyRpc?: string[];
}

/** The hash as typed: 0x and 64 hex digits. */
function txArg(value: string): string {
  const v = value.trim();
  if (!/^0x[0-9a-fA-F]{64}$/.test(v)) throw new UsageError('<hash> must be a transaction hash: 0x and 64 hex digits.');
  return v;
}

export function registerExplainTx(program: Command, ctx: Ctx): void {
  program
    .command('explain-tx')
    .description(
      'what the policy circuit decided in a mined transaction: its 23 input bits and the state change from the trace, checked against the state, eth_call, the receipt and a local recomputation',
    )
    .argument('<hash>', 'transaction hash')
    .option('--trace-rpc <url>', 'an RPC that answers debug_traceTransaction; default dRPC on X Layer')
    .option('--verify-rpc <url>', 'an eth_call operator; repeat for each; replaces the deployment list', collect)
    .action(
      action(ctx, 'explain-tx', async (g, cmd, hash: string) => {
        const o = cmd.opts<Flags>();
        const input = { tx: txArg(hash) };
        const atro = await clientFor(g, ctx.io, { verifyRpc: o.verifyRpc ?? [], traceRpc: o.traceRpc });
        const out = await explainDecision(atro, input);
        emit(ctx, g, out, formatExplainTx);
        return out.decisions.some((d) => d.verdict === 'mismatch') ? EXIT.verification : EXIT.ok;
      }),
    );
}
