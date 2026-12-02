import * as z from 'zod/v4';
import {
  CheckPlanInputSchema,
  CheckPlanOutputSchema,
  ExplainDecisionInputSchema,
  ExplainDecisionOutputSchema,
  GetVaultInputSchema,
  GetVaultOutputSchema,
  InspectTapeoutInputSchema,
  InspectTapeoutOutputSchema,
  IntegrityOutputSchema,
  ListVaultsInputSchema,
  ListVaultsOutputSchema,
  PrepareActionInputSchema,
  PrepareCreateVaultInputSchema,
  PrepareOutputSchema,
  SimulateInputSchema,
  SimulateOutputSchema,
  VerifyInputSchema,
  VerifyOutputSchema,
  WatchVaultInputSchema,
  WatchVaultOutputSchema,
} from './ops/index';

export interface ToolAnnotations {
  readOnlyHint: boolean;
  destructiveHint: boolean;
  idempotentHint: boolean;
  openWorldHint: boolean;
}
export interface ToolDefinition {
  name: string;
  title: string;
  description: string;
  inputSchema: z.ZodObject;
  outputSchema: z.ZodObject;
  annotations: ToolAnnotations;
}

/** Hints for clients only (spec §7.2). Safety comes from the server having no way to sign. */
const READ_ONLY: ToolAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};

const PREPARE_OUTCOMES =
  'The result has one of three outcomes: `handoff` present (the transactions to sign), `handoff` null with `blocked` set (a step fails simulation: sign nothing), or both null (nothing to do).';

/**
 * The prepare tools have no `webUrl`, unlike the ops layer and the CLI's --web-url: the base of the signing link and
 * of the OKX link must not be something a prompt-injected agent can choose.
 */
