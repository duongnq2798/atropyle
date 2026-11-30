import type { AtropyleClient, Decision, DecisionCheck, DecisionSource, DecisionTrace, Deployment } from '@atropyle/sdk';
import type { ExplainDecisionInput } from './inputs';
import { type ExplainDecisionOutput, ExplainDecisionOutputSchema } from './schemas';
import { finish } from './untrusted';

/** Host name only: an RPC URL can carry an API key in its path or query string. */
function hostOf(url: string | null): string | null {
  if (url === null) return null;
  try {
    return new URL(url).host;
  } catch {
    return 'invalid-url';
  }
}
const sourcesJson = (ss: readonly DecisionSource[]) => ss.map((s) => ({ label: s.label, host: hostOf(s.url) }));

const checkJson = (c: DecisionCheck) => ({ ...c, sources: sourcesJson(c.sources) });

/** The labels of some sources, once each, joined in plain English: "OKX", "OKX and dRPC". */
export function labelsOf(ss: readonly DecisionSource[]): string {
  const labels = [...new Set(ss.map((s) => s.label))];
  if (labels.length <= 1) return labels[0] ?? 'no operator';
  return `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`;
}

/** The Decision X-ray of `tx` on the deployment's web app, or null when it has none. */
export function xrayLink(d: Pick<Deployment, 'webUrl'>, tx: string): string | null {
  if (!d.webUrl) return null;
  try {
    const base = new URL(d.webUrl);
    if (!base.pathname.endsWith('/')) base.pathname += '/';
    return new URL(`verify/#tx=${tx}`, base).toString();
  } catch {
    return null;
  }
}

const gas = (g: bigint) => g.toLocaleString('en-US');
const yesNo = (b: boolean) => (b ? 'yes' : 'no');
const stateName = (s: Decision['state']) => s.name ?? `unknown state ${s.code}`;

function outWords(d: Decision): string {
  const flags = [d.out.alarm && 'alarm', d.out.cancel && 'cancel', d.out.release && 'release'].filter(Boolean);
  return flags.length > 0 ? flags.join(', ') : 'no output';
}

/** "idle 5, threshold 2, …, windowDone yes", from typed fields only. */
export function inputWords(d: Decision): string {
  return d.inputs.fields.map((f) => `${f.name} ${typeof f.value === 'boolean' ? yesNo(f.value) : f.value}`).join(', ');
}

const CHECK_NAMES = { state: 'state', ethCall: 'eth_call', receipt: 'receipt', recompute: 'recompute' } as const;

function decisionLines(d: Decision): string[] {
  const by = d.call.function ?? `call ${d.call.selector}`;
  const lines = [
    `Decision ${d.index + 1}: ${askerOf(d)}, ${by} by ${d.caller}: ${stateName(d.state)} -> ${stateName(d.next)} (${outWords(d)}), ${gas(d.gas)} gas${d.applied ? '' : ', not applied'}.`,
    `  Inputs ${d.inputs.hex}: ${inputWords(d)}.`,
  ];
  for (const [key, label] of Object.entries(CHECK_NAMES) as [keyof Decision['checks'], string][]) {
    const c = d.checks[key];
    lines.push(`  ${label} (${labelsOf(c.sources)}): ${c.status}. ${c.note}`);
  }
  return lines;
}

/** The sentence that names who traced and who confirmed, for a decision confirmed four ways. */
export function confirmedBy(t: Pick<DecisionTrace, 'sources'>): string {
  return `Trace from ${labelsOf(t.sources.trace)}, confirmed by ${labelsOf(t.sources.state)} through state and eth_call.`;
}

/** The contract that asked, named for what it is: only a registered vault of this deployment is called a vault. */
function askerOf(d: Decision): string {
  if (d.registered === false) return `contract ${d.vault} (not a vault of this deployment's factory)`;
  if (!d.matchesDeployment) return `contract ${d.vault} (it asks policy ${d.policyId}, not this deployment's)`;
  if (d.registered === null) return `contract ${d.vault} (whether it is a vault of this deployment could not be read)`;
  return `vault ${d.vault}`;
}

