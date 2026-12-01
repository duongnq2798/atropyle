import type { VaultSnapshot } from '@atropyle/sdk';
import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { HAS_SHOWCASE, parseShowcase, type Showcase } from '@/config/showcase';
import { Footer } from '@/shell/footer';
import type { ShowcaseCheck, ShowcaseReader } from '@/succession/confirm';
import { SuccessionSlot } from '@/succession/slot';
import { Succession, shortAddress } from '@/succession/view';
import { makeWrapper } from '../helpers/render';

vi.mock('next/navigation', () => ({
  usePathname: () => '/proof/',
  useRouter: () => ({ push: () => undefined, replace: () => undefined, prefetch: () => undefined }),
}));

// The slot's own read goes through confirmShowcase; the tests of the check itself use the real one.
const confirmMock = vi.hoisted(() => vi.fn());
const { confirmShowcase } = await vi.importActual<typeof import('@/succession/confirm')>('@/succession/confirm');
vi.mock('@/succession/confirm', async (orig) => {
  const real = await orig<typeof import('@/succession/confirm')>();
  return { ...real, confirmShowcase: (...a: Parameters<typeof real.confirmShowcase>) => confirmMock(...a) };
});

/** The rehearsal's values (fork of X Layer, 1 Dec 2026): circuit #4 on ATRO, its container and the showcase vault. */
const SHOWCASE: Showcase = {
  chainId: 196,
  cpu: '0x523db7bacD35a6EFc384367D66AEC1CBA07a4A05',
  tokenId: '4',
  container: '0x1460022b6cAC7BEd428eD6E460c2c4cAF8dea383',
  name: '4.2.440.tape',
  vault: '0x1E2138d3b1Aa617669AF47139824A8ed2e6EdF56',
};
const OWNER = '0xC0a61674Fa1caAd04500073ea94Ec9006D7A2375';

function snapshotOf(o: {
  state?: string;
  drill?: boolean;
  expiresAt?: bigint | null;
  coverage?: bigint;
  kind?: string;
  id?: bigint;
}): VaultSnapshot {
  return {
    config: { owner: OWNER, drill: o.drill ?? false },
    status: {
      state: o.state ?? 'active',
      expiresAt: o.expiresAt ?? null,
      expired: false,
      assets: [
        {
          index: 0,
          asset: { kind: o.kind ?? 'erc721', token: SHOWCASE.cpu, id: o.id ?? 4n, heir: 0 },
          coverage: o.coverage ?? 1n,
          held: 1n,
        },
      ],
    },
  } as unknown as VaultSnapshot;
}

function reader(o: Partial<ShowcaseReader> & { snap?: VaultSnapshot } = {}): ShowcaseReader {
  return {
    chainId: 196,
    registered: async () => true,
    snapshot: async () => o.snap ?? snapshotOf({}),
    ...o,
  };
}

const CONFIRMED: ShowcaseCheck = { confirmed: true, snapshot: snapshotOf({}) };
const MISSED: ShowcaseCheck = { confirmed: false, miss: 'notCovered' };

describe('the build config of the showcase', () => {
  it('is off in this test build, which has no showcase vault (not configured)', () => {
    expect(HAS_SHOWCASE).toBe(false);
  });

  it('reads a complete showcase and nothing half-written', () => {
    expect(parseShowcase(JSON.stringify(SHOWCASE))).toEqual(SHOWCASE);
    expect(parseShowcase('')).toBeNull();
    expect(parseShowcase(undefined)).toBeNull();
    expect(parseShowcase('{')).toBeNull();
    expect(parseShowcase(JSON.stringify({ ...SHOWCASE, vault: '0x12' }))).toBeNull();
    expect(parseShowcase(JSON.stringify({ ...SHOWCASE, tokenId: 4 }))).toBeNull();
    expect(parseShowcase(JSON.stringify({ ...SHOWCASE, name: 'atropyle.tape' }))).toBeNull();
    expect(parseShowcase(JSON.stringify({ ...SHOWCASE, chainId: '196' }))).toBeNull();
    expect(parseShowcase('null')).toBeNull();
  });
});

describe('confirmShowcase', () => {
  it('confirms a registered live vault that can move the circuit NFT', async () => {
    const r = await confirmShowcase(reader(), SHOWCASE);
    expect(r.confirmed).toBe(true);
  });

  it.each([
    ['otherChain', reader({ chainId: 31337 })],
    ['notVault', reader({ registered: async () => false })],
    ['released', reader({ snap: snapshotOf({ state: 'releasedInherit' }) })],
    ['released', reader({ snap: snapshotOf({ state: 'releasedRecover' }) })],
    ['drill', reader({ snap: snapshotOf({ drill: true }) })],
    ['drill', reader({ snap: snapshotOf({ expiresAt: 1n }) })],
    ['noAsset', reader({ snap: snapshotOf({ id: 5n }) })],
    ['noAsset', reader({ snap: snapshotOf({ kind: 'erc1155' }) })],
    ['notCovered', reader({ snap: snapshotOf({ coverage: 0n }) })],
    [
      'unreadable',
      reader({
        snapshot: async () => {
          throw new Error('rpc down');
        },
      }),
    ],
  ])('says nothing when the chain answers %s', async (miss, r) => {
    expect(await confirmShowcase(r, SHOWCASE)).toEqual({ confirmed: false, miss });
  });

  it('keeps grace and recovery: the vault still hands the NFT on', async () => {
    for (const state of ['grace', 'recovery']) {
      expect((await confirmShowcase(reader({ snap: snapshotOf({ state }) }), SHOWCASE)).confirmed).toBe(true);
    }
  });
});

