import { readFileSync } from 'node:fs';
import { type AtropyleClient, createAtropyle } from '@atropyle/sdk';
import { createTransport, type EIP1193RequestFn, encodeFunctionResult, parseAbi, type Transport } from 'viem';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { main } from '../../src/main';
import { CLI_SCHEMAS } from '../../src/schemas';
import { memoryIo } from './memory-io';

// The SDK's recording of every JSON-RPC answer of the Drill A heir payout (X Layer mainnet, block 77144967).
type Entry = { method: string; params: unknown[]; result: unknown };
type Rpc = 'read' | 'trace' | 'okx' | 'drpc';
const FIXTURE = JSON.parse(
  readFileSync(new URL('../../../sdk/test/unit/fixtures/decision-drill-a.json', import.meta.url), 'utf8'),
) as { tx: string; rpc: Record<Rpc, Entry[]> };
const TX = FIXTURE.tx;

const state = vi.hoisted(() => ({ disagree: false, clients: 0 }));

function replay(name: Rpc, url: string): Transport {
  return () =>
    createTransport(
      {
        key: name,
        name,
        type: 'replay',
        retryCount: 0,
        request: (async ({ method, params }: { method: string; params?: unknown }) => {
          const key = JSON.stringify(params ?? []);
          if (name === 'drpc' && method === 'eth_call' && state.disagree) {
            return encodeFunctionResult({
              abi: parseAbi(['function step(uint256, bytes, bytes) view returns (bytes, bytes)']),
              functionName: 'step',
              result: ['0x04', '0x04'],
            });
          }
          const e = FIXTURE.rpc[name].find((x) => x.method === method && JSON.stringify(x.params) === key);
          if (!e) throw new Error(`no recorded answer for ${name} ${method} ${key}`);
          return structuredClone(e.result);
        }) as EIP1193RequestFn,
      },
      { url },
    );
}

vi.mock('../../src/client', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../src/client')>();
  return {
    ...real,
    clientFor: async (): Promise<AtropyleClient> => {
      state.clients++;
      return createAtropyle({
        chain: 'xlayer',
        transport: replay('read', 'https://rpc.xlayer.tech'),
        verifyTransports: [replay('okx', 'https://rpc.xlayer.tech'), replay('drpc', 'https://xlayer.drpc.org')],
        traceTransport: replay('trace', 'https://xlayer.drpc.org'),
      });
    },
  };
});

describe('atropyle explain-tx', () => {
  beforeEach(() => {
    state.disagree = false;
    state.clients = 0;
  });

  it('prints the decision, its 23 input bits in plain words, the four checks and the X-ray link', async () => {
    const io = memoryIo();
    expect(await main(['explain-tx', TX], io)).toBe(0);
    const out = io.stdout;
    expect(out).toContain('Decision 1: grace -> releasedInherit  (release)');
    expect(out).toContain('609,057 gas');
    expect(out).toContain('Inputs     0x250040 (bytes, little-endian; word 0x400025, 23 bits)');
    expect(out).toMatch(/windowDone yes {6}1 {2}bit 22 {5}The alarm window has ended\./);
    for (const check of ['state     (OKX)', 'eth_call  (OKX, dRPC)', 'receipt   (OKX)', 'recompute (this SDK)']) {
      expect(out).toContain(`ok       ${check}`);
    }
    expect(out).toContain('Verdict    confirmed');
    expect(out).toContain(`X-ray      https://atropyle.xyz/verify/#tx=${TX}`);
    expect(out).toContain('Trace from dRPC, confirmed by OKX through state and eth_call.');
    expect(io.stderr).toBe('');
  });

  it('--json prints one object that matches the published schema', async () => {
    const io = memoryIo();
    expect(await main(['explain-tx', TX, '--json'], io)).toBe(0);
    const out = JSON.parse(io.stdout);
    expect(CLI_SCHEMAS['explain-tx'].parse(out)).toEqual(out);
    expect(out).toMatchObject({ confirmed: true, decisions: [{ gas: '609057', verdict: 'confirmed' }] });
  });

  it('exits 3 when a source disagrees with the trace', async () => {
    state.disagree = true;
    const io = memoryIo();
    expect(await main(['explain-tx', TX], io)).toBe(3);
    expect(io.stdout).toContain('MISMATCH');
    expect(io.stdout).toContain('warning DECISION_MISMATCH');
  });

  it('refuses a malformed hash with exit 2, before any RPC', async () => {
    for (const json of [false, true]) {
      const io = memoryIo();
      expect(await main(['explain-tx', '0x1234', ...(json ? ['--json'] : [])], io)).toBe(2);
      expect(io.stdout + io.stderr).toContain('INVALID_OPTIONS');
    }
    expect(state.clients).toBe(0);
  });
});
