// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

type NextConfigFn = (phase?: string) => { pageExtensions: string[]; env: Record<string, string> };

/** next.config.mjs is plain ESM typed by JSDoc (Quyết định 2); a dynamic import keeps tsc out of it. */
const CONFIG = '../../next.config.mjs';
const load = async (): Promise<NextConfigFn> =>
  ((await import(/* @vite-ignore */ CONFIG)) as { default: NextConfigFn }).default;

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('next.config.mjs', () => {
  it('has no dev-only pages, not even under next dev (spec §18, C7)', async () => {
    vi.stubEnv('NEXT_PUBLIC_TARGET', 'deweb');
    vi.stubEnv('ATROPYLE_E2E', '');
    const config = await load();
    expect(config('phase-development-server').pageExtensions).toEqual(['tsx', 'ts']);
    expect(config('phase-production-build').pageExtensions).toEqual(['tsx', 'ts']);
  });

  it('adds the e2e pages only when ATROPYLE_E2E=1 (Quyết định 19)', async () => {
    vi.stubEnv('NEXT_PUBLIC_TARGET', 'deweb');
    vi.stubEnv('ATROPYLE_E2E', '1');
    const config = await load();
    expect(config().pageExtensions).toEqual(['e2e.tsx', 'tsx', 'ts']);
  });

  // WOW Pick 5: the showcase of deployments/deweb.json, checked at build time (the page's chunk only parses it).
  describe('the showcase', () => {
    const SITE = {
      chainId: 196,
      cpu: '0x523db7bacD35a6EFc384367D66AEC1CBA07a4A05',
      cpuIndex: 440,
      tokenId: '4',
      container: '0x1460022b6cAC7BEd428eD6E460c2c4cAF8dea383',
      name: '4.2.440.tape',
      gatewayUrl: 'https://4-2-440.tapekit.org/',
      showcaseVault: '0x1E2138d3b1Aa617669AF47139824A8ed2e6EdF56',
    };
    const showcaseWith = async (site: unknown): Promise<string> => {
      const dir = mkdtempSync(join(tmpdir(), 'atropyle-showcase-'));
      const file = join(dir, 'deweb.json');
      if (site !== undefined) writeFileSync(file, JSON.stringify(site));
      vi.stubEnv('NEXT_PUBLIC_TARGET', 'deweb');
      vi.stubEnv('ATROPYLE_DEWEB_JSON', file);
      try {
        return (await load())().env.NEXT_PUBLIC_SHOWCASE;
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    };

    it('passes the circuit, its container, its name and the vault of a complete file', async () => {
      expect(JSON.parse(await showcaseWith(SITE))).toEqual({
        chainId: 196,
        cpu: SITE.cpu,
        tokenId: '4',
        container: SITE.container,
        name: '4.2.440.tape',
        vault: SITE.showcaseVault,
      });
    });

    it('is empty without a file or without a showcase vault', async () => {
      expect(await showcaseWith(undefined)).toBe('');
      expect(await showcaseWith({ ...SITE, showcaseVault: null })).toBe('');
    });

    it('keeps the real deployments/deweb.json out of an e2e build, but not a fixture', async () => {
      vi.stubEnv('NEXT_PUBLIC_TARGET', 'deweb');
      vi.stubEnv('ATROPYLE_E2E', '1');
      vi.stubEnv('ATROPYLE_DEWEB_JSON', '');
      expect((await load())().env.NEXT_PUBLIC_SHOWCASE).toBe('');
      expect(JSON.parse(await showcaseWith(SITE)).vault).toBe(SITE.showcaseVault);
    });

    it('stops the build on a malformed showcase', async () => {
      for (const bad of [
        { showcaseVault: '0x12' },
        { tokenId: 4 },
        { tokenId: '04' },
        { name: 'atropyle.tape' },
        { chainId: '196' },
        { container: null },
      ]) {
        await expect(showcaseWith({ ...SITE, ...bad }), JSON.stringify(bad)).rejects.toThrow('malformed');
      }
    });
  });
});
