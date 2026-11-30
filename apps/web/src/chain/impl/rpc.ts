import type { Target } from '@/config/env';

/** Nodes the TapeKit gateway counts as the site's own chain (sw.js `siteNodes` for X Layer, read 18/11/2026). */
export const ONCHAIN_RPCS: readonly string[] = ['https://rpc.xlayer.tech', 'https://xlayerrpc.okx.com'];

/**
 * What rpcPlan reads of a deployment. The SDK's Deployment fits, and so do the generated operators of
 * src/home/impl/ask-calls.ts, which must not import the SDK.
 */
export interface RpcSource {
  readonly rpcUrls: readonly string[];
  readonly quorumRpcUrls: readonly (readonly string[])[];
}

export interface RpcPlan {
  read: string[];
  verify: string[][];
  /** Verify reads from more than one operator. */
  crossCheck: boolean;
  /**
   * Nodes that answer debug_traceTransaction for the Decision X-ray. Empty on DeWEB without the cross-check when none
   * is a node of the site's own chain: the X-ray then asks the reader to turn the cross-check on, and sends nothing.
   */
  trace: string[];
  /** URLs the DeWEB gateway reports as off-chain requests (always empty on Vercel). */
  offchain: string[];
}

function isOnchainRpc(url: string): boolean {
  try {
    return ONCHAIN_RPCS.includes(new URL(url).origin);
  } catch {
    return false;
  }
}

/** `traceUrls`: the nodes that serve traces on this chain (the SDK's TRACE_RPC_URLS), if any. */
export function rpcPlan(d: RpcSource, target: Target, crossCheck: boolean, traceUrls: readonly string[] = []): RpcPlan {
  if (target === 'vercel') {
    const verify = d.quorumRpcUrls.map((g) => [...g]);
    return { read: [...d.rpcUrls], verify, crossCheck: verify.length > 1, trace: [...traceUrls], offchain: [] };
  }
  const own = d.quorumRpcUrls.map((g) => g.filter(isOnchainRpc)).filter((g) => g.length > 0);
  const other = d.quorumRpcUrls.map((g) => g.filter((u) => !isOnchainRpc(u))).filter((g) => g.length > 0);
  const onchainRead = d.rpcUrls.filter(isOnchainRpc);
  const read = onchainRead.length > 0 ? onchainRead : [...d.rpcUrls];
  const verify = own.length === 0 ? d.quorumRpcUrls.map((g) => [...g]) : crossCheck ? [...own, ...other] : own;
  // As for verify: an off-chain trace node only on opt-in, unless the deployment names no on-chain node at all.
  const trace = crossCheck || onchainRead.length === 0 ? [...traceUrls] : traceUrls.filter(isOnchainRpc);
  const offchain = [...new Set([...read, ...verify.flat(), ...trace].filter((u) => !isOnchainRpc(u)))];
  return { read, verify, crossCheck: verify.length > 1, trace, offchain };
}
