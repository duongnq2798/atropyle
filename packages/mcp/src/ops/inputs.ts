import { AtropyleError, parseDuration } from '@atropyle/sdk';
import * as z from 'zod/v4';
import { AssetKindSchema } from './schemas';

const addr = (what: string) => z.string().describe(`${what}: a 0x address`);

/** Recovery lets other people take everything, so the tool surface names it as a power (plan-file.md). */
const RECOVERY_ENABLED =
  "Recovery. Off unless the owner asks for it. When true, k guardians who agree can move everything in the vault to a wallet they choose, meant for the owner's new wallet. The owner can stop it only by checking in before the window ends. Set true only if the owner asked for recovery and would trust any k of the guardians with everything.";

/**
 * Loose at every level: an unknown key reaches the SDK (validatePlan and validateSection report UNKNOWN_FIELD for it, and
 * the action path rejects it with PLAN_INVALID), so a misnamed field is an error and never silently dropped.
 */
export const HeirInputSchema = z.looseObject({
  account: addr('Heir'),
  bps: z.number().int().optional().describe('Share in basis points (10000 = 100%)'),
  percent: z.number().optional().describe('Share in percent. Give bps or percent, not both'),
});
export const TimingInputSchema = z.union([
  z.enum(['drill', 'sixMonths', 'twelveMonths']).describe('Timing preset'),
  z.looseObject({
    period: z.union([z.number(), z.string()]).describe('Check-in period: seconds, or 45s, 90m, 12h, 3d, 2w'),
    threshold: z.number().int().describe('Missed periods before the alarm (1 to 15)'),
    window: z.union([z.number(), z.string()]).describe('Time the owner has to cancel an alarm'),
  }),
]);
export const AssetInputSchema = z.looseObject({
  kind: AssetKindSchema,
  token: addr('Token contract'),
  id: z.union([z.string(), z.number()]).optional().describe('Token id, for ERC-721 and ERC-1155'),
  heir: z.number().int().optional().describe('Index of the heir who receives this NFT'),
});
export const PlanInputSchema = z
  .looseObject({
    version: z.literal(1).optional(),
    owner: addr('Owner').optional(),
    drill: z.boolean().optional(),
    heirs: z.array(HeirInputSchema),
    guardians: z.array(z.string()).optional(),
    k: z.number().int().optional(),
    recoveryEnabled: z.boolean().optional().describe(RECOVERY_ENABLED),
    timing: TimingInputSchema,
    assets: z.array(AssetInputSchema).optional(),
  })
  .describe('An atropyle.plan.json document');

export const VaultActionSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('checkIn') }),
  z.strictObject({ type: z.literal('setHeirs'), heirs: z.array(HeirInputSchema) }),
  z.strictObject({
    type: z.literal('setGuardians'),
    guardians: z.array(z.string()),
    k: z.number().int(),
    recoveryEnabled: z.boolean().describe(RECOVERY_ENABLED),
  }),
  z.strictObject({ type: z.literal('setTiming'), timing: TimingInputSchema }),
  z.strictObject({ type: z.literal('setAssets'), assets: z.array(AssetInputSchema) }),
  z.strictObject({
    type: z.literal('attestDeath'),
    on: z.boolean().describe('false withdraws an earlier attestation'),
  }),
  z.strictObject({
    type: z.literal('voteRecovery'),
    target: z.string().nullable().describe('New wallet that receives everything; null withdraws the vote'),
  }),
  z.strictObject({ type: z.literal('poke') }),
  z.strictObject({ type: z.literal('distribute') }),
  z.strictObject({ type: z.literal('revokeAll') }),
]);
export const AllowanceSchema = z.enum(['exact', 'unlimited']);
export const AtSchema = z
  .union([z.string(), z.number()])
  .describe(
    'When: unix seconds, an ISO 8601 date (UTC midnight, 2026-12-01) or date-time with Z or +-HH:MM (2026-12-01T00:00:00Z), or +<duration> after the latest block, such as +3d',
  );

