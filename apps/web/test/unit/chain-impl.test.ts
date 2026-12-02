import { timelineOf } from '@atropyle/sdk';
import { HttpRequestError } from 'viem';
import { describe, expect, it, vi } from 'vitest';
import type { Sdk } from '../../src/chain/impl/sdk';
import { loadVault, rolesIn } from '../../src/chain/impl/vault';
import { fixtureDeployment, fixtureSnapshot, fixtureTimeline, PEOPLE } from './fixtures';

vi.mock('@atropyle/sdk', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@atropyle/sdk')>()),
  timelineOf: vi.fn(() => fixtureTimeline()),
}));

describe('chain impl', () => {
  it('loads a vault at one block: snapshot, registration and timeline', async () => {
    const snap = fixtureSnapshot();
    const engine = { netlist: 'policy' };
    let clock = 42;
    const block = snap.status.blockNumber;
    // The snapshot and the registration are asked together, before either answers: one round trip, not two.
    const asked: string[] = [];
    let release = () => {};
    const both = new Promise<void>((resolve) => {
      release = resolve;
    });
    const answer = (what: string) => {
      asked.push(what);
      if (asked.length === 2) release();
      return both;
    };
    const snapshot = vi.fn(async () => {
      await answer('snapshot');
      return snap;
    });
    const registered = vi.fn(async () => {
      await answer('registered');
      return true;
    });
    // The engine's netlist arrives later than the snapshot; the chain clock starts at the snapshot.
    const later = () =>
      new Promise((resolve) =>
        setTimeout(() => {
          clock = 99;
          resolve(engine);
        }, 0),
      );
    const engineOwn = vi.fn(later);
    const engineFor = vi.fn(later);
    const sdk = {
      atro: {
        vault: () => ({ snapshot, registered }),
        engine: engineOwn,
        engineFor,
        publicClient: { getBlockNumber: async () => block },
      },
      deployment: fixtureDeployment(),
    } as unknown as Sdk;
    const loaded = await loadVault(sdk, PEOPLE.vault, () => clock);
    expect(snapshot).toHaveBeenCalledWith({ blockNumber: block });
    expect(registered).toHaveBeenCalledWith({ blockNumber: block });
    // The deployment's own policy is fetched from the start, beside the vault's reads.
    expect(engineOwn.mock.invocationCallOrder[0]).toBeLessThan(snapshot.mock.invocationCallOrder[0]);
    // The vault's own binding is read only after the factory's word.
    expect(engineFor).toHaveBeenCalledWith(snap.binding.cpu, snap.binding.policyId);
    expect(registered.mock.invocationCallOrder[0]).toBeLessThan(engineFor.mock.invocationCallOrder[0]);
    expect(timelineOf).toHaveBeenCalledWith(engine, snap);
    expect(loaded).toEqual({ snap, timeline: fixtureTimeline(), registered: true, fetchedAtMs: 42 });
  });

  it('never reads the policy of a contract the factory did not create', async () => {
    const snap = fixtureSnapshot();
    const registered = vi.fn(async () => false);
    // A fake may name any CPU: reading it would fail the whole page with POLICY_MISMATCH (parked 7A).
    const engineFor = vi.fn(async () => {
      throw Object.assign(new Error('not a policy'), { code: 'POLICY_MISMATCH' });
    });
    const sdk = {
      atro: {
        vault: () => ({ snapshot: async () => snap, registered }),
        // The deployment's own policy, read for any vault (the page needs it for every vault of the factory).
        engine: async () => ({ netlist: 'policy' }),
        engineFor,
        publicClient: { getBlockNumber: async () => snap.status.blockNumber },
      },
      deployment: fixtureDeployment(),
    } as unknown as Sdk;
    const loaded = await loadVault(sdk, PEOPLE.vault, () => 7);
    expect(engineFor).not.toHaveBeenCalled();
    expect(loaded).toEqual({ snap, registered: false, timeline: null, fetchedAtMs: 7 });
  });

  it('fails with the block read, not with a failed prefetch of the engine', async () => {
    const down = new HttpRequestError({ url: 'https://rpc.example', status: 503 });
    const sdk = {
      atro: {
        vault: () => ({}),
        engine: async () => {
          throw new Error('flaky');
        },
        publicClient: {
          getBlockNumber: async () => {
            throw down;
          },
        },
      },
      deployment: fixtureDeployment(),
    } as unknown as Sdk;
    await expect(loadVault(sdk, PEOPLE.vault)).rejects.toBe(down);
  });

  it('finds the roles of an account and none for a stranger or garbage', () => {
    const snap = fixtureSnapshot();
    expect(rolesIn(snap, PEOPLE.owner)).toContain('owner');
    expect(rolesIn(snap, PEOPLE.heirB)).toEqual(expect.arrayContaining(['heir', 'guardian']));
    expect(rolesIn(snap, PEOPLE.stranger)).toEqual([]);
    expect(rolesIn(snap, null)).toEqual([]);
    expect(rolesIn(snap, 'not an address')).toEqual([]);
  });
});
