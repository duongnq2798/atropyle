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
  /** The Atropyle vault that hands the NFT to an heir. */
  vault: string;
}

/**
 * The build's showcase, or null when there is none or it is malformed. next.config.mjs writes it from a
 * deployments/deweb.json that scripts/deweb-site.ts validated, so this only refuses what the page could not show.
 */
export function parseShowcase(raw: string | undefined): Showcase | null {
  try {
    const s = JSON.parse(raw ?? '') as Showcase;
    const ok =
      Number.isSafeInteger(s.chainId) &&
      [s.cpu, s.container, s.vault].every((a) => /^0x[0-9a-fA-F]{40}$/.test(a)) &&
      /^[1-9]\d*$/.test(`${s.tokenId}`) &&
      typeof s.tokenId === 'string' &&
      /^[\d.]+\.tape$/.test(s.name);
    return ok ? s : null;
  } catch {
    return null;
  }
}

/**
 * A literal comparison the minifier folds: with no showcase vault, the footer's slot and its lazy chunk leave every
 * bundle (the first load of / must not grow, R23).
 */
export const HAS_SHOWCASE: boolean = process.env.NEXT_PUBLIC_SHOWCASE !== '' && !!process.env.NEXT_PUBLIC_SHOWCASE;

export const SHOWCASE: Showcase | null = HAS_SHOWCASE ? parseShowcase(process.env.NEXT_PUBLIC_SHOWCASE) : null;
