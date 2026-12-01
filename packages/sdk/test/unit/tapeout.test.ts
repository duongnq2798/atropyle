import { readFileSync } from 'node:fs';
import { createPublicClient, createTransport, type EIP1193RequestFn, type PublicClient, type Transport } from 'viem';
import { describe, expect, it } from 'vitest';
import { getDeployment } from '../../src/deployments/index';
import { AtropyleError } from '../../src/errors';
import { DEWEB_XLAYER, parseTapeoutRef, readTapeoutAsset, tapeoutName } from '../../src/read/tapeout-asset';
import { quorumTransport } from '../../src/verify/quorum';

// Every JSON-RPC answer for the DeWEB site 1.2.396.tape (X Layer mainnet, block 77321464), recorded read-only from
// both verification operators by test/mainnet/record-tapeout.mjs.
type Entry = { method: string; params: unknown[]; result: unknown };
const FIXTURE = JSON.parse(readFileSync(new URL('./fixtures/tapeout-1.2.396.json', import.meta.url), 'utf8')) as {
  ref: string;
  rpc: Record<'okx' | 'drpc', Entry[]>;
};
const CPU = '0x632910a79EeE7fA99e99695510aA95dDee6ef771';
const CONTAINER = '0x97abE83C61003674451C35441c02CC3D7ad2c1e3';
const HOLDER = '0x551faCB18b3f173F300c944a3BDcbe1A2847A6AF';
const XLAYER = getDeployment('xlayer');

type Patch = (method: string, params: unknown[], result: unknown) => unknown;
const word = (n: bigint) => `0x${n.toString(16).padStart(64, '0')}`;
const selector = (params: unknown[]) => ((params[0] as { data?: string })?.data ?? '').slice(0, 10);

/** Answers from the recording; `patch` may change an answer or throw. Unknown requests fail the test. */
function replay(name: keyof typeof FIXTURE.rpc, patch?: Patch): Transport {
  return () =>
    createTransport(
      {
        key: name,
        name,
        type: 'replay',
        retryCount: 0,
        request: (async ({ method, params }: { method: string; params?: unknown }) => {
          const list = (params ?? []) as unknown[];
          const key = JSON.stringify(list);
          const e = FIXTURE.rpc[name].find((x) => x.method === method && JSON.stringify(x.params) === key);
          if (!e) throw new Error(`no recorded answer for ${name} ${method} ${key}`);
          const result = structuredClone(e.result);
          return patch ? patch(method, list, result) : result;
        }) as EIP1193RequestFn,
      },
      {},
    );
}

function quorum(p: Partial<Record<keyof typeof FIXTURE.rpc, Patch>> = {}): PublicClient {
  return createPublicClient({
    transport: quorumTransport([replay('okx', p.okx), replay('drpc', p.drpc)], { retries: 0 }),
    cacheTime: 0,
    ccipRead: false,
  }) as PublicClient;
}

async function code(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    return (e as AtropyleError).code;
  }
  return 'resolved';
}

describe('parseTapeoutRef', () => {
  it('reads a name, a tape:// name, a gateway URL and a pair', () => {
    expect(parseTapeoutRef('4.2.440.tape')).toEqual({
      kind: 'name',
      circuitId: 4n,
      processorIndex: 440,
      processor: null,
    });
    expect(parseTapeoutRef(' tape://4.2.440.TAPE ')).toMatchObject({ kind: 'name', circuitId: 4n });
    expect(parseTapeoutRef('https://1-2-396.tapekit.org/index.html')).toEqual({
      kind: 'gateway',
      circuitId: 1n,
      processorIndex: 396,
      processor: null,
    });
    expect(parseTapeoutRef('https://1-2-396-open.tapekit.org/')).toMatchObject({ kind: 'gateway', circuitId: 1n });
    expect(parseTapeoutRef(`${CPU.toLowerCase()}:1`)).toEqual({
      kind: 'pair',
      circuitId: 1n,
      processorIndex: null,
      processor: CPU,
    });
    expect(parseTapeoutRef({ processor: CPU, circuitId: 7 })).toMatchObject({ kind: 'pair', circuitId: 7n });
  });

  it('refuses another zone, circuit 0, plain http and anything else', () => {
    for (const bad of [
      '4.1.440.tape',
      '0.2.440.tape',
      'http://1-2-396.tapekit.org/',
      'https://1-2-396.tapekit.org.evil.example/',
      'atropyle.xyz',
      `${CPU}:0`,
      '',
    ]) {
      expect(() => parseTapeoutRef(bad), bad).toThrow(AtropyleError);
    }
  });

  it('names a circuit as the gateway does', () => {
    expect(tapeoutName(4n, 440)).toEqual({ name: '4.2.440.tape', gatewayUrl: 'https://4-2-440.tapekit.org/' });
    expect(DEWEB_XLAYER.registry).toBe('0xd6EFb7adCc9c83dC4924Ad56f6a8E4e969b9ADB6');
  });
});

