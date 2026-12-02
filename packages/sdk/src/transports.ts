import { fallback, http, type Transport } from 'viem';

/**
 * Public RPCs cap a JSON-RPC batch, and a batch over the cap fails as a whole: on X Layer, rpc.xlayer.tech and
 * xlayerrpc.okx.com refuse more than 10 calls, the free plan of xlayer.drpc.org more than 3 (measured 22 Nov 2026).
 */
export const MAX_BATCH = 3;

// Past about 10 calls in a burst, rpc.xlayer.tech and xlayerrpc.okx.com answer HTTP 429, which viem retries, or HTTP
// 200 with the JSON-RPC error -32016 "over rate limit" for each call, which it does not (measured 2 Dec 2026): the
// history of a vault, 100 getLogs at once, failed that way. So a body that carries -32016 is asked again after 0.5,
// 1 and 2 s plus jitter, well inside the timeout, and its error stands after the fourth try. Line comments, not JSDoc:
// the build keeps JSDoc in dist, and the SDK is at its size budget.
const LIMITED = /"code":\s*-32016\b/;
async function patientFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  for (let i = 0; ; i++) {
    const res = await fetch(input, init);
    if (i === 3 || !res.ok || !LIMITED.test(await res.clone().text())) return res;
    await new Promise((r) => setTimeout(r, 500 * 2 ** i + Math.random() * 250));
  }
}

/** JSON-RPC batching within MAX_BATCH, retries with backoff (429, 5xx and -32016), bounded timeout. */
export function httpTransport(url: string): Transport {
  return http(url, {
    batch: { batchSize: MAX_BATCH, wait: 0 },
    fetchFn: patientFetch,
    retryCount: 3,
    retryDelay: 400,
    timeout: 20_000,
  });
}

/**
 * Several URLs fall back in order. `retryCount: 0` on the fallback itself: each URL already retries on its own
 * (httpTransport keeps its own count whatever the fallback passes in), and the fallback's default of 3 more rounds
 * over the pool would multiply that into dozens of attempts and minutes on an RPC that hangs.
 */
export function readTransport(urls: string[]): Transport {
  return urls.length === 1 ? httpTransport(urls[0]) : fallback(urls.map(httpTransport), { retryCount: 0 });
}

/**
 * RPCs that answer debug_traceTransaction with the callTracer, per chain id. On X Layer, rpc.xlayer.tech and
 * xlayerrpc.okx.com refuse the debug namespace and xlayer.drpc.org answers it (checked 29 Nov 2026). A chain missing
 * here traces through its ordinary read RPCs (anvil answers the callTracer).
 */
export const TRACE_RPC_URLS: Readonly<Record<number, readonly string[]>> = { 196: ['https://xlayer.drpc.org'] };
