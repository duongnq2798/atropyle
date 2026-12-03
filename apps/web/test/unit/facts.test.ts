// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deployedNetlists } from '@atropyle/circuits';
import { getAddress, keccak256 } from 'viem';
import { describe, expect, it } from 'vitest';
import {
  DRILL_OWNER_FEE_WEI,
  KEEPER_CADENCE_S,
  MAINNET_FACTORY,
  MAINNET_SINCE,
  POLICY_NETLIST_KECCAK,
} from '../../src/config/facts';
import witness from '../../src/content/witness.json';
import { drillFee } from '../../src/home/fee';

const ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
const deployment = JSON.parse(readFileSync(join(ROOT, 'deployments/xlayer.json'), 'utf8')) as {
  factoryBlock: string | number;
  factory: string;
  cpu: string;
  circuits: { kofn5: string; ge4: string; netlistKeccak: { policy: string } };
};

/** The schedule of the `atropyle-tick` job. Migrations run in name order, and the last schedule wins. */
function tickSchedule(): string {
  const dir = join(ROOT, 'supabase/migrations');
  const files = readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  let found: string | null = null;
  for (const file of files) {
    const sql = readFileSync(join(dir, file), 'utf8');
    for (const m of sql.matchAll(/cron\.schedule\(\s*'atropyle-tick'\s*,\s*'([^']+)'\s*,\s*\$\$([^$]*)\$\$/g)) {
      expect(m[2], file).toContain("call_function('tick')");
      found = m[1];
    }
  }
  if (found === null) throw new Error('no migration schedules atropyle-tick');
  return found;
}

/** Seconds between runs of a cron expression that fires every N minutes; any other shape is refused. */
function cadenceSeconds(expr: string): number {
  const f = expr.trim().split(/\s+/);
  if (f.length !== 5 || f.slice(1).some((x) => x !== '*')) throw new Error(`not an every-N-minutes schedule: ${expr}`);
  if (f[0] === '*') return 60;
  const m = /^\*\/([1-9]\d*)$/.exec(f[0]);
  if (m === null) throw new Error(`not an every-N-minutes schedule: ${expr}`);
  return Number(m[1]) * 60;
}

describe('facts', () => {
  it('shows the policy netlist keccak of the X Layer deployment', () => {
    expect(POLICY_NETLIST_KECCAK).toBe(deployment.circuits.netlistKeccak.policy);
    expect(POLICY_NETLIST_KECCAK).toMatch(/^0x[0-9a-f]{64}$/);
  });

  it('is the keccak of the policy netlist this repository builds for that processor and those circuit ids', () => {
    // The seal of /proof/ calls the top row "built from this repository's source": this test is why it may.
    const ids = [BigInt(deployment.circuits.kofn5), BigInt(deployment.circuits.ge4)] as const;
    expect(keccak256(deployedNetlists(deployment.cpu, ids).policy)).toBe(POLICY_NETLIST_KECCAK);
  });

  it('dates mainnet from the factory block it was deployed at', () => {
    // Block 76567034 is the factory deployment of 22 Nov 2026. A redeploy moves the block, and this test then
    // asks for the new date as well.
    expect(String(deployment.factoryBlock)).toBe('76567034');
    expect(MAINNET_SINCE).toBe('2026-11-22');
  });

  it('links the factory of the X Layer deployment, checksummed', () => {
    expect(MAINNET_FACTORY).toBe(deployment.factory);
    expect(getAddress(MAINNET_FACTORY)).toBe(MAINNET_FACTORY);
  });

  it('the keeper cadence is the pg_cron schedule of atropyle-tick', () => {
    expect(KEEPER_CADENCE_S).toBe(cadenceSeconds(tickSchedule()));
  });

  it("the Drill's network fees are its owner's transactions in the record, as read from their receipts", () => {
    // The receipts of 3 Dec 2026 (rpc.xlayer.tech), gasUsed × effectiveGasPrice: the comment on DRILL_OWNER_FEE_WEI.
    const RECEIPTS: Record<string, readonly [bigint, bigint]> = {
      '0xdccf6420f167500a48f5925720b9eea8206b0b29a30a41375ecb3b1501bbad62': [495_616n, 20_000_001n],
      '0x6c4def47b83de3eba5f4bdc471f10d28af4889852b4bee446ce31386a8cc8099': [53_365n, 20_000_001n],
    };
    // Every transaction the record's owner sent, and nothing else: the fee is the whole rehearsal's.
    const owner = witness.steps.filter((s) => s.senderRole === 'owner').map((s) => s.tx);
    expect(owner.sort()).toEqual(Object.keys(RECEIPTS).sort());
    const sum = Object.values(RECEIPTS).reduce((a, [gas, price]) => a + gas * price, 0n);
    expect(DRILL_OWNER_FEE_WEI).toBe(sum);
    expect(drillFee('en')).toBe('0.000011');
    expect(drillFee('vi')).toBe('0,000011');
  });

  it('reads only every-N-minutes schedules', () => {
    expect(cadenceSeconds('* * * * *')).toBe(60);
    expect(cadenceSeconds('*/10 * * * *')).toBe(600);
    expect(() => cadenceSeconds('17 3 * * *')).toThrow();
    expect(() => cadenceSeconds('*/5 2 * * *')).toThrow();
    expect(() => cadenceSeconds('* * * *')).toThrow();
  });
});
