import { createPublicClient } from 'viem';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { httpTransport } from '../../src/transports';

// The public X Layer RPCs answer a burst past about 10 calls with HTTP 429, or with HTTP 200 and the JSON-RPC error
// -32016 "over rate limit" for each call of a batch (measured 2 Dec 2026). viem retries neither on its own.
const LIMITED = { code: -32016, message: 'over rate limit' };

type Call = { id: number; method: string };
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
// A batch body is an array, even of one call, and its answer is an array too.
const ids = (init: RequestInit | undefined): Call[] | Call => JSON.parse(String(init?.body));
const answer = (calls: Call[] | Call, f: (c: Call) => object) =>
  Array.isArray(calls)
    ? calls.map((c) => ({ jsonrpc: '2.0', id: c.id, ...f(c) }))
    : { jsonrpc: '2.0', id: calls.id, ...f(calls) };

afterEach(() => vi.unstubAllGlobals());

describe('httpTransport and a rate-limited RPC', () => {
  it('waits and asks again after an HTTP 429', async () => {
    let n = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        const calls = ids(init);
        return n++ === 0
          ? reply(
              429,
              answer(calls, () => ({ error: LIMITED })),
            )
          : reply(
              200,
              answer(calls, () => ({ result: '0x2a' })),
            );
      }),
    );
    const c = createPublicClient({ transport: httpTransport('https://rpc.example') });
    await expect(c.getBlockNumber({ cacheTime: 0 })).resolves.toBe(42n);
    expect(n).toBe(2);
  });

  it('waits and asks again when an HTTP 200 batch carries -32016', async () => {
    let n = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        const calls = ids(init);
        return n++ === 0
          ? reply(
              200,
              answer(calls, () => ({ error: LIMITED })),
            )
          : reply(
              200,
              answer(calls, () => ({ result: '0x2a' })),
            );
      }),
    );
    const c = createPublicClient({ transport: httpTransport('https://rpc.example') });
    await expect(c.getBlockNumber({ cacheTime: 0 })).resolves.toBe(42n);
    expect(n).toBe(2);
  });

  it('gives up after a few tries, with the RPC error', async () => {
    const f = vi.fn(async (_url: string, init?: RequestInit) =>
      reply(
        200,
        answer(ids(init), () => ({ error: LIMITED })),
      ),
    );
    vi.stubGlobal('fetch', f);
    const c = createPublicClient({ transport: httpTransport('https://rpc.example') });
    await expect(c.getBlockNumber({ cacheTime: 0 })).rejects.toThrow('over rate limit');
    expect(f.mock.calls.length).toBeGreaterThan(1);
    expect(f.mock.calls.length).toBeLessThanOrEqual(5);
  }, 20_000);

  it('does not ask again for any other JSON-RPC error', async () => {
    const f = vi.fn(async (_url: string, init?: RequestInit) =>
      reply(
        200,
        answer(ids(init), () => ({ error: { code: -32000, message: 'header not found' } })),
      ),
    );
    vi.stubGlobal('fetch', f);
    const c = createPublicClient({ transport: httpTransport('https://rpc.example') });
    await expect(c.getBlockNumber({ cacheTime: 0 })).rejects.toThrow('header not found');
    expect(f).toHaveBeenCalledTimes(1);
  });
});
