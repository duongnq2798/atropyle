import type { Counterexample } from '@atropyle/circuits';
import type { SabotageGate, SabotagePath } from '@/workers/sabotage-protocol';

/**
 * The state of the Sabotage lab, in the first load of /proof/ so the controls can read it before the lab's chunk has
 * loaded; the chunk (impl/lab.tsx) writes it. One store per section.
 *
 * - idle: nothing broken; the map shows the intact copy.
 * - starting: the worker is breaking the copy.
 * - searching: the copy is broken and no wrong answer is known yet: the scan of every case runs.
 * - caught: a case the copy gets wrong is known (`cx`); the scan may still be painting the map.
 * - redundant: every one of the 2^26 cases answers like the policy.
 * - stopped: the reader stopped the scan before it found anything or ended.
 * - error: the worker failed.
 */
export type SabotagePhase = 'idle' | 'starting' | 'searching' | 'caught' | 'redundant' | 'stopped' | 'error';

export interface SabotageState {
  phase: SabotagePhase;
  /** One more for every break and every reset: the map and the drawing start over when it changes. */
  run: number;
  gate: SabotageGate | null;
  /** The gate the reader asked to break, from the press on (`gate` comes with the worker's answer). */
  chosen: number | null;
  cx: Counterexample | null;
  /** The story of `cx` in English: the circuits package's sentence (storyOf). */
  story: string;
  path: SabotagePath | null;
  /** Milliseconds from the press to the counterexample. */
  foundMs: number;
  /** Blocks of 32 cases the scan has checked, of 2^21. */
  blocks: number;
  /** Cases where the copy answers differently from the policy, among those checked. */
  failing: number;
  /** True while the scan of every case runs. */
  scanning: boolean;
  /** True once every case is checked. */
  complete: boolean;
  /** One byte per dot of the map, bit s set when a case of starting state s in it fails; null while idle. */
  dots: Uint8Array | null;
  /** Dots the scan has finished, in every region. */
  dotsDone: number;
  error: unknown;
}

export const IDLE: SabotageState = {
  phase: 'idle',
  run: 0,
  gate: null,
  chosen: null,
  cx: null,
  story: '',
  path: null,
  foundMs: 0,
  blocks: 0,
  failing: 0,
  scanning: false,
  complete: false,
  dots: null,
  dotsDone: 0,
  error: null,
};

export interface SabotageStore {
  get(): SabotageState;
  set(next: Partial<SabotageState>): void;
  subscribe(listener: () => void): () => void;
  /** What the lab keeps between runs: its worker, idle or busy with a scan. The store never reads it. */
  lab: { worker?: unknown; busy?: boolean };
}

export function createSabotageStore(): SabotageStore {
  let state = IDLE;
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    set(next) {
      state = { ...state, ...next };
      for (const l of listeners) l();
    },
    subscribe(l) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    lab: {},
  };
}
