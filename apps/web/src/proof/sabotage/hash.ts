import type { MutationKind } from '@atropyle/circuits';

/**
 * What the first load of /proof/ knows of Sabotage (WOW Pick 3): the gates, the ways to break one, and the
 * `#sabotage=<gate>[,<kind>]` fragment that links straight to a break. No code of the circuits package: the numbers
 * here are checked against it by test/unit/sabotage.test.ts.
 */

/** The ways to break a gate, in the order the circuits package lists them (MUTATION_KINDS). */
export const SABOTAGE_KINDS: readonly MutationKind[] = ['stuck0', 'stuck1', 'rewire', 'and'];

/** NAND gates of AtropylePolicy v1 (NANDS of the drawing, nandCount of the program). */
export const SABOTAGE_GATES = 196;

/** The break the page offers first: the one whose story the video tells (circuits/test/mutation-score.md). */
export const FIRST_BREAK: SabotageChoice = { gate: 122, kind: 'stuck1' };

/** A gate the policy does not need when stuck at 1: the copy still holds in every case. */
export const REDUNDANT_EXAMPLE: SabotageChoice = { gate: 142, kind: 'stuck1' };

export interface SabotageChoice {
  gate: number;
  kind: MutationKind;
}

const HASH = /^#sabotage=(\d{1,3})(?:,([a-z0-9]+))?$/;

/** The break a fragment names, or null. A fragment without a kind breaks the gate stuck at 0. */
export function parseSabotageHash(hash: string): SabotageChoice | null {
  const m = HASH.exec(hash);
  if (!m) return null;
  const gate = Number(m[1]);
  const kind = (m[2] ?? 'stuck0') as MutationKind;
  if (gate >= SABOTAGE_GATES || !SABOTAGE_KINDS.includes(kind)) return null;
  return { gate, kind };
}

export function sabotageHash(c: SabotageChoice): string {
  return `#sabotage=${c.gate},${c.kind}`;
}
