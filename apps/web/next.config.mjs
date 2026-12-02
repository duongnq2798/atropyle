import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const TARGETS = ['vercel', 'deweb'];
const ROOT = fileURLToPath(new URL('../..', import.meta.url));

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

/**
 * The site's own succession (WOW Pick 5): the anchor circuit and its showcase vault from deployments/deweb.json
 * (scripts/deweb-site.ts), as one JSON string, or '' when there is no showcase vault yet. ATROPYLE_DEWEB_JSON points a
 * test build at a fixture; scripts/lib/site-build.ts removes it from every site build. Checked here, at build time, so
 * the page's chunk only parses it, and a malformed file stops the build. The page still names the vault only after a
 * chain read confirms it (src/succession), so a stale file shows nothing rather than something false.
 */
function showcaseOf() {
  const fixture = process.env.ATROPYLE_DEWEB_JSON?.trim();
  // An e2e build (ATROPYLE_E2E=1) runs on a devnet under a CSP that allows no mainnet RPC: it never reads the real
  // deployments/deweb.json, only a fixture that a test names.
  if (!fixture && process.env.ATROPYLE_E2E === '1') return '';
  const file = fixture || resolve(ROOT, 'deployments', 'deweb.json');
  if (!existsSync(file)) return '';
  const d = JSON.parse(readFileSync(file, 'utf8'));
  if (!d || typeof d !== 'object' || !d.showcaseVault) return '';
  const { chainId, cpu, tokenId, container, name, showcaseVault: vault } = d;
  const ok =
    Number.isSafeInteger(chainId) &&
    [cpu, container, vault].every((a) => typeof a === 'string' && ADDRESS.test(a)) &&
    typeof tokenId === 'string' &&
    /^[1-9]\d*$/.test(tokenId) &&
    typeof name === 'string' &&
    /^[1-9]\d*\.\d+\.\d+\.tape$/.test(name);
  if (!ok) throw new Error(`${file}: the showcase is malformed; write it with npm run deweb:site`);
  return JSON.stringify({ chainId, cpu, tokenId, container, name, vault });
}

/**
 * A function, so that the target is checked at load and e2e-only pages (`page.e2e.tsx`) exist only when
 * ATROPYLE_E2E=1. There are no dev-only pages: the design review uses screenshots of the real pages.
 * @returns {import('next').NextConfig}
 */
export default function config() {
  const target = process.env.NEXT_PUBLIC_TARGET || 'deweb';
  if (!TARGETS.includes(target)) throw new Error(`NEXT_PUBLIC_TARGET must be vercel or deweb, got "${target}"`);
  // Next inlines every NEXT_PUBLIC_* variable, so set the target even for a bare `next build`: src/config/env.ts
  // compares it with 'vercel', and the minifier drops the vercel-only branch from the deweb bundle.
  process.env.NEXT_PUBLIC_TARGET = target;
  // The deweb build must never carry the backend URL (spec §2). Blank, not deleted, like scripts/lib/build-env.ts,
  // which blanks it before Next starts and so also keeps .env files out (Quyết định 30).
  if (target !== 'vercel') process.env.NEXT_PUBLIC_API_URL = '';
  const showcase = showcaseOf();
  const pageExtensions = ['tsx', 'ts'];
  if (process.env.ATROPYLE_E2E === '1') pageExtensions.unshift('e2e.tsx');
  return {
    output: 'export',
    trailingSlash: true,
    images: { unoptimized: true },
    reactStrictMode: true,
    poweredByHeader: false,
    productionBrowserSourceMaps: false,
    // `npm run typecheck` runs tsc on the whole app; the build does not type-check a second time.
    typescript: { ignoreBuildErrors: true },
    pageExtensions,
    // node_modules live at the monorepo root.
    // Without a showcase vault the slot is a stub (src/succession/slot-off.tsx), so the footer and /proof/ carry no
    // byte of it: Turbopack still emits the chunk of an import() that only dead code reaches.
    turbopack: {
      root: fileURLToPath(new URL('../..', import.meta.url)),
      ...(showcase ? {} : { resolveAlias: { '@/succession/slot': './src/succession/slot-off.tsx' } }),
    },
    env: { NEXT_PUBLIC_APP_VERSION: pkg.version, NEXT_PUBLIC_SHOWCASE: showcase },
    // Turbopack copies a shared module into every async chunk that uses it while the chunk it would make is under
    // minChunkSize (50 kB by default). With the vault page, the wizard, the showcase pages and their lazy panels,
    // those copies alone took the site's JavaScript past 900 kB (R23: 1003 kB, of which about 330 kB were copies).
    // At 20 kB a shared piece gets its chunk sooner: 877 kB in all, and each page's first load grows by 2 to 4 kB of
    // extra files, inside its budget (the merge of Plans 7B and 7C).
    experimental: { turbopackChunking: { minChunkSize: 20_000 } },
  };
}
