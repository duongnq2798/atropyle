import type { Command } from 'commander';
import type { Ctx } from '../context';
import { registerDoctor } from './doctor';
import { registerExplainTx } from './explain-tx';
import { registerInspectTapeout } from './inspect-tapeout';
import { registerMcp } from './mcp';
import { registerPlan } from './plan';
import { registerPrepare } from './prepare';
import { registerSimulate } from './simulate';
import { registerStatus } from './status';
import { registerVaults } from './vaults';
import { registerVerify } from './verify';
import { registerWatch } from './watch';

/** Help lists commands in this order: the order of spec §6. */
export function registerCommands(program: Command, ctx: Ctx): void {
  registerVerify(program, ctx);
  registerExplainTx(program, ctx);
  registerInspectTapeout(program, ctx);
  registerStatus(program, ctx);
  registerWatch(program, ctx);
  registerVaults(program, ctx);
  registerSimulate(program, ctx);
  registerPlan(program, ctx);
  registerPrepare(program, ctx);
  registerDoctor(program, ctx);
  registerMcp(program, ctx);
}
