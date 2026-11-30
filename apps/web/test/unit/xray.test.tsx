import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createAtropyle, type DecisionTrace } from '@atropyle/sdk';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { createTransport, type EIP1193RequestFn, encodeFunctionResult, RpcRequestError, type Transport } from 'viem';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VerifyPage } from '../../src/app/verify/verify-page';
import type { VerifySite } from '../../src/app/verify/verify-report';
import { XrayReport } from '../../src/app/verify/xray-report';
import { renderWithProviders } from '../helpers/render';

/**
 * The Decision X-ray on the real Drill A payout: the SDK's own traceDecision, run on every JSON-RPC answer of that
 * transaction as packages/sdk recorded them read-only from X Layer mainnet (block 77,144,967), so these tests see the
 * DecisionTrace the page gets from the chain.
 */
type Entry = { method: string; params: unknown[]; result: unknown };
type Source = 'read' | 'trace' | 'okx' | 'drpc';
const FIXTURE = JSON.parse(
  // Vitest runs in apps/web; happy-dom gives import.meta.url no file scheme.
  readFileSync(join(process.cwd(), '../../packages/sdk/test/unit/fixtures/decision-drill-a.json'), 'utf8'),
) as { tx: string; rpc: Record<Source, Entry[]> };
const TX = FIXTURE.tx;
const VAULT = '0xb8BFC1Ba01891AcCfd6b4A4BeC4Eccd542C2F7bD';
const OKX = 'https://rpc.xlayer.tech';
const DRPC = 'https://xlayer.drpc.org';
const STEP = '0x523db7bacd35a6efc384367d66aec1cba07a4a05';

type Patch = (method: string, params: unknown[], result: unknown) => unknown;

function replay(name: Source, url: string, patch?: Patch): Transport {
  return () =>
    createTransport(
      {
        key: name,
        name,
        type: 'replay',
        retryCount: 0,
        request: (async ({ method, params }: { method: string; params?: unknown }) => {
          const list = (params ?? []) as unknown[];
          const e = FIXTURE.rpc[name].find(
            (x) => x.method === method && JSON.stringify(x.params) === JSON.stringify(list),
          );
          if (!e) throw new Error(`no recorded answer for ${name} ${method}`);
          const result = structuredClone(e.result);
          return patch ? patch(method, list, result) : result;
        }) as EIP1193RequestFn,
      },
      { url },
    );
}

function atro(p: Partial<Record<Source, Patch>> = {}) {
  return createAtropyle({
    chain: 'xlayer',
    transport: replay('read', OKX, p.read),
    verifyTransports: [replay('okx', OKX, p.okx), replay('drpc', DRPC, p.drpc)],
    traceTransport: replay('trace', DRPC, p.trace),
  });
}

const cpuAbi = [
  {
    type: 'function',
    name: 'step',
    stateMutability: 'view',
    inputs: [],
    outputs: [
      { name: 'next', type: 'bytes' },
      { name: 'out', type: 'bytes' },
    ],
  },
] as const;

/** step() answered with another next state and outputs: what a processor that disagreed would say. */
const otherAnswer: Patch = (method, params, result) =>
  method === 'eth_call' && (params[0] as { to?: string }).to?.toLowerCase() === STEP
    ? encodeFunctionResult({ abi: cpuAbi, functionName: 'step', result: ['0x01', '0x00'] })
    : result;

const SITE: VerifySite = {
  version: '0.1.0',
  explorer: 'https://www.oklink.com/xlayer',
  cpu: '0x523db7bacD35a6EFc384367D66AEC1CBA07a4A05',
  quorumGroups: 2,
};

const sdk = vi.hoisted(() => ({ atro: null as unknown, trace: ['https://xlayer.drpc.org'] }));
vi.mock('../../src/chain/load', async () => {
  const { getDeployment } = await import('@atropyle/sdk');
  const chain = {
    loadDeployment: () => getDeployment('xlayer'),
    createSdk: (deployment: unknown) => ({
      deployment,
      atro: sdk.atro,
      rpc: { read: [OKX], verify: [[OKX], [DRPC]], trace: sdk.trace },
    }),
  };
  return { loadChainImpl: async () => chain, peekChainImpl: () => chain };
});
vi.mock('next/navigation', () => ({ usePathname: () => '/verify/', useRouter: () => ({ push: vi.fn() }) }));

