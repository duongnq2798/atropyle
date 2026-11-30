import {
  type AtropyleClient,
  AtropyleError,
  createAtropyle,
  type Deployment,
  getDeployment,
  parseDeployment,
  readTransport,
  TRACE_RPC_URLS,
} from '@atropyle/sdk';
import type { AppEnv, Target } from '@/config/env';
import { type RpcPlan, rpcPlan } from './rpc';

export interface Sdk {
  atro: AtropyleClient;
  deployment: Deployment;
  rpc: RpcPlan;
}

export function loadDeployment(env: Pick<AppEnv, 'chain' | 'deploymentJson'>): Deployment {
  if (!env.deploymentJson) return getDeployment(env.chain);
  let raw: unknown;
  try {
    raw = JSON.parse(env.deploymentJson);
  } catch (cause) {
    throw new AtropyleError('DEPLOYMENT_INVALID', { message: 'NEXT_PUBLIC_DEPLOYMENT is not valid JSON.', cause });
  }
  return parseDeployment(raw);
}

/** Every read goes through public RPCs chosen per target (plan decisions 3 and 4); the wallet only signs. */
export function createSdk(d: Deployment, target: Target, crossCheck: boolean): Sdk {
  // The SDK's own fallback for traces, made explicit so the plan decides (and the Status page lists) every node.
  const rpc = rpcPlan(d, target, crossCheck, TRACE_RPC_URLS[d.chainId] ?? d.rpcUrls);
  const atro = createAtropyle({
    chain: { ...d, rpcUrls: rpc.read, quorumRpcUrls: rpc.verify },
    transport: readTransport(rpc.read),
    verifyTransports: rpc.verify.map((group) => readTransport(group)),
    // Never the SDK's default: with an empty plan the X-ray asks for the cross-check and traces nothing.
    ...(rpc.trace.length > 0 ? { traceTransport: readTransport(rpc.trace) } : {}),
  });
  return { atro, deployment: atro.deployment, rpc };
}
