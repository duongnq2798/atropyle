import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const BUILD_OUT = fileURLToPath(new URL('./.out', import.meta.url));
/** In the environment of both builds; must reach only the vercel build (test/build/api-url.test.ts). */
export const API_SENTINEL = 'https://api.atropyle.invalid/functions/v1';
/** In apps/web/.env.production.local during both builds; must reach neither. */
export const DOTENV_SENTINEL = 'https://dotenv.atropyle.invalid/functions/v1';
/** The RPC host of a devnet deployment in the same file; must reach neither build, whose CSP never allows it. */
export const DOTENV_RPC_HOST = 'dotenv-rpc.atropyle.invalid';
export const DOTENV_DEPLOYMENT = JSON.stringify({ chainId: 31337, rpcUrls: [`http://${DOTENV_RPC_HOST}`] });
export const outOf = (target: 'vercel' | 'deweb'): string => join(BUILD_OUT, target);
/**
 * WOW Pick 5. The vercel build has a showcase vault (this fixture, the rehearsal's values), as the production builds
 * will once the maintainer commits deployments/deweb.json: CI measures its size and checks its chunks. The deweb build
 * has none (a path that does not exist), so the stub of the slot (src/succession/slot-off.tsx) is checked too.
 */
export const SHOWCASE_FIXTURE = fileURLToPath(new URL('./fixtures/deweb.json', import.meta.url));
export const NO_SHOWCASE = join(BUILD_OUT, 'no-deweb.json');
export const showcaseOf = (target: 'vercel' | 'deweb'): string =>
  target === 'vercel' ? SHOWCASE_FIXTURE : NO_SHOWCASE;