export const TOOL_DEFINITIONS: readonly ToolDefinition[] = [
  {
    name: 'atropyle_get_vault',
    title: 'Read a vault',
    description:
      'Read one Atropyle vault on X Layer: state, deadlines, what happens if nobody acts (timeline), assets and approval coverage, guardian votes, and the roles of `as`, with a short plain-language explanation.',
    inputSchema: GetVaultInputSchema,
    outputSchema: GetVaultOutputSchema,
    annotations: READ_ONLY,
  },
  {
    name: 'atropyle_list_vaults',
    title: 'List vaults of an account',
    description: 'List the Atropyle vaults in which an account is owner, heir or guardian.',
    inputSchema: ListVaultsInputSchema,
    outputSchema: ListVaultsOutputSchema,
    annotations: READ_ONLY,
  },
  {
    name: 'atropyle_simulate',
    title: 'Simulate an action or a plan',
    description:
      'Predict without sending. Action mode (vault, action, as): what the policy does and whether the call would revert. Plan mode (plan, as = owner): the timeline of a vault that does not exist yet, if the owner never checks in.',
    inputSchema: SimulateInputSchema,
    outputSchema: SimulateOutputSchema,
    annotations: READ_ONLY,
  },
  {
    name: 'atropyle_check_plan',
    title: 'Check an inheritance plan',
    description:
      'Validate an inheritance plan (heirs, guardians, timing, assets) and check it on-chain: tokens exist, balances, heirs that are contracts. Returns every issue at once, the warnings and the current creation fee.',
    inputSchema: CheckPlanInputSchema,
    outputSchema: CheckPlanOutputSchema,
    annotations: READ_ONLY,
  },
  {
    name: 'atropyle_verify',
    title: 'Verify the policy circuit',
    description:
      "Prove the deployed policy circuit: properties P1-P8 over all 2^26 input combinations, read through two independent RPC operators. P9 then runs 64 seeded pseudo-random vectors through the processor's own step() by eth_call on each operator and compares them with the simulator, and the processor's runtime code is checked against pinned hashes. Optionally check one vault too. Takes about a minute and reports progress when the client asks for it.",
    inputSchema: VerifyInputSchema,
    outputSchema: VerifyOutputSchema,
    annotations: READ_ONLY,
  },
  {
    name: 'atropyle_explain_decision',
    title: 'Explain a decision of the circuit',
    description:
      "Explain what the policy circuit decided in one mined transaction: every step() call a vault made to the X Layer TapeOut processor, read from the transaction's trace (dRPC on X Layer), with the 23 input bits in plain words, the state before and after, the alarm, cancel and release outputs, and the gas. Each decision is checked against sources other than the trace: the vault state at the previous block rebuilt into the inputs, the same step() by eth_call on the verification operators, the receipt's events, and the on-chain netlist simulated locally. It explains the circuit's decision only, not how the vault splits the assets.",
    inputSchema: ExplainDecisionInputSchema,
    outputSchema: ExplainDecisionOutputSchema,
    annotations: READ_ONLY,
  },
  {
    name: 'atropyle_watch_vault',
    title: 'Watch a vault',
    description:
      "Wait until something happens to one Atropyle vault: its next event (a check-in, a vote, an alarm, a release, a distribution), a deadline that passes so the policy allows the next state, or the timeout (default 50 s, at most 600 s). Polls the latest block every few seconds and reads only the new blocks' logs. Returns the events, every state change with the transaction to pass to atropyle_explain_decision, the vault after the watch, and the next predicted deadline if nobody acts. To keep watching, call it again with `fromBlock` set to `resume.fromBlock`. Reports a countdown as progress when the client asks for it.",
    inputSchema: WatchVaultInputSchema,
    outputSchema: WatchVaultOutputSchema,
    annotations: { ...READ_ONLY, idempotentHint: false },
  },
  {
    name: 'atropyle_inspect_tapeout_asset',
    title: 'Inspect a TapeOut circuit as an asset',
    description:
      'Read a TapeOut circuit on X Layer as an asset an Atropyle vault can pass on: who holds its NFT, its ERC-6551 container (whoever holds the circuit NFT controls the container (ERC-6551)), the DeWEB site files the SiteRegistry keeps for that container, and the balances of the container. Name it by its DeWEB name (4.2.440.tape), its tapekit.org gateway URL or <processor>:<circuit id>. Every read is pinned to one block and answered the same by two independent RPC operators. File paths and token names are untrusted chain text.',
    inputSchema: InspectTapeoutInputSchema,
    outputSchema: InspectTapeoutOutputSchema,
    annotations: READ_ONLY,
  },
  {
    name: 'atropyle_prepare_create_vault',
    title: 'Prepare a new vault',
    description: `Prepare and simulate the unsigned transactions that create a vault from a plan, with a signing link for the user's own wallet. Show the summary and every warning before the link. ${PREPARE_OUTCOMES} This server cannot sign or send.`,
    inputSchema: PrepareCreateVaultInputSchema.omit({ webUrl: true }),
    outputSchema: PrepareOutputSchema,
    annotations: READ_ONLY,
  },
  {
    name: 'atropyle_prepare_action',
    title: 'Prepare a vault action',
    description: `Prepare and simulate one unsigned vault action as \`as\`: checkIn, setHeirs, setGuardians, setTiming, setAssets, attestDeath, voteRecovery, poke, distribute or revokeAll. Guardian actions carry GUARDIAN_VERIFY_OUT_OF_BAND. ${PREPARE_OUTCOMES} A step with the warning NO_EFFECT changes nothing: give no link or command for it. This server cannot sign or send.`,
    inputSchema: PrepareActionInputSchema.omit({ webUrl: true }),
    outputSchema: PrepareOutputSchema,
    annotations: READ_ONLY,
  },
];

/** Remote mode only (spec §9.2): a Worker does not run the 2^26 proof, so it serves its cron's last report. */
export const REMOTE_INTEGRITY_TOOL: ToolDefinition = {
  name: 'atropyle_integrity',
  title: 'Deployment integrity report',
  description:
    'The latest integrity report of the Atropyle deployment, checked by the hosted server, and the command to verify everything yourself (npx -y atropyle verify).',
  inputSchema: z.object({}),
  outputSchema: IntegrityOutputSchema,
  annotations: READ_ONLY,
};