let real: DecisionTrace;
beforeEach(async () => {
  real ??= await atro().traceDecision(TX);
  sdk.atro = atro();
  sdk.trace = [DRPC];
});
afterEach(() => {
  window.history.replaceState(null, '', '/');
});

// Spaces and line breaks only: \s would match the no-break space that binds X and Layer.
const text = (id: string) =>
  screen
    .getByTestId(id)
    .textContent?.replace(/[ \t\n]+/g, ' ')
    .trim();

describe('the X-ray of the Drill A payout', () => {
  it('says the mandatory sentence, with the block and the gas of the real step() call', () => {
    renderWithProviders(<XrayReport trace={real} site={SITE} />, { lang: 'en' });
    expect(screen.getByTestId('xray-verdict')).toHaveAttribute('data-verdict', 'confirmed');
    expect(text('xray-caption')).toBe(
      'ATRO computed this in block 77,144,967 (609,057 gas). Your browser recomputed it. X\u00a0Layer, asked again, agrees.',
    );
    expect(screen.getByTestId('xray-decided')).toHaveTextContent(/Alarm window.*Released to heirs/);
  });

  it('names its sources as the plan says: trace from dRPC, confirmed by OKX through state and eth_call', () => {
    renderWithProviders(<XrayReport trace={real} site={SITE} />, { lang: 'en' });
    expect(text('xray-sources-lead')).toBe('Trace from dRPC, confirmed by OKX through state and eth_call.');
    const tile = (id: string) => screen.getByTestId(`xray-source-${id}`);
    expect(tile('trace')).toHaveTextContent('trace: dRPC');
    expect(tile('state')).toHaveTextContent('state: OKX');
    expect(tile('call')).toHaveTextContent('eth_call: 2 operators');
    // Each operator by name, so a single one (a DeWEB copy without the cross-check) never reads as "each".
    expect(tile('call')).toHaveTextContent(/gets the same answer from (OKX and dRPC|dRPC and OKX)\./);
    for (const id of ['trace', 'state', 'call', 'recompute']) expect(tile(id)).toHaveAttribute('data-status', 'ok');
    // The receipt check reads the receipt from OKX, not from the trace's node: its text says so.
    expect(tile('trace')).toHaveTextContent('The receipt, read from OKX, records the same change of state.');
    expect(tile('recompute')).toHaveTextContent('recompute: this device');
    expect(tile('recompute')).toHaveTextContent('This device ran the netlist read from the chain');
    expect(tile('state')).toHaveTextContent('The vault at block 77,144,966, at the time of block 77,144,967');
    // Never that two operators traced it: the trace has one source.
    expect(document.body.textContent).not.toMatch(/operators traced/i);
  });

  it('names the one operator when the eth_call was asked of one', () => {
    const one = { ...real, sources: { ...real.sources, ethCall: real.sources.ethCall.slice(0, 1) } };
    renderWithProviders(<XrayReport trace={one} site={SITE} />, { lang: 'en' });
    const tile = screen.getByTestId('xray-source-call');
    expect(tile).toHaveTextContent('eth_call: 1 operator');
    expect(tile).toHaveTextContent(`gets the same answer from ${one.sources.ethCall[0].label}.`);
  });

  it('shows the 23 bits the processor received, in plain words', () => {
    renderWithProviders(<XrayReport trace={real} site={SITE} />, { lang: 'en' });
    const value = (f: string) => within(screen.getByTestId(`xray-bit-${f}`)).getAllByRole('cell')[0].textContent;
    expect(value('idle')).toBe('5');
    expect(value('threshold')).toBe('2');
    expect(value('inhVotes')).toBe('0');
    expect(value('k')).toBe('0');
    expect(value('alive')).toBe('No');
    expect(value('windowDone')).toBe('Yes');
    expect(screen.getByTestId('xray-bit-idle')).toHaveTextContent('0101');
    expect(screen.getByTestId('xray-bit-state')).toHaveTextContent('001');
    expect(screen.getByTestId('xray-bits')).toHaveTextContent('Periods without a check-in');
  });

  it("draws this device's own run of the step, which gives the release the trace shows", () => {
    renderWithProviders(<XrayReport trace={real} site={SITE} />, { lang: 'en' });
    expect(screen.getByTestId('xray-drawing')).toHaveAttribute('data-agrees', 'true');
    const figure = screen.getByTestId('xray-figure');
    expect(figure).toHaveAttribute('data-release', 'true');
    expect(figure).toHaveAttribute('aria-hidden', 'true');
    const on = [...figure.querySelectorAll('.xr-pin[data-kind="input"][data-on]')].map((p) =>
      p.getAttribute('data-bit'),
    );
    expect(on).toEqual(['0', '2', '5', '22']);
    expect(figure.querySelector('.xr-pin[data-kind="output"][data-bit="2"][data-on] .xr-ring')).not.toBeNull();
    expect(screen.getByTestId('xray-drawing')).toHaveTextContent('196 NAND gates and 3 latches in 39 layers');
    expect(screen.getByTestId('xray-drawing')).toHaveTextContent('The release output carries 1: the vault passes on.');
  });

  it('rings the pins of the input the reader points at, and plays again on request', () => {
    renderWithProviders(<XrayReport trace={real} site={SITE} />, { lang: 'en' });
    fireEvent.pointerEnter(screen.getByTestId('xray-bit-idle'));
    const ringed = () =>
      [...screen.getByTestId('xray-figure').querySelectorAll('[data-hl]')].map((p) => p.getAttribute('data-bit'));
    expect(ringed()).toEqual(['0', '1', '2', '3']);
    fireEvent.pointerLeave(screen.getByTestId('xray-bit-idle'));
    expect(ringed()).toEqual([]);
    const before = screen.getByTestId('xray-figure');
    fireEvent.click(screen.getByTestId('xray-replay'));
    expect(screen.getByTestId('xray-figure')).not.toBe(before);
  });

  it('never claims the payout split, and links the vault and its own check', () => {
    renderWithProviders(<XrayReport trace={real} site={SITE} />, { lang: 'en' });
    expect(screen.getByTestId('xray-limits')).toHaveTextContent(
      "How the assets are split is the vault contract's own code",
    );
    expect(screen.getByTestId('xray-verify-vault')).toHaveAttribute('href', `/verify/#${VAULT}`);
    expect(screen.getByRole('link', { name: 'Open the vault' })).toHaveAttribute('href', `/vault/#${VAULT}`);
  });

  it('reads in Vietnamese too', () => {
    renderWithProviders(<XrayReport trace={real} site={SITE} />, { lang: 'vi' });
    expect(text('xray-caption')).toBe(
      'ATRO đã tính điều này ở block 77.144.967 (609.057 gas). Trình duyệt của bạn đã tính lại. X\u00a0Layer, khi được hỏi lại, cũng cho cùng kết quả.',
    );
    expect(text('xray-sources-lead')).toBe('Trace từ dRPC, được OKX xác nhận qua state và eth_call.');
  });
});

