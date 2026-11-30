import type { WorkerLike } from '@/verify/impl/verify-client';

/**
 * The proof worker (verify.worker.ts), started from one place so the bundler makes one worker of it: the proof
 * (verify-client.ts) and the Sabotage lab (src/proof/sabotage/) both run in it. This file imports nothing at run time,
 * so the lab's chunk does not carry the proof client, the SDK or viem.
 */
export function createVerifyWorker(): WorkerLike {
  return new Worker(new URL('./verify.worker.ts', import.meta.url), { type: 'module' }) as unknown as WorkerLike;
}
