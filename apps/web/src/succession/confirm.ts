import type { AtropyleClient, VaultSnapshot } from '@atropyle/sdk';
import type { Showcase } from '@/config/showcase';
import { sameAddress } from '@/lib/address';

/** Why the page says nothing about the site's own succession: each is a chain read that did not confirm it. */
export type ShowcaseMiss =
  | 'otherChain'
  | 'notVault'
  | 'released'
  | 'drill'
  | 'noAsset'
  | 'notCovered'
  | 'notPublished'
  | 'unreadable';

export type ShowcaseCheck = { confirmed: true; snapshot: VaultSnapshot } | { confirmed: false; miss: ShowcaseMiss };

/**
 * DeWEB on X Layer: the SiteRegistry that keeps a container's files and the DomainBinding of its names. The same as
 * DEWEB_XLAYER of `@atropyle/sdk/tapeout`, which this chunk does not bundle (test/unit/succession.test.tsx holds them
 * equal).
 */
export const DEWEB = {
  registry: '0xd6EFb7adCc9c83dC4924Ad56f6a8E4e969b9ADB6',
  binding: '0x68809Fd2fb343aA57D0aeB7f33Defe477c9666f9',
} as const;

const PATH_COUNT = [
  {
    type: 'function',
    name: 'pathCount',
    stateMutability: 'view',
    inputs: [{ type: 'address' }],
    outputs: [{ type: 'uint256' }],
  },
] as const;
const IS_LIVE = [
  {
    type: 'function',
    name: 'isLive',
    stateMutability: 'view',
    inputs: [{ type: 'string' }, { type: 'address' }],
    outputs: [{ type: 'bool' }],
  },
] as const;

/** The chain reads the check needs: the SDK's in the app, stand-ins in the unit tests. */
export interface ShowcaseReader {
  chainId: number;
  /** factory.isVault: the vault's own binding proves nothing (the SDK's VaultHandle.registered). */
  registered(vault: string): Promise<boolean>;
  snapshot(vault: string): Promise<VaultSnapshot>;
  /**
   * The site is on DeWEB: the SiteRegistry keeps files for the container (pathCount > 0) and the DomainBinding has
   * the canonical name live for it (isLive). Read only by the main site, which names that copy.
   */
  published(s: Showcase): Promise<boolean>;
}

export function readerOf(atro: AtropyleClient): ShowcaseReader {
  const pc = atro.publicClient;
  return {
    chainId: atro.deployment.chainId,
    registered: (vault) => atro.vault(vault).registered(),
    snapshot: (vault) => atro.vault(vault).snapshot(),
    published: async (s) => {
      const [paths, live] = await Promise.all([
        pc.readContract({
          address: DEWEB.registry,
          abi: PATH_COUNT,
          functionName: 'pathCount',
          args: [s.container as `0x${string}`],
        }),
        pc.readContract({
          address: DEWEB.binding,
          abi: IS_LIVE,
          functionName: 'isLive',
          args: [s.name, s.container as `0x${string}`],
        }),
      ]);
      return paths > 0n && live;
    },
  };
}

/**
 * Confirms from the chain what the footer and /proof/ would say: the vault is a vault of this deployment's factory,
 * neither released nor a Drill (which expires), and lists the anchor circuit NFT as an asset it can move right now
 * (coverage 1: the holder still has the NFT and the vault holds the approval, never the NFT). The container is the
 * NFT's ERC-6551 account by construction (opener.accountOf, checked by scripts/deweb-site.ts when it wrote
 * deployments/deweb.json). `self`: the page is served from that container (the DeWEB build). Otherwise the page is
 * the main site, which names its on-chain copy, so the copy must exist too: files in the container and the name live
 * (ShowcaseReader.published). Any other answer, or a failed read, says nothing.
 */
export async function confirmShowcase(r: ShowcaseReader, s: Showcase, self: boolean): Promise<ShowcaseCheck> {
  if (r.chainId !== s.chainId) return { confirmed: false, miss: 'otherChain' };
  try {
    if (!(await r.registered(s.vault))) return { confirmed: false, miss: 'notVault' };
    const [snapshot, published] = await Promise.all([r.snapshot(s.vault), self || r.published(s)]);
    const { status, config } = snapshot;
    if (status.state === 'releasedInherit' || status.state === 'releasedRecover') {
      return { confirmed: false, miss: 'released' };
    }
    if (config.drill || status.expiresAt !== null || status.expired) return { confirmed: false, miss: 'drill' };
    const id = BigInt(s.tokenId);
    const asset = status.assets.find(
      (a) => a.asset.kind === 'erc721' && sameAddress(a.asset.token, s.cpu) && a.asset.id === id,
    );
    if (!asset) return { confirmed: false, miss: 'noAsset' };
    if (asset.coverage !== 1n) return { confirmed: false, miss: 'notCovered' };
    if (!published) return { confirmed: false, miss: 'notPublished' };
    return { confirmed: true, snapshot };
  } catch {
    return { confirmed: false, miss: 'unreadable' };
  }
}