describe('the X-ray when a source disagrees', () => {
  it('shows the mismatch the SDK found: the operators asked again give another answer', async () => {
    const r = await atro({ okx: otherAnswer, drpc: otherAnswer }).traceDecision(TX);
    renderWithProviders(<XrayReport trace={r} site={SITE} />, { lang: 'en' });
    const verdict = screen.getByTestId('xray-verdict');
    expect(verdict).toHaveAttribute('data-verdict', 'mismatch');
    expect(verdict).toHaveAttribute('role', 'alert');
    expect(text('xray-caption')).toContain('but at least one source gives another answer');
    expect(screen.getByTestId('xray-source-call')).toHaveAttribute('data-status', 'mismatch');
    expect(screen.getByTestId('xray-source-call')).toHaveTextContent('gives a different next state and outputs');
    expect(screen.getByTestId('xray-source-state')).toHaveAttribute('data-status', 'ok');
    // Never "confirmed by" beside a disagreement.
    expect(text('xray-sources-lead')).toBe('Trace from dRPC. Each tile says whether its source agrees with it.');
    expect(document.body.textContent).not.toContain('confirmed by');
  });

  it('says which operator answers differ from each other', async () => {
    const r = await atro({ drpc: otherAnswer }).traceDecision(TX);
    renderWithProviders(<XrayReport trace={r} site={SITE} />, { lang: 'en' });
    expect(screen.getByTestId('xray-source-call')).toHaveTextContent('The operators gave different answers.');
  });

  it("calls it a mismatch when this page's own drawing gives another answer than the trace", () => {
    const d = real.decisions[0];
    const forged = { ...real, decisions: [{ ...d, next: { code: 0, name: 'active' as const } }] };
    renderWithProviders(<XrayReport trace={forged} site={SITE} />, { lang: 'en' });
    expect(screen.getByTestId('xray-verdict')).toHaveAttribute('data-verdict', 'mismatch');
    expect(screen.getByTestId('xray-drawing-differs')).toBeInTheDocument();
  });

  it('says so when another transaction of the block touched the vault first: the inputs come from the trace alone', () => {
    const d = real.decisions[0];
    const state = { ...d.checks.state, status: 'skipped' as const };
    const touched = {
      ...real,
      decisions: [{ ...d, touchedBefore: true, verdict: 'partial' as const, checks: { ...d.checks, state } }],
    };
    renderWithProviders(<XrayReport trace={touched} site={SITE} />, { lang: 'en' });
    expect(screen.getByTestId('xray-verdict')).toHaveAttribute('data-verdict', 'partial');
    expect(screen.getByTestId('xray-source-state')).toHaveTextContent(
      'Another transaction changed the vault earlier in block 77,144,967. The inputs come from the trace alone.',
    );
    // The state was not checked, so nothing says it confirmed the decision through state.
    expect(text('xray-sources-lead')).toBe('Trace from dRPC. Each tile says whether its source agrees with it.');
    expect(text('xray-caption')).toContain('the notes and tiles below say what');
  });

  it('shows the recompute when this device could not read the netlist from the chain', () => {
    const d = real.decisions[0];
    const recompute = { ...d.checks.recompute, status: 'skipped' as const, error: 'RPC_UNAVAILABLE' as const };
    const skipped = { ...real, decisions: [{ ...d, verdict: 'partial' as const, checks: { ...d.checks, recompute } }] };
    renderWithProviders(<XrayReport trace={skipped} site={SITE} />, { lang: 'en' });
    expect(screen.getByTestId('xray-verdict')).toHaveAttribute('data-verdict', 'partial');
    const tile = screen.getByTestId('xray-source-recompute');
    expect(tile).toHaveAttribute('data-status', 'skipped');
    expect(tile).toHaveTextContent('Could not be asked from here (RPC_UNAVAILABLE).');
  });

  it('never calls a contract the factory did not create a vault, nor links it as one', () => {
    const d = real.decisions[0];
    // Every check agrees, as they would for a contract that copies a vault's views and events.
    const fake = { ...real, decisions: [{ ...d, registered: false, verdict: 'partial' as const }], confirmed: false };
    renderWithProviders(<XrayReport trace={fake} site={SITE} />, { lang: 'en' });
    const verdict = screen.getByTestId('xray-verdict');
    expect(verdict).toHaveAttribute('data-verdict', 'notVault');
    expect(verdict).toHaveAttribute('role', 'alert');
    expect(verdict).toHaveTextContent('Not a decision of an Atropyle vault');
    expect(text('xray-caption')).toContain('the contract that asked is not a vault of this deployment');
    expect(screen.getByTestId('xray-note-vault')).toHaveTextContent(
      'This contract is not a vault of the Atropyle factory.',
    );
    expect(text('xray-sources-lead')).not.toContain('confirmed by');
    expect(screen.queryByRole('link', { name: 'Open the vault' })).toBeNull();
    expect(screen.queryByTestId('xray-verify-vault')).toBeNull();
    expect(document.body.textContent).not.toContain('Every source agrees');
  });

  it('says when it could not read whether the contract is a vault', () => {
    const d = real.decisions[0];
    const unknown = { ...real, decisions: [{ ...d, registered: null, verdict: 'partial' as const }], confirmed: false };
    renderWithProviders(<XrayReport trace={unknown} site={SITE} />, { lang: 'en' });
    expect(screen.getByTestId('xray-verdict')).toHaveAttribute('data-verdict', 'partial');
    expect(screen.getByTestId('xray-note-vault')).toHaveTextContent(
      'Whether this contract is a vault of the Atropyle factory could not be read.',
    );
  });

  it('has an empty state for a transaction that asked the circuit nothing', () => {
    renderWithProviders(<XrayReport trace={{ ...real, decisions: [], confirmed: false }} site={SITE} />, {
      lang: 'en',
    });
    expect(screen.getByTestId('xray-empty')).toHaveTextContent('No decision in this transaction');
  });
});