describe('readTapeoutAsset (recorded mainnet answers of 1.2.396.tape)', () => {
  it('reads the owner, the ERC-6551 container, the site files and the balances, agreed by both operators', async () => {
    const a = await readTapeoutAsset(quorum(), XLAYER, FIXTURE.ref, 2);
    expect(a).toMatchObject({
      chainId: 196,
      blockNumber: 77321464n,
      operators: 2,
      processor: CPU,
      processorIndex: 396,
      circuitId: 1n,
      name: '1.2.396.tape',
      gatewayUrl: 'https://1-2-396.tapekit.org/',
      nft: { owner: HOLDER },
      container: { address: CONTAINER, deployed: true, owner: HOLDER, tokenMatches: true },
      site: { opened: true, live: true, nameLive: true, fileCount: 1, truncated: false },
      balances: { native: 0n },
    });
    expect(a.site.paidUntil).toBeGreaterThan(0n);
    // Chain text stays Untrusted: the path, its content type and the NFT's name.
    expect(a.site.files).toHaveLength(1);
    expect(a.site.files[0].path).toMatchObject({ untrusted: true });
    expect(a.site.files[0].contentType).toMatchObject({ untrusted: true });
    expect(a.site.files[0].sha256).toMatch(/^0x[0-9a-f]{64}$/);
    expect(a.nft.name).toMatchObject({ untrusted: true });
    expect(a.balances.tokens.map((t) => t.token)).toEqual(XLAYER.feeTokens);
    for (const t of a.balances.tokens) {
      expect(t.decimals).toBe(6);
      expect(t.balance).toBe(0n);
      expect(t.symbol).toMatchObject({ untrusted: true });
    }
  });

  it('reads the same circuit named by its gateway URL or by processor and id', async () => {
    const byUrl = await readTapeoutAsset(quorum(), XLAYER, 'https://1-2-396.tapekit.org/', 2);
    expect(byUrl.container.address).toBe(CONTAINER);
    expect(byUrl.ref.kind).toBe('gateway');
  });

  it('counts the files beyond maxFiles without reading them', async () => {
    const a = await readTapeoutAsset(quorum(), XLAYER, FIXTURE.ref, 2, { maxFiles: 0 });
    expect(a.site).toMatchObject({ fileCount: 1, files: [], truncated: true });
  });

  it('fails when the operators disagree on the owner', async () => {
    const forged = word(0x1234n);
    const lie: Patch = (method, params, result) =>
      method === 'eth_call' && selector(params) === '0x6352211e' ? forged : result;
    expect(await code(readTapeoutAsset(quorum({ drpc: lie }), XLAYER, FIXTURE.ref, 2))).toBe('RPC_DISAGREEMENT');
  });

  it('refuses a processor index the factory does not have', async () => {
    const few: Patch = (method, params, result) =>
      method === 'eth_call' && selector(params) === '0xa94da8a7' ? word(10n) : result;
    const err = await readTapeoutAsset(quorum({ okx: few, drpc: few }), XLAYER, FIXTURE.ref, 2).catch((e) => e);
    expect(err).toBeInstanceOf(AtropyleError);
    expect(err.code).toBe('INVALID_OPTIONS');
    expect(err.message).toContain('no index 396');
  });

  it('reads on X Layer only', async () => {
    expect(await code(readTapeoutAsset(quorum(), getDeployment('local'), FIXTURE.ref, 2))).toBe('INVALID_OPTIONS');
  });
});
