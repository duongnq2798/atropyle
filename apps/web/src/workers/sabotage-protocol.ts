import type { Counterexample, MutationKind } from '@atropyle/circuits';

/**
 * The messages of a Sabotage run (WOW Pick 3) between the page and the proof worker (verify.worker.ts). Types only:
 * the page's first load imports nothing from the circuits package through this file.
 */

/** Break gate `gate` of a local copy of the policy circuit in the way `kind` says, then check the copy. */
export interface SabotageIn {
  type: 'sabotage';
  gate: number;
  kind: MutationKind;
}

/** The broken gate: what fed it in the policy (`was`) and what feeds it in the copy (`pins`), as signal numbers. */
export interface SabotageGate {
  gate: number;
  kind: MutationKind;
  /** The signal the gate drives: 28 + gate. */
  out: number;
  was: readonly [number, number];
  pins: readonly [number, number];
}

/**
 * The counterexample's path: every signal's value in the policy and in the broken copy for that one case, in the
 * policy's numbering (faultPath of the circuits package), and the gates, state bits and outputs that differ.
 */
export interface SabotagePath {
  original: Uint8Array;
  mutant: Uint8Array;
  gates: number[];
  state: number[];
  outputs: number[];
}

export type SabotageOut =
  /** The copy is broken and its check starts: always the first message. */
  | { type: 'sabotage-start'; gate: SabotageGate }
  /** A case the copy gets wrong, found among the seed blocks (in a few milliseconds) or by the scan. */
  | {
      type: 'sabotage-found';
      cx: Counterexample;
      /** The story of `cx` in English, the circuits package's sentence for it (storyOf). */
      story: string;
      path: SabotagePath;
      phase: 'seeds' | 'scan';
      /** Milliseconds from the start of the run to the find. */
      ms: number;
    }
  /**
   * The scan of every case: `masks[i]` is dot `from + i` of the map (64 consecutive inputs of each of the eight
   * starting states, 16 blocks), bit s set when the copy answers differently from the policy for some case of
   * starting state s in it. `blocks` blocks of 2^21 are done, and `failing` cases differ so far.
   */
  | { type: 'sabotage-progress'; from: number; masks: Uint8Array; blocks: number; failing: number }
  /** Every one of the 2^26 cases checked: `failing` differ from the policy (0 for a redundant gate). */
  | { type: 'sabotage-done'; failing: number; ms: number };