describe('/verify/#tx=', () => {
  it('opens the X-ray of the transaction in the fragment', async () => {
    window.history.replaceState(null, '', `/verify/#tx=${TX}`);
    renderWithProviders(<VerifyPage site={SITE} />, { lang: 'en' });
    expect(await screen.findByTestId('xray-loading')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('xray-verdict')).toHaveAttribute('data-verdict', 'confirmed'), {
      timeout: 10_000,
    });
    expect(screen.queryByTestId('verify-missing')).toBeNull();
  });

  it('opens it from the form too, for a pasted transaction hash', async () => {
    window.history.replaceState(null, '', '/verify/');
    renderWithProviders(<VerifyPage site={SITE} />, { lang: 'en' });
    fireEvent.change(await screen.findByTestId('verify-open-input'), { target: { value: TX } });
    await act(async () => fireEvent.click(screen.getByTestId('verify-open')));
    expect(window.location.hash).toBe(`#tx=${TX}`);
    expect(await screen.findByTestId('xray')).toBeInTheDocument();
  });

  it('keeps a malformed transaction fragment in the field, marked wrong', async () => {
    window.history.replaceState(null, '', '/verify/#tx=0x1234');
    renderWithProviders(<VerifyPage site={SITE} />, { lang: 'en' });
    const input = await screen.findByTestId('verify-open-input');
    expect(input).toHaveValue('tx=0x1234');
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });

  it('asks for the cross-check, and traces nothing, when no node of its own chain traces (DeWEB)', async () => {
    sdk.trace = [];
    const traced = vi.spyOn(sdk.atro as { traceDecision: (tx: string) => unknown }, 'traceDecision');
    window.history.replaceState(null, '', `/verify/#tx=${TX}`);
    renderWithProviders(<VerifyPage site={SITE} />, { lang: 'en' });
    const box = await screen.findByTestId('xray-needs-crosscheck');
    expect(box).toHaveTextContent('Turn on the cross-check on the Status page');
    expect(within(box).getByRole('link', { name: 'Open the cross-check' })).toHaveAttribute(
      'href',
      '/status/#status-cross',
    );
    expect(traced).not.toHaveBeenCalled();
  });

  it('says what it waits for, in plain sight', async () => {
    window.history.replaceState(null, '', `/verify/#tx=${TX}`);
    renderWithProviders(<VerifyPage site={SITE} />, { lang: 'en' });
    const loading = await screen.findByTestId('xray-loading');
    const line = within(loading).getByText(/Reading the transaction and its trace/);
    expect(line).not.toHaveClass('sr-only');
  });

  it('reports a trace RPC that cannot trace, with a retry', async () => {
    sdk.atro = atro({
      trace: () => {
        throw new RpcRequestError({ body: {}, url: DRPC, error: { code: -32601, message: 'method not found' } });
      },
    });
    window.history.replaceState(null, '', `/verify/#tx=${TX}`);
    renderWithProviders(<VerifyPage site={SITE} />, { lang: 'en' });
    await waitFor(() => expect(screen.getByTestId('xray-error')).toBeInTheDocument(), { timeout: 10_000 });
    expect(screen.getByTestId('xray-error')).toHaveAttribute('data-code', 'RPC_UNAVAILABLE');
  });
});
