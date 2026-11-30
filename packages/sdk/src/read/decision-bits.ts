import { F, flags as flagBits, type PolicyInputs, unpackInputs } from '@atropyle/circuits';
import type { Hex } from 'viem';

/** Selector of `step(uint256 policyId, bytes state, bytes inputs)` on the TapeOut processor. */
export const STEP_SELECTOR = '0xe8281a1a';

export type InputFieldName = keyof PolicyInputs;

/** The 23 input bits of the policy, in wire order (PolicyCodec.toWord). */
export const INPUT_FIELDS: readonly { name: InputFieldName; from: number; to: number; meaning: string }[] = [
  { name: 'idle', from: 0, to: 3, meaning: 'Check-in periods since the owner was last seen (stops at 15).' },
  { name: 'threshold', from: 4, to: 7, meaning: 'Missed periods that raise the alarm.' },
  { name: 'inhVotes', from: 8, to: 12, meaning: 'Guardians who attested the death, one bit each.' },
  { name: 'recVotes', from: 13, to: 17, meaning: 'Guardians who voted for the same recovery wallet, one bit each.' },
  { name: 'k', from: 18, to: 20, meaning: 'Guardian votes needed.' },
  { name: 'alive', from: 21, to: 21, meaning: 'The owner signed this transaction.' },
  { name: 'windowDone', from: 22, to: 22, meaning: 'The alarm window has ended.' },
];

export interface InputField {
  name: InputFieldName;
  /** Lowest and highest wire bit of the field. */
  from: number;
  to: number;
  value: number | boolean;
  /** The field's bits, most significant first, as the netlist reads them. */
  binary: string;
  meaning: string;
}

/** The input word of one step() call, in every form a reader needs. */
export interface DecisionInputs {
  /** The 23-bit word (bit 0 = idle bit 0). */
  word: number;
  /** The 3 bytes the processor received, little-endian, as hex: what the trace shows. */
  hex: Hex;
  /** bits[i] is wire bit i, so the netlist's input pin i. */
  bits: (0 | 1)[];
  fields: InputField[];
  values: PolicyInputs;
}

/** The derived signals the circuit computes from the inputs (spec §3.3). */
export interface DecisionFlags {
  /** At least k guardians attested the death (true when k is 0). */
  inheritQuorum: boolean;
  /** k > 0 and at least k guardians voted for the same recovery wallet. */
  recoveryQuorum: boolean;
  /** idle >= threshold. */
  late: boolean;
  /** idle is at its maximum, 15. */
  maxed: boolean;
  alive: boolean;
  windowDone: boolean;
  kPositive: boolean;
}

/** Every field, bit and derived signal of a 23-bit input word. Pure: the web app lights the netlist with it. */
export function describeInputs(word: number): DecisionInputs {
  const w = word & 0x7fffff;
  const values = unpackInputs(w);
  const bits = Array.from({ length: 23 }, (_, i) => ((w >>> i) & 1) as 0 | 1);
  const fields = INPUT_FIELDS.map((f): InputField => {
    let binary = '';
    for (let i = f.to; i >= f.from; i--) binary += String(bits[i]);
    return { name: f.name, from: f.from, to: f.to, value: values[f.name], binary, meaning: f.meaning };
  });
  return { word: w, hex: wireHex(w), bits, fields, values };
}

/** The derived signals of spec §3.3 for an input word. */
export function decisionFlags(word: number): DecisionFlags {
  const f = flagBits(word & 0x7fffff);
  return {
    inheritQuorum: (f & F.INHQ) !== 0,
    recoveryQuorum: (f & F.RECQ) !== 0,
    late: (f & F.LATE) !== 0,
    maxed: (f & F.MAXED) !== 0,
    alive: (f & F.ALIVE) !== 0,
    windowDone: (f & F.WD) !== 0,
    kPositive: (f & F.KPOS) !== 0,
  };
}

const wireHex = (w: number): Hex =>
  `0x${[w & 0xff, (w >>> 8) & 0xff, (w >>> 16) & 0xff].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
