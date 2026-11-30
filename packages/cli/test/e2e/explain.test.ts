import { vaultAbi } from '@atropyle/sdk';
import { createPublicClient, getAbiItem, http } from 'viem';
import { describe, expect, it } from 'vitest';
import { cli, DEP, devnet, expectSchema, json } from './helpers';

/** The poke of the seed that raised the alarm of the Grace vault: active (0) -> grace (1). */
async function alarmTx(): Promise<string> {
  const { rpcUrl, vaults } = devnet();
  const logs = await createPublicClient({ transport: http(rpcUrl) }).getLogs({
    address: vaults.grace,
    event: getAbiItem({ abi: vaultAbi, name: 'StateChanged' }),
    fromBlock: 0n,
  });
  const log = logs.find((l) => l.args.from === 0 && l.args.to === 1);
  if (!log) throw new Error('the seed raised no alarm in the Grace vault');
  return log.transactionHash;
}

describe('atropyle explain-tx', () => {
  it('explains the alarm of the Grace vault, confirmed four ways', async () => {
    const tx = await alarmTx();
    const r = await cli(['explain-tx', tx, '--json', ...DEP()]);
    expect(r.code, r.stdout + r.stderr).toBe(0);
    const out = json(r);
    expectSchema('explain-tx', out);
    expect(out).toMatchObject({ tx, confirmed: true, status: 'success' });
    expect(out.decisions[0]).toMatchObject({
      vault: devnet().vaults.grace,
      call: { function: 'poke' },
      state: { name: 'active' },
      next: { name: 'grace' },
      out: { alarm: true, release: false },
      inputs: { values: { alive: false } },
      flags: { late: true },
      verdict: 'confirmed',
    });

    const human = await cli(['explain-tx', tx, ...DEP()]);
    expect(human.code).toBe(0);
    expect(human.stdout).toContain('Decision 1: active -> grace  (alarm)');
    expect(human.stdout).toContain('Verdict    confirmed');
  });

  it('says so for a transaction that asked the circuit nothing', async () => {
    const { rpcUrl } = devnet();
    const pub = createPublicClient({ transport: http(rpcUrl) });
    // Block 1 holds a deployment transaction of the devnet, which calls no vault.
    const block = await pub.getBlock({ blockNumber: 1n });
    const r = await cli(['explain-tx', block.transactions[0], '--json', ...DEP()]);
    expect(r.code, r.stdout + r.stderr).toBe(0);
    const out = json(r);
    expectSchema('explain-tx', out);
    expect(out).toMatchObject({ decisions: [], confirmed: false });
    expect(out.summary).toContain('asked the policy circuit nothing');
  });

  it('a hash that is not mined is INVALID_OPTIONS, exit 2', async () => {
    const r = await cli(['explain-tx', `0x${'00'.repeat(32)}`, '--json', ...DEP()]);
    expect(r.code).toBe(2);
    expect(json(r).error.code).toBe('INVALID_OPTIONS');
  });
});