export const GetVaultInputSchema = z.object({
  vault: addr('Vault'),
  as: addr('Account whose roles to show').optional(),
});
export const ListVaultsInputSchema = z.object({ account: addr('Account') });
export const SimulateInputSchema = z.object({
  vault: addr('Vault, for action mode').optional(),
  action: VaultActionSchema.optional(),
  plan: PlanInputSchema.optional().describe('Plan mode: preview the timeline of a vault that does not exist yet'),
  drill: z.boolean().optional(),
  as: addr('Who acts (action mode) or the owner (plan mode)').optional(),
  at: AtSchema.optional(),
});
export const CheckPlanInputSchema = z.object({
  plan: PlanInputSchema,
  owner: addr('Owner; defaults to plan.owner').optional(),
  drill: z.boolean().optional(),
});
export const VerifyInputSchema = z.object({
  vault: addr('Vault to check as well').optional(),
  policy: z.boolean().optional().describe('false skips the 2^26 policy proof and only checks the vault'),
  p9Seed: z
    .string()
    .regex(/^\d{1,20}$/)
    .optional()
    .describe('Seed of the P9 vectors, a decimal number below 2^64 (not a wallet seed); random when omitted'),
});
export const ExplainDecisionInputSchema = z.object({
  tx: z
    .string()
    .regex(/^0x[0-9a-fA-F]{64}$/)
    .describe('Hash of a mined transaction that called a vault: 0x and 64 hex digits'),
});
export const InspectTapeoutInputSchema = z.object({
  ref: z
    .string()
    .min(1)
    .max(200)
    .describe(
      'The TapeOut circuit: a DeWEB name such as 4.2.440.tape, a gateway URL such as https://4-2-440.tapekit.org/, or <processor>:<circuit id>',
    ),
  maxFiles: z
    .number()
    .int()
    .min(0)
    .max(500)
    .optional()
    .describe('Site files whose details are read; the others are counted. Default 100'),
  tokens: z
    .array(addr('ERC-20 token'))
    .max(20)
    .optional()
    .describe("ERC-20 balances of the container to read besides the deployment's fee tokens"),
});
/** Most MCP clients end a request after 60 s, so the default stays under it. */
export const WATCH_DEFAULT_TIMEOUT = 50;
export const WATCH_MAX_TIMEOUT = 600;
export const WATCH_DEFAULT_INTERVAL = 5;
export const WatchVaultInputSchema = z.object({
  vault: addr('Vault'),
  timeout: z
    .number()
    .int()
    .min(1)
    .max(WATCH_MAX_TIMEOUT)
    .optional()
    .describe(
      `Seconds to wait at most, 1 to ${WATCH_MAX_TIMEOUT}. Default ${WATCH_DEFAULT_TIMEOUT}: many clients end a request after 60 s`,
    ),
  interval: z
    .number()
    .int()
    .min(2)
    .max(60)
    .optional()
    .describe(
      `Seconds between two polls, 2 to 60. Default ${WATCH_DEFAULT_INTERVAL}. A poll costs one or two RPC calls`,
    ),
  fromBlock: z
    .union([z.string().regex(/^\d{1,20}$/), z.number().int().min(0)])
    .optional()
    .describe(
      'Report events from this block on: pass `resume.fromBlock` of the previous watch so nothing between two calls is missed. Default: the block after the latest',
    ),
});
export type WatchVaultInput = z.output<typeof WatchVaultInputSchema>;

