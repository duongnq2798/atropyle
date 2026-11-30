import { encodeFunctionData } from 'viem';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ANVIL_ACCOUNTS } from '../../../../scripts/lib/anvil';
import { vaultAbi } from '../../src/abi/index';
import { createAtropyle, type PlanInput } from '../../src/index';
import { devnet, revertChain, sendPlanRaw, sendRaw, snapshotChain, warp } from './helpers';

const [, OWNER, HEIR, , , , , KEEPER] = ANVIL_ACCOUNTS;

describe('traceDecision on the devnet', () => {
  const env = devnet();
  const atro = createAtropyle({ chain: env.deployment, builderCode: null });
  const plan: PlanInput = {
    heirs: [{ account: HEIR }],
    timing: 'drill',
    assets: [{ kind: 'erc20', token: env.deployment.feeTokens[0] }],
  };
  let id: `0x${string}`;
  beforeEach(async () => {
    id = await snapshotChain(env.rpcUrl);
  });
  afterEach(async () => {
    await revertChain(env.rpcUrl, id);
  });

  it('traces the alarm and the release of a Drill, each confirmed four ways', async () => {
    const created = await atro.prepare.createVault(plan, { owner: OWNER, drill: true });
    await sendPlanRaw(env, created);
    const vault = created.vault;
    const call = (functionName: 'poke' | 'distribute') =>
      sendRaw(env, { from: KEEPER, to: vault, data: encodeFunctionData({ abi: vaultAbi, functionName }) });

    const s0 = await atro.vault(vault).status();
    await warp(env.rpcUrl, Number(s0.lateAt - s0.blockTimestamp));
    const alarm = await atro.traceDecision((await call('poke')).transactionHash);
    expect(alarm.decisions).toHaveLength(1);
    expect(alarm.decisions[0]).toMatchObject({
      vault,
      caller: KEEPER,
      call: { function: 'poke' },
      applied: true,
      state: { name: 'active' },
      next: { name: 'grace' },
      out: { alarm: true, release: false },
      inputs: { values: { alive: false, windowDone: false } },
      flags: { late: true },
      verdict: 'confirmed',
    });

    const s1 = await atro.vault(vault).status();
    await warp(env.rpcUrl, Number((s1.windowEndsAt as bigint) - s1.blockTimestamp));
    const receipt = await call('distribute');
    const r = await atro.traceDecision(receipt.transactionHash);
    expect(r).toMatchObject({ chainId: 31337, blockNumber: receipt.blockNumber, status: 'success', confirmed: true });
    const d = r.decisions[0];
    expect(d).toMatchObject({
      call: { function: 'distribute' },
      registered: true,
      state: { name: 'grace' },
      next: { name: 'releasedInherit' },
      out: { release: true },
      inputs: { values: { windowDone: true, alive: false } },
      touchedBefore: false,
    });
    for (const c of Object.values(d.checks)) expect(c.status).toBe('ok');
    expect(d.checks.state.blockNumber).toBe(receipt.blockNumber - 1n);
    expect(d.gas).toBeGreaterThan(0n);
    expect(r.sources.trace[0].label).toBe('local node');
  });

  it('follows an owner check-in: the alive bit is set and the alarm is cancelled', async () => {
    const created = await atro.prepare.createVault(plan, { owner: OWNER, drill: true });
    await sendPlanRaw(env, created);
    const vault = created.vault;
    const s0 = await atro.vault(vault).status();
    await warp(env.rpcUrl, Number(s0.lateAt - s0.blockTimestamp));
    await sendRaw(env, { from: KEEPER, to: vault, data: encodeFunctionData({ abi: vaultAbi, functionName: 'poke' }) });
    const back = await sendRaw(env, {
      from: OWNER,
      to: vault,
      data: encodeFunctionData({ abi: vaultAbi, functionName: 'checkIn' }),
    });
    const d = (await atro.traceDecision(back.transactionHash)).decisions[0];
    expect(d).toMatchObject({
      caller: OWNER,
      call: { function: 'checkIn' },
      state: { name: 'grace' },
      next: { name: 'active' },
      out: { cancel: true },
      inputs: { values: { alive: true, idle: 0 } },
      verdict: 'confirmed',
    });
  });
});
