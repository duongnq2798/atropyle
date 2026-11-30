import { readFileSync } from 'node:fs';
import { createAtropyle } from '@atropyle/sdk';
import {
  createTransport,
  type EIP1193RequestFn,
  encodeFunctionResult,
  parseAbi,
  type Transport,
  toFunctionSelector,
} from 'viem';
import { afterEach, describe, expect, it } from 'vitest';
import { createAtropyleMcpServer } from '../../src/index';
import { ExplainDecisionOutputSchema, explainDecision, labelsOf, xrayLink } from '../../src/ops/index';
import { type Connected, connect } from '../helpers/connect';

// The SDK's recording of every JSON-RPC answer of the Drill A heir payout (X Layer mainnet, block 77144967).
type Entry = { method: string; params: unknown[]; result: unknown };
type Rpc = 'read' | 'trace' | 'okx' | 'drpc';
const FIXTURE = JSON.parse(
  readFileSync(new URL('../../../sdk/test/unit/fixtures/decision-drill-a.json', import.meta.url), 'utf8'),
) as { tx: string; rpc: Record<Rpc, Entry[]> };
const TX = FIXTURE.tx;
const VAULT = '0xb8BFC1Ba01891AcCfd6b4A4BeC4Eccd542C2F7bD';
// A key in the path, as some RPC providers give: it must never reach the output.
const DRPC = 'https://xlayer.drpc.org/key-abc123';
const OKX = 'https://rpc.xlayer.tech';

type Patch = (method: string, result: unknown, params: unknown[]) => unknown;

function replay(name: Rpc, url: string, patch?: Patch): Transport {
  return () =>
    createTransport(
      {
        key: name,
        name,
        type: 'replay',
        retryCount: 0,
        request: (async ({ method, params }: { method: string; params?: unknown }) => {
          const key = JSON.stringify(params ?? []);
          const e = FIXTURE.rpc[name].find((x) => x.method === method && JSON.stringify(x.params) === key);
          if (!e) throw new Error(`no recorded answer for ${name} ${method} ${key}`);
          const result = structuredClone(e.result);
          return patch ? patch(method, result, (params ?? []) as unknown[]) : result;
        }) as EIP1193RequestFn,
      },
      { url },
    );
}

const sdkOptions = (drpc?: Patch, read?: Patch) => ({
  chain: 'xlayer' as const,
  transport: replay('read', OKX, read),
  verifyTransports: [replay('okx', OKX), replay('drpc', DRPC, drpc)],
  traceTransport: replay('trace', DRPC),
});

/** eth_call on dRPC answers step() with another next state: the two operators disagree. */
const otherAnswer: Patch = (method, result) =>
  method === 'eth_call'
    ? encodeFunctionResult({
        abi: parseAbi(['function step(uint256, bytes, bytes) view returns (bytes, bytes)']),
        functionName: 'step',
        result: ['0x04', '0x04'],
      })
    : result;