export const PrepareCreateVaultInputSchema = z.object({
  plan: PlanInputSchema,
  owner: addr('Owner, who signs; defaults to plan.owner').optional(),
  drill: z.boolean().optional(),
  feeToken: addr('Fee token').optional(),
  salt: z
    .string()
    .regex(/^0x[0-9a-fA-F]{64}$/)
    .optional(),
  allowance: AllowanceSchema.optional(),
  webUrl: z.url().optional().describe('Base URL of the Atropyle web app for the signing link'),
});
export const PrepareActionInputSchema = z.object({
  vault: addr('Vault'),
  action: VaultActionSchema,
  as: addr('Who signs'),
  allowance: AllowanceSchema.optional(),
  at: AtSchema.optional().describe(
    'Predict the effect at this time (the effect field of each step); every step is simulated at the latest block. Same formats as simulate: unix seconds, an ISO 8601 date or date-time, or +<duration> after the latest block, such as +3d',
  ),
  webUrl: z.url().optional().describe('Base URL of the Atropyle web app for the signing link'),
});

export type VaultActionInput = z.output<typeof VaultActionSchema>;
export type GetVaultInput = z.output<typeof GetVaultInputSchema>;
export type ListVaultsInput = z.output<typeof ListVaultsInputSchema>;
export type SimulateInput = z.output<typeof SimulateInputSchema>;
export type CheckPlanInput = z.output<typeof CheckPlanInputSchema>;
export type VerifyInput = z.output<typeof VerifyInputSchema>;
export type ExplainDecisionInput = z.output<typeof ExplainDecisionInputSchema>;
export type InspectTapeoutInput = z.output<typeof InspectTapeoutInputSchema>;
export type PrepareCreateVaultInput = z.output<typeof PrepareCreateVaultInputSchema>;
export type PrepareActionInput = z.output<typeof PrepareActionInputSchema>;

const badTime = () =>
  new AtropyleError('INVALID_OPTIONS', {
    message: 'Cannot read this time.',
    hint: 'Use unix seconds, a date (2026-12-01, read as UTC midnight), a date-time with its zone (2026-12-01T00:00:00Z or 2026-12-01T09:00:00+07:00), or +<duration> such as +3d.',
  });

const MAX_UNIX_SECONDS = 999_999_999_999n;
// A date, or a date-time that names its zone. A date-time without a zone would depend on the host's local time.
const ISO_AT = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2}))?$/;

/** Seconds of an anchored ISO 8601 string, or null when it is malformed, ambiguous or not a real calendar date. */
function isoSeconds(s: string): bigint | null {
  const m = ISO_AT.exec(s);
  if (!m) return null;
  const [y, mo, d, h, mi, sec] = m.slice(1, 7).map((x) => Number(x ?? 0));
  const ms = Date.UTC(y, mo - 1, d, h, mi, sec);
  const back = new Date(ms);
  // Rolled over (2026-02-30) or out of range (hour 24, minute 60).
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null;
  if (h > 23 || mi > 59 || sec > 59) return null;
  let offset = 0;
  const zone = m[7];
  if (zone && zone !== 'Z') {
    const [zh, zm] = zone.slice(1).split(':').map(Number);
    if (zh > 23 || zm > 59) return null;
    offset = (zone[0] === '-' ? -1 : 1) * (zh * 60 + zm) * 60_000;
  }
  const utc = ms - offset;
  return utc >= 0 ? BigInt(Math.floor(utc / 1000)) : null;
}

/** `--at` and the `at` tool argument. `base` is the timestamp of the latest block. */
export function parseAt(input: string | number, base: bigint): bigint {
  if (typeof input === 'number') {
    if (!Number.isSafeInteger(input) || input < 0 || BigInt(input) > MAX_UNIX_SECONDS) throw badTime();
    return BigInt(input);
  }
  const s = input.trim();
  if (/^\d+$/.test(s)) {
    if (BigInt(s) > MAX_UNIX_SECONDS) throw badTime();
    return BigInt(s);
  }
  if (s.startsWith('+')) {
    try {
      return base + BigInt(parseDuration(s.slice(1), 'at'));
    } catch {
      throw badTime();
    }
  }
  const iso = isoSeconds(s);
  if (iso === null) throw badTime();
  return iso;
}