function summaryOf(t: DecisionTrace): string {
  const where = `Transaction ${t.tx} in block ${t.blockNumber}`;
  if (t.decisions.length === 0) return `${where} asked the policy circuit nothing.`;
  if (t.decisions.length === 1) {
    const d = t.decisions[0];
    const head = `In block ${t.blockNumber}, the policy circuit decided ${stateName(d.state)} -> ${stateName(d.next)} (${outWords(d)}) for ${askerOf(d)}, using ${gas(d.gas)} gas.`;
    if (d.verdict === 'confirmed') return `${head} ${confirmedBy(t)}`;
    if (d.verdict === 'mismatch') {
      return `${head} A check DISAGREES with the trace: ${failedChecks(d).join(', ')}.`;
    }
    const skipped = skippedChecks(d);
    return skipped.length > 0
      ? `${head} Some checks did not run: ${skipped.join(', ')}.`
      : `${head} The checks agree with the trace, but they do not make this a decision of an Atropyle vault.`;
  }
  const mismatched = t.decisions.filter((d) => d.verdict === 'mismatch').length;
  const head = `${where} holds ${t.decisions.length} decisions of the policy circuit.`;
  if (t.confirmed) return `${head} Each one: ${confirmedBy(t)}`;
  if (mismatched > 0) return `${head} ${mismatched} of them DISAGREE with a check.`;
  return `${head} Some checks did not run.`;
}

const failedChecks = (d: Decision) =>
  Object.entries(d.checks)
    .filter(([, c]) => c.status === 'mismatch')
    .map(([k]) => CHECK_NAMES[k as keyof typeof CHECK_NAMES]);
const skippedChecks = (d: Decision) =>
  Object.entries(d.checks)
    .filter(([, c]) => c.status === 'skipped')
    .map(([k]) => CHECK_NAMES[k as keyof typeof CHECK_NAMES]);

/** Codes of this tool only, so they are not SDK warning codes. */
type DecisionWarning = { code: 'DECISION_MISMATCH' | 'NOT_DEPLOYMENT_VAULT'; message: string };

function warningsOf(t: DecisionTrace): DecisionWarning[] {
  const ws: DecisionWarning[] = [];
  if (t.decisions.some((d) => d.verdict === 'mismatch')) {
    ws.push({
      code: 'DECISION_MISMATCH',
      message: 'A source gives a different answer than the trace. Read the checks before trusting this decision.',
    });
  }
  if (t.decisions.some((d) => !d.matchesDeployment || d.registered === false)) {
    ws.push({
      code: 'NOT_DEPLOYMENT_VAULT',
      message: "A decision came from a vault that is not the deployment's own, or that runs another policy.",
    });
  }
  return ws;
}

/**
 * Explains every decision the policy circuit made in a transaction (client.traceDecision): the trace, then the
 * state, eth_call, receipt and recompute checks. It explains the circuit's decision only, not how the vault then
 * splits the assets.
 */
export async function explainDecision(
  atro: AtropyleClient,
  input: ExplainDecisionInput,
): Promise<ExplainDecisionOutput> {
  const t = await atro.traceDecision(input.tx);
  const explanation = t.decisions.flatMap(decisionLines);
  if (t.decisions.some((d) => d.out.release)) {
    explanation.push(
      'This explains the decision of the policy circuit. Who receives how much is decided by the vault contract.',
    );
  }
  return finish(ExplainDecisionOutputSchema, {
    tx: t.tx,
    chainId: t.chainId,
    blockNumber: t.blockNumber,
    blockTimestamp: t.blockTimestamp,
    transactionIndex: t.transactionIndex,
    status: t.status,
    from: t.from,
    to: t.to,
    sources: {
      trace: sourcesJson(t.sources.trace),
      state: sourcesJson(t.sources.state),
      ethCall: sourcesJson(t.sources.ethCall),
    },
    decisions: t.decisions.map((d) => ({
      ...d,
      checks: {
        state: checkJson(d.checks.state),
        ethCall: checkJson(d.checks.ethCall),
        receipt: checkJson(d.checks.receipt),
        recompute: checkJson(d.checks.recompute),
      },
    })),
    confirmed: t.confirmed,
    link: xrayLink(atro.deployment, t.tx),
    explanation,
    summary: summaryOf(t),
    warnings: warningsOf(t),
  });
}
