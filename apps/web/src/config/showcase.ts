/**
 * The site's own succession (WOW Pick 5): the anchor circuit of the DeWEB copy, taped out on the ATRO processor, and
 * the live Atropyle vault that covers its NFT. next.config.mjs reads it from deployments/deweb.json at build time;
 * '' until the maintainer has created the vault. Configured is not confirmed: the footer and /proof/ name the vault
 * only after a chain read (src/succession/confirm.ts).
 */
export interface Showcase {
  chainId: number;
  /** The ATRO processor, whose ERC-721 the circuit NFTs are. */
  cpu: string;
  /** The anchor circuit's id, a decimal string. */
  tokenId: string;
  /** Its ERC-6551 container, which holds the site's files. */
  container: string;
  /** The canonical DeWEB name, `<id>.2.<cpu index>.tape`. */
  name: string;
  /** The Atropyle vault that will hand the NFT to an heir. */
  vault: string;
}

/**
 * A literal comparison the minifier folds: with no showcase vault, the footer's slot and its lazy chunk leave every
 * bundle (the first load of / must not grow, R23).
 */
export const HAS_SHOWCASE: boolean = process.env.NEXT_PUBLIC_SHOWCASE !== '' && !!process.env.NEXT_PUBLIC_SHOWCASE;

/** The build's showcase, which next.config.mjs checked when it wrote it. */
export const SHOWCASE: Showcase | null = HAS_SHOWCASE ? JSON.parse(process.env.NEXT_PUBLIC_SHOWCASE ?? '') : null;