describe('explainDecision on the Drill A payout (real mainnet answers)', () => {
  it('explains the release, confirmed four ways, with the sentence that names the sources', async () => {
    const out = await explainDecision(createAtropyle(sdkOptions()), { tx: TX });
    expect(ExplainDecisionOutputSchema.parse(out)).toEqual(out);
    expect(out).toMatchObject({
      schemaVersion: 1,
      tx: TX,
      chainId: 196,
      blockNumber: '77144967',
      transactionIndex: 10,
      status: 'success',
      confirmed: true,
      link: `https://atropyle.xyz/verify/#tx=${TX}`,
      sources: {
        trace: [{ label: 'dRPC', host: 'xlayer.drpc.org' }],
        state: [{ label: 'OKX', host: 'rpc.xlayer.tech' }],
        ethCall: [
          { label: 'OKX', host: 'rpc.xlayer.tech' },
          { label: 'dRPC', host: 'xlayer.drpc.org' },
        ],
      },
      warnings: [],
    });
    const d = out.decisions[0];
    expect(d).toMatchObject({
      vault: VAULT,
      call: { function: 'distribute' },
      state: { name: 'grace' },
      next: { name: 'releasedInherit' },
      out: { code: 4, release: true },
      gas: '609057',
      inputs: { hex: '0x250040', word: 0x400025 },
      verdict: 'confirmed',
    });
    expect(d.inputs.bits).toHaveLength(23);
    for (const c of Object.values(d.checks)) expect(c.status).toBe('ok');
    expect(out.summary).toBe(
      `In block 77144967, the policy circuit decided grace -> releasedInherit (release) for vault ${VAULT}, using 609,057 gas. Trace from dRPC, confirmed by OKX through state and eth_call.`,
    );
    expect(out.explanation).toContain(
      'This explains the decision of the policy circuit. Who receives how much is decided by the vault contract.',
    );
    expect(out.explanation[1]).toBe(
      '  Inputs 0x250040: idle 5, threshold 2, inhVotes 0, recVotes 0, k 0, alive no, windowDone yes.',
    );
    // Host names only: the key in the dRPC URL stays out of every field.
    expect(JSON.stringify(out)).not.toContain('key-abc123');
    expect(JSON.stringify(out)).not.toMatch(/two operators traced/i);
  });

  it('reports a mismatch when the operators disagree, with a warning', async () => {
    const out = await explainDecision(createAtropyle(sdkOptions(otherAnswer)), { tx: TX });
    const d = out.decisions[0];
    expect(d.verdict).toBe('mismatch');
    expect(d.checks.ethCall).toMatchObject({ status: 'mismatch', differs: ['operators'] });
    expect(out.confirmed).toBe(false);
    expect(out.summary).toContain('A check DISAGREES with the trace: eth_call.');
    expect(out.summary).not.toContain('confirmed by');
    expect(out.warnings.map((w) => w.code)).toEqual(['DECISION_MISMATCH']);
  });

  it('never calls a contract that the factory did not create a vault, nor says it was confirmed', async () => {
    const IS_VAULT = toFunctionSelector('isVault(address)');
    const notAVault: Patch = (method, result, params) =>
      method === 'eth_call' && String((params[0] as { data?: string }).data).startsWith(IS_VAULT)
        ? encodeFunctionResult({
            abi: parseAbi(['function isVault(address) view returns (bool)']),
            functionName: 'isVault',
            result: false,
          })
        : result;
    const out = await explainDecision(createAtropyle(sdkOptions(undefined, notAVault)), { tx: TX });
    const d = out.decisions[0];
    expect(d).toMatchObject({ registered: false, verdict: 'partial' });
    expect(out.confirmed).toBe(false);
    expect(out.summary).toContain(`for contract ${VAULT} (not a vault of this deployment's factory)`);
    expect(out.summary).toContain('do not make this a decision of an Atropyle vault');
    expect(out.summary).not.toContain('confirmed by');
    expect(out.summary).not.toContain(`vault ${VAULT}`);
    expect(out.warnings.map((w) => w.code)).toEqual(['NOT_DEPLOYMENT_VAULT']);
  });

  it('rejects a malformed hash with INVALID_OPTIONS', async () => {
    await expect(explainDecision(createAtropyle(sdkOptions()), { tx: '0x1234' })).rejects.toMatchObject({
      code: 'INVALID_OPTIONS',
    });
  });
});

describe('explain helpers', () => {
  it('names each source once, in plain English', () => {
    expect(labelsOf([])).toBe('no operator');
    expect(labelsOf([{ label: 'OKX', url: OKX }])).toBe('OKX');
    expect(
      labelsOf([
        { label: 'OKX', url: OKX },
        { label: 'OKX', url: 'https://xlayerrpc.okx.com' },
        { label: 'dRPC', url: DRPC },
      ]),
    ).toBe('OKX and dRPC');
  });

  it('builds the X-ray link under the web app, whatever the trailing slash', () => {
    const tx = `0x${'ab'.repeat(32)}`;
    expect(xrayLink({ webUrl: 'https://atropyle.xyz/' }, tx)).toBe(`https://atropyle.xyz/verify/#tx=${tx}`);
    expect(xrayLink({ webUrl: 'http://localhost:5173' }, tx)).toBe(`http://localhost:5173/verify/#tx=${tx}`);
    expect(xrayLink({ webUrl: 'https://example.test/app' }, tx)).toBe(`https://example.test/app/verify/#tx=${tx}`);
    expect(xrayLink({ webUrl: null }, tx)).toBeNull();
  });
});

describe('atropyle_explain_decision', () => {
  let c: Connected | undefined;
  afterEach(async () => {
    await c?.close();
    c = undefined;
  });

  it('returns the same output as the operation, as structuredContent', async () => {
    c = await connect(() => createAtropyleMcpServer({ sdk: sdkOptions() }));
    const r = await c.client.callTool({ name: 'atropyle_explain_decision', arguments: { tx: TX } });
    expect(r.isError ?? false).toBe(false);
    const out = r.structuredContent as { summary: string; confirmed: boolean };
    expect(out.confirmed).toBe(true);
    expect((r.content as { text: string }[])[0].text).toBe(out.summary);
  });

  it('refuses a hash that is not 32 bytes before any RPC', async () => {
    c = await connect(() => createAtropyleMcpServer({ sdk: sdkOptions() }));
    const r = await c.client.callTool({ name: 'atropyle_explain_decision', arguments: { tx: '0xabc' } });
    expect(r.isError).toBe(true);
    expect((r.content as { text: string }[])[0].text).toMatch(/Input validation error/);
  });
});
