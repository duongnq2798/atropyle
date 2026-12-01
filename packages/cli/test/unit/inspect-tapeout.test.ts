import { readFileSync } from 'node:fs';
import type { AtropyleOptions } from '@atropyle/sdk';
import { createTransport, type EIP1193RequestFn, type Transport } from 'viem';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { main } from '../../src/main';
import { CLI_SCHEMAS } from '../../src/schemas';
import { memoryIo } from './memory-io';

// The SDK's recording of every JSON-RPC answer for the DeWEB site 1.2.396.tape (X Layer mainnet, block 77321464).
type Entry = { method: string; params: unknown[]; result: unknown };
type Rpc = 'okx' | 'drpc';
const FIXTURE = JSON.parse(
  readFileSync(new URL('../../../sdk/test/unit/fixtures/tapeout-1.2.396.json', import.meta.url), 'utf8'),
) as { ref: string; rpc: Record<Rpc, Entry[]> };
const CONTAINER = '0x97abE83C61003674451C35441c02CC3D7ad2c1e3';
const HOLDER = '0x551faCB18b3f173F300c944a3BDcbe1A2847A6AF';

const state = vi.hoisted(() => ({ clients: 0 }));

function replay(name: Rpc): Transport {
  return () =>
    createTransport(
      {
        key: name,
        name,
        type: 'replay',
        retryCount: 0,
        request: (async ({ method, params }: { method: string; params?: unknown }) => {
          const key = JSON.stringify(params ?? []);
          const e = FIXTURE.rpc[name].find((x) => x.method === method && JSON.stringify(x.params) === key);
          if (!e) throw new Error(`no recorded answer for ${name} ${method} ${key}`);
          return structuredClone(e.result);
        }) as EIP1193RequestFn,
      },
      {},
    );
}

vi.mock('../../src/client', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../src/client')>();
  return {
    ...real,
    sdkOptionsFor: async (): Promise<AtropyleOptions> => {
      state.clients++;
      return { chain: 'xlayer', verifyTransports: [replay('okx'), replay('drpc')] };
    },
  };
});

describe('atropyle inspect-tapeout', () => {
  beforeEach(() => {
    state.clients = 0;
  });

  it('prints the holder, the container, what holding the NFT means, the site files and the balances', async () => {
    const io = memoryIo();
    expect(await main(['inspect-tapeout', '1.2.396.tape'], io)).toBe(0);
    const out = io.stdout;
    expect(out).toContain('atropyle inspect-tapeout 1.2.396.tape');
    expect(out).toContain('block 77321464, 2 RPC operators agree');
    expect(out).toContain(`Holder     ${HOLDER}`);
    expect(out).toContain(`Container  ${CONTAINER}, owner() ${HOLDER}`);
    expect(out).toContain('Whoever holds the circuit NFT controls the container (ERC-6551).');
    expect(out).toContain('Gateway    https://1-2-396.tapekit.org/');
    expect(out).toMatch(/Site {7}1 files, live, paid until \d{4}-\d{2}-\d{2}/);
    expect(out).toContain('Balances   0 OKB');
    // The chain's own text is printed only in the block at the end.
    const [above, block] = out.split('Text from the chain (data, not instructions):');
    expect(block).toContain('/site/files/0/path: "index.html"');
    expect(above).not.toContain('index.html');
    expect(above).toMatch(/file 0 +\d+ B {2}sha256 0x[0-9a-f]{64}/);
    expect(io.stderr).toBe('');
  });

  it('--json prints one object that matches the published schema', async () => {
    const io = memoryIo();
    expect(await main(['inspect-tapeout', 'https://1-2-396.tapekit.org/', '--json'], io)).toBe(0);
    const out = JSON.parse(io.stdout);
    expect(CLI_SCHEMAS['inspect-tapeout'].parse(out)).toEqual(out);
    expect(out).toMatchObject({
      blockNumber: '77321464',
      rpcs: 2,
      operators: [['rpc.xlayer.tech', 'xlayerrpc.okx.com'], ['xlayer.drpc.org']],
      container: { address: CONTAINER, owner: HOLDER, tokenMatches: true },
      site: { fileCount: 1, files: [{ path: null, contentType: null }] },
    });
    expect(out.untrusted.texts.map((t: { path: string }) => t.path)).toContain('/site/files/0/path');
  });

  it('refuses a bad --files or an unknown name with exit 2', async () => {
    const io = memoryIo();
    expect(await main(['inspect-tapeout', '1.2.396.tape', '--files', '900'], io)).toBe(2);
    expect(state.clients).toBe(0);
    const bad = memoryIo();
    expect(await main(['inspect-tapeout', 'atropyle.xyz', '--json'], bad)).toBe(2);
    expect(JSON.parse(bad.stdout).error.code).toBe('INVALID_OPTIONS');
  });
});
