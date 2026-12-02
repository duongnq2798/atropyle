// @vitest-environment node
// The README hero (scripts/readme-hero.ts, npm run readme:hero) is committed in docs/assets. GitHub serves it as an
// image, so it must stand alone: no script, nothing loaded from elsewhere, no font, and it must hold still for
// readers who ask for less motion.
import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CIRCUIT } from '../../src/home/hero-circuit';

const repo = (p: string) => new URL(`../../../../${p}`, import.meta.url);
const README = readFileSync(repo('README.md'), 'utf8');

describe('the README hero', () => {
  for (const theme of ['light', 'dark'] as const) {
    describe(`hero-${theme}.svg`, () => {
      const file = repo(`docs/assets/hero-${theme}.svg`);
      const svg = readFileSync(file, 'utf8');

      it('is under 100 kB', () => {
        expect(statSync(file).size).toBeLessThan(100 * 1024);
      });

      it('runs no script and loads nothing', () => {
        expect(svg).not.toMatch(/<script/i);
        expect(svg).not.toMatch(/<(image|foreignObject|use)\b/i);
        expect(svg).not.toMatch(/\b(href|src)\s*=/i);
        expect(svg).not.toMatch(/url\(/i);
        expect(svg).not.toMatch(/@import/i);
        expect(svg).not.toMatch(/\bon[a-z]+\s*=/i);
        // The only URL is the SVG namespace.
        expect(svg.match(/https?:\/\/[^"'\s)]+/g)).toEqual(['http://www.w3.org/2000/svg']);
      });

      it('draws its text as paths, with no font', () => {
        expect(svg).not.toMatch(/<text\b/i);
        expect(svg).not.toMatch(/font-family|@font-face/i);
      });

      it('holds still for prefers-reduced-motion', () => {
        expect(svg).toContain('@keyframes');
        expect(svg).toMatch(/@media \(prefers-reduced-motion:reduce\)\{[^}]*animation:none/);
      });

      it('names the real circuit', () => {
        expect(CIRCUIT.nands).toBe(196);
        expect(svg).toContain(`${CIRCUIT.nands} NAND gates and ${CIRCUIT.latches} latches in ${CIRCUIT.depths} layers`);
      });
    });
  }

  it('opens the README, light and dark', () => {
    const top = README.slice(0, README.indexOf('**The chain never finds out'));
    expect(top).toContain('<source media="(prefers-color-scheme: dark)" srcset="docs/assets/hero-dark.svg">');
    expect(top).toContain('<img src="docs/assets/hero-light.svg"');
  });

  it('ships a social preview image', () => {
    expect(statSync(repo('docs/assets/social-preview.png')).size).toBeGreaterThan(10_000);
  });
});
