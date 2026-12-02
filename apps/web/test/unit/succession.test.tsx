import type { VaultSnapshot } from '@atropyle/sdk';
import { DEWEB_XLAYER } from '@atropyle/sdk/tapeout';
import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HAS_SHOWCASE, type Showcase } from '@/config/showcase';
import { Footer } from '@/shell/footer';
import { DEWEB, type ShowcaseCheck, type ShowcaseReader } from '@/succession/confirm';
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
    published: async () => true,
    ...o,
  };
}

const CONFIRMED: ShowcaseCheck = { confirmed: true, snapshot: snapshotOf({}) };
const MISSED: ShowcaseCheck = { confirmed: false, miss: 'notCovered' };

describe('the build config of the showcase', () => {
  it('is off in this test build, which has no showcase vault (not configured)', () => {
    expect(HAS_SHOWCASE).toBe(false);
  });
});

describe('confirmShowcase', () => {
  it('confirms a registered live vault that can move the circuit NFT', async () => {
    for (const self of [true, false]) expect((await confirmShowcase(reader(), SHOWCASE, self)).confirmed).toBe(true);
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
    for (const self of [true, false])
      expect(await confirmShowcase(r, SHOWCASE, self)).toEqual({ confirmed: false, miss });
  });

  it('keeps grace and recovery: the vault still hands the NFT on', async () => {
    for (const state of ['grace', 'recovery']) {
      expect((await confirmShowcase(reader({ snap: snapshotOf({ state }) }), SHOWCASE, false)).confirmed).toBe(true);
    }
  });

  it('the main site names its on-chain copy only once the copy is published and its name is live', async () => {
    const published = vi.fn(async () => false);
    expect(await confirmShowcase(reader({ published }), SHOWCASE, false)).toEqual({
      confirmed: false,
      miss: 'notPublished',
    });
    expect(published).toHaveBeenCalledWith(SHOWCASE);
    const failing = reader({
      published: async () => {
        throw new Error('rpc down');
      },
    });
    expect(await confirmShowcase(failing, SHOWCASE, false)).toEqual({ confirmed: false, miss: 'unreadable' });
  });

  it('the DeWEB copy is served from the container itself, so it does not read the copy', async () => {
    const published = vi.fn(async () => false);
    expect((await confirmShowcase(reader({ published }), SHOWCASE, true)).confirmed).toBe(true);
    expect(published).not.toHaveBeenCalled();
  });

  it('reads the copy from the same DeWEB contracts as the SDK', () => {
    expect(DEWEB.registry).toBe(DEWEB_XLAYER.registry);
    expect(DEWEB.binding).toBe(DEWEB_XLAYER.binding);
  });
});

describe('the footer line and the /proof/ section', () => {
  // The slot waits until its place nears the viewport; this observer says at once that it does.
  class OnScreen {
    constructor(private readonly report: IntersectionObserverCallback) {}
    observe(target: Element): void {
      this.report([{ isIntersecting: true, target } as IntersectionObserverEntry], this as never);
    }
    unobserve(): void {}
    disconnect(): void {}
    takeRecords(): IntersectionObserverEntry[] {
      return [];
    }
  }
  afterEach(() => vi.unstubAllGlobals());

  it('configured and confirmed: the footer names the circuit, the vault and the ERC-6551 rule', async () => {
    const { wrapper } = makeWrapper();
    render(<Succession showcase={SHOWCASE} place="footer" check={async () => CONFIRMED} />, { wrapper });
    const line = await screen.findByTestId('succession-line');
    // NEXT_PUBLIC_TARGET is deweb in the unit tests: the page is the circuit's own site.
    expect(line).toHaveTextContent('This site is circuit #4 on ATRO.');
    expect(line).toHaveTextContent('whoever holds the circuit NFT controls the container (ERC-⁠6551)');
    expect(line).toHaveTextContent(`Atropyle vault ${shortAddress(SHOWCASE.vault)} will hand this circuit's NFT`);
    // One link: Verify opens the vault's page.
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Verify' })).toHaveAttribute('href', `/vault/#${SHOWCASE.vault}`);
    // Out of the flow, in the room below the footer's last row (CLS 0 on short pages).
    expect(line.parentElement).toHaveClass('absolute');
  });

  it('configured and confirmed: /proof/ has the section with its closing line', async () => {
    const { wrapper } = makeWrapper();
    render(<Succession showcase={SHOWCASE} place="proof" check={async () => CONFIRMED} />, { wrapper });
    expect(await screen.findByRole('heading', { name: "This site's own succession" })).toBeInTheDocument();
    const section = screen.getByTestId('proof-succession');
    expect(section).toHaveTextContent('whoever holds the circuit NFT controls the container (ERC-⁠6551)');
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

  it('the slot loads its chunk near the viewport when idle and shows the line once the chain read confirms it', async () => {
    vi.stubGlobal('IntersectionObserver', OnScreen);
    confirmMock.mockResolvedValueOnce(CONFIRMED);
    const { wrapper } = makeWrapper();
    render(<SuccessionSlot place="footer" showcase={SHOWCASE} />, { wrapper });
    // The first import of the view's chunk compiles it: about 4 s alone, more under the load of the whole suite.
    expect(await screen.findByTestId('succession-line', {}, { timeout: 20_000 })).toHaveTextContent('circuit #4');
    expect(confirmMock).toHaveBeenCalledTimes(1);
  }, 30_000);

  it('the slot shows nothing when the chain read does not confirm it', async () => {
    vi.stubGlobal('IntersectionObserver', OnScreen);
    confirmMock.mockClear();
    confirmMock.mockResolvedValueOnce(MISSED);
    const { wrapper } = makeWrapper();
    const { container } = render(<SuccessionSlot place="proof" showcase={SHOWCASE} />, { wrapper });
    await waitFor(() => expect(confirmMock).toHaveBeenCalled(), { timeout: 20_000 });
    await new Promise((r) => setTimeout(r, 20));
    expect(container).toBeEmptyDOMElement();
  });

  it('not configured: no slot, no read, and the footer has no succession line', async () => {
    confirmMock.mockClear();
    const { wrapper } = makeWrapper();
    const { container } = render(<SuccessionSlot place="footer" showcase={null} />, { wrapper });
    const footer = render(<Footer />, { wrapper });
    await new Promise((r) => setTimeout(r, 50));
    // The footer's last row is the positioned parent of the line in a build that has a showcase vault; this build has
    // none, so the footer keeps its usual padding and no room for the line (shell/footer.tsx).
    expect(footer.container.querySelector('footer > div > div:last-child')).toHaveClass('relative');
    expect(footer.container.querySelector('footer > div')).toHaveClass('pb-12');
    expect(footer.container.querySelector('footer > div')).not.toHaveClass('pb-44');
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByTestId('succession-line')).toBeNull();
    expect(confirmMock).not.toHaveBeenCalled();
  });
});
