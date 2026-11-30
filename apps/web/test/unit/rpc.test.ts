import { describe, expect, it } from 'vitest';
import { rpcPlan } from '../../src/chain/impl/rpc';
import { DRPC, fixtureDeployment, OKX } from './fixtures';

describe('rpcPlan', () => {
  it('reads any readonly source, as the generated operators of ask-calls.ts are', () => {
    const source = { rpcUrls: [OKX[0]], quorumRpcUrls: [[...OKX], [DRPC]] } as const;
    expect(rpcPlan(source, 'deweb', false).verify).toEqual([OKX]);
    expect(rpcPlan(source, 'vercel', false).verify).toEqual([OKX, [DRPC]]);
  });

  it('keeps every operator on Vercel', () => {
    expect(rpcPlan(fixtureDeployment(), 'vercel', false)).toEqual({
      read: OKX,
      verify: [OKX, [DRPC]],
      crossCheck: true,
      trace: [],
      offchain: [],
    });
  });

  it('uses only the OKX nodes on DeWEB by default', () => {
    expect(rpcPlan(fixtureDeployment(), 'deweb', false)).toEqual({
      read: OKX,
      verify: [OKX],
      crossCheck: false,
      trace: [],
      offchain: [],
    });
  });

  it('adds dRPC on DeWEB only when the user opts in, and reports it as off-chain', () => {
    expect(rpcPlan(fixtureDeployment(), 'deweb', true)).toEqual({
      read: OKX,
      verify: [OKX, [DRPC]],
      crossCheck: true,
      trace: [],
      offchain: [DRPC],
    });
  });

  it('falls back to the deployment RPCs when none is an OKX node', () => {
    const local = fixtureDeployment({ rpcUrls: ['http://127.0.0.1:8545'], quorumRpcUrls: [['http://127.0.0.1:8545']] });
    expect(rpcPlan(local, 'deweb', false)).toEqual({
      read: ['http://127.0.0.1:8545'],
      verify: [['http://127.0.0.1:8545']],
      crossCheck: false,
      trace: [],
      offchain: ['http://127.0.0.1:8545'],
    });
  });

  it('traces through dRPC on Vercel, and on DeWEB only after the opt-in, which lists it as off-chain', () => {
    const d = fixtureDeployment();
    expect(rpcPlan(d, 'vercel', false, [DRPC]).trace).toEqual([DRPC]);
    expect(rpcPlan(d, 'vercel', false, [DRPC]).offchain).toEqual([]);
    const off = rpcPlan(d, 'deweb', false, [DRPC]);
    expect(off.trace).toEqual([]);
    expect(off.offchain).toEqual([]);
    const on = rpcPlan(d, 'deweb', true, [DRPC]);
    expect(on.trace).toEqual([DRPC]);
    expect(on.offchain).toEqual([DRPC]);
  });

  it('traces through an on-chain node on DeWEB without the opt-in, and through a local devnet', () => {
    expect(rpcPlan(fixtureDeployment(), 'deweb', false, [OKX[0]]).trace).toEqual([OKX[0]]);
    const local = fixtureDeployment({ rpcUrls: ['http://127.0.0.1:8545'], quorumRpcUrls: [['http://127.0.0.1:8545']] });
    expect(rpcPlan(local, 'deweb', false, ['http://127.0.0.1:8545']).trace).toEqual(['http://127.0.0.1:8545']);
  });
});