describe('the footer line and the /proof/ section', () => {
  it('configured and confirmed: the footer names the circuit, the vault and the ERC-6551 rule', async () => {
    const { wrapper } = makeWrapper();
    render(<Succession showcase={SHOWCASE} place="footer" check={async () => CONFIRMED} />, { wrapper });
    const line = await screen.findByTestId('succession-line');
    // NEXT_PUBLIC_TARGET is deweb in the unit tests: the page is the circuit's own site.
    expect(line).toHaveTextContent('This site is circuit #4 on ATRO.');
    expect(line).toHaveTextContent('whoever holds the circuit NFT controls the container (ERC-6551)');
    expect(screen.getByRole('link', { name: shortAddress(SHOWCASE.vault) })).toHaveAttribute(
      'href',
      `/vault/#${SHOWCASE.vault}`,
    );
    expect(screen.getByRole('link', { name: 'Verify' })).toHaveAttribute('href', `/verify/#${SHOWCASE.vault}`);
  });

  it('configured and confirmed: /proof/ has the section with its closing line', async () => {
    const { wrapper } = makeWrapper();
    render(<Succession showcase={SHOWCASE} place="proof" check={async () => CONFIRMED} />, { wrapper });
    expect(await screen.findByRole('heading', { name: "This site's own succession" })).toBeInTheDocument();
    const section = screen.getByTestId('proof-succession');
    expect(section).toHaveTextContent('whoever holds the circuit NFT controls the container (ERC-6551)');
    expect(section).toHaveTextContent('the vault holds an approval for it, not the NFT');
    expect(section).toHaveTextContent(SHOWCASE.container);
    expect(section).toHaveTextContent('4.2.440.tape');
    expect(screen.getByTestId('proof-succession-close')).toHaveTextContent(
      'Atropyle passes on tokens, and also TapeOut circuits, the containers they own and the sites inside them.',
    );
  });

  it('configured but not confirmed: nothing, in the footer and on /proof/', async () => {
    const { wrapper } = makeWrapper();
    const check = vi.fn(async () => MISSED);
    const { container } = render(
      <>
        <Succession showcase={SHOWCASE} place="footer" check={check} />
        <Succession showcase={SHOWCASE} place="proof" check={check} />
      </>,
      { wrapper },
    );
    await waitFor(() => expect(check).toHaveBeenCalled());
    // One read per page, shared by both places.
    await new Promise((r) => setTimeout(r, 20));
    expect(check).toHaveBeenCalledTimes(1);
    expect(container).toBeEmptyDOMElement();
  });

  it('configured but the read fails: nothing', async () => {
    const { wrapper } = makeWrapper();
    const check = vi.fn(async (): Promise<ShowcaseCheck> => {
      throw new Error('offline');
    });
    const { container } = render(<Succession showcase={SHOWCASE} place="footer" check={check} />, { wrapper });
    await waitFor(() => expect(check).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 20));
    expect(container).toBeEmptyDOMElement();
  });

  it('the slot loads its chunk when idle and shows the line once the chain read confirms it', async () => {
    confirmMock.mockResolvedValueOnce(CONFIRMED);
    const { wrapper } = makeWrapper();
    render(<SuccessionSlot place="footer" showcase={SHOWCASE} />, { wrapper });
    expect(await screen.findByTestId('succession-line')).toHaveTextContent('circuit #4');
    expect(confirmMock).toHaveBeenCalledTimes(1);
  });

  it('the slot shows nothing when the chain read does not confirm it', async () => {
    confirmMock.mockResolvedValueOnce(MISSED);
    const { wrapper } = makeWrapper();
    const { container } = render(<SuccessionSlot place="proof" showcase={SHOWCASE} />, { wrapper });
    await waitFor(() => expect(confirmMock).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 20));
    expect(container).toBeEmptyDOMElement();
  });

  it('not configured: no slot, no read, and the footer has no succession line', async () => {
    confirmMock.mockClear();
    const { wrapper } = makeWrapper();
    const { container } = render(<SuccessionSlot place="footer" showcase={null} />, { wrapper });
    render(<Footer />, { wrapper });
    await new Promise((r) => setTimeout(r, 50));
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByTestId('succession-line')).toBeNull();
    expect(confirmMock).not.toHaveBeenCalled();
  });
});
