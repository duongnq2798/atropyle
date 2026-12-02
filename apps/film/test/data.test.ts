import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { themeTokens } from '../../web/scripts/lib/tokens';
import {
  blockAt,
  CHAIN_FRAMES,
  clockAt,
  HEIR_TX_COUNT,
  KNOTS,
  PAYMENT,
  RUN,
  SPAN,
  typedHash,
} from '../src/chain/chain-timeline';
import TOKENS from '../src/data/tokens.json';

describe('the film takes the site colours', () => {
  it('src/data/tokens.json is the light theme of globals.css (npm run tokens -w apps/film)', () => {
    expect(TOKENS).toEqual(themeTokens('light'));
  });
});

describe('the chain sequence reads only witness.json', () => {
  it('has the three blocks of Drill A', () => {
    expect(
      KNOTS.map((k) => [k.kind, k.block, new Date(k.at * 1000).toISOString().slice(11, 19), k.senderRole]),
    ).toEqual([
      ['created', 77_144_636, '00:54:32', 'owner'],
      ['alarm', 77_144_787, '00:57:03', 'keeper'],
      ['released', 77_144_967, '01:00:03', 'keeper'],
    ]);
    expect(SPAN).toBe(331);
    expect(KNOTS[2].tx).toBe('0x1670204020064e6141dd6fb69bc29ba649c77b4d8f05b1d59b45095160995357');
  });

  it('pays 1.1 USD₮0 to an heir that had never sent a transaction', () => {
    expect(PAYMENT.amount).toBe(1.1);
    expect(PAYMENT.symbol).toBe('USD₮0');
    expect(PAYMENT.to).toBe('0xe6eE8d62d1f682B3D556726991Be26A699EbC5ba');
    expect(HEIR_TX_COUNT).toBe(0);
  });

  it('runs the block and the clock from creation to payment, and types the whole hash', () => {
    expect(blockAt(0)).toBe(77_144_636);
    expect(clockAt(0)).toBe('00:54:32');
    expect(blockAt(RUN[1])).toBe(77_144_967);
    expect(clockAt(RUN[1])).toBe('01:00:03');
    let last = 0;
    for (let f = 0; f < CHAIN_FRAMES; f++) {
      expect(blockAt(f)).toBeGreaterThanOrEqual(last);
      last = blockAt(f);
    }
    expect(typedHash(CHAIN_FRAMES - 1)).toBe(KNOTS[2].tx);
  });
});

describe('the film never enters the web bundle', () => {
  const webSrc = fileURLToPath(new URL('../../web/src/', import.meta.url));
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx|css|mjs|js)$/.test(f) ? [p] : [];
    });

  it('no web source imports remotion or apps/film', () => {
    const bad = files(webSrc).filter((f) =>
      /from ['"](remotion|@remotion\/|[./]*film\/)/.test(readFileSync(f, 'utf8')),
    );
    expect(bad).toEqual([]);
  });

  it('the web app does not depend on remotion', () => {
    const pkg = JSON.parse(readFileSync(new URL('../../web/package.json', import.meta.url), 'utf8'));
    const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
    expect(deps.filter((d) => d === 'remotion' || d.startsWith('@remotion/') || d === '@atropyle/film')).toEqual([]);
  });
});
