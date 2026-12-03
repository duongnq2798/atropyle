// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { HERO_CASES } from '../../src/home/hero-cases';
import { RELEASE } from '../../src/home/hero-circuit';
import { messages as ask } from '../../src/messages/ask.messages';
import { messages as home } from '../../src/messages/home.messages';
import { messages as story } from '../../src/messages/story.messages';

const LANGS = ['en', 'vi'] as const;

/** Text as a reader hears it: a no-break space (glue() in home.messages.ts) is a space. */
const spoken = (s: string): string => s.replace(/\s+/g, ' ');

describe('the words of the home page', () => {
  it('keep "X Layer" on one line: every message glues the name with a no-break space', () => {
    for (const [file, m] of [
      ['home', home],
      ['ask', ask],
      ['story', story],
    ] as const) {
      for (const lang of LANGS) {
        for (const [key, text] of Object.entries(m[lang])) {
          // \s matches U+00A0 too, so a name glued or not is found; only the glued one passes.
          for (const [name] of text.matchAll(/X\s+Layer/gu)) expect(name, `${file}.${lang}.${key}`).toBe('X Layer');
        }
      }
    }
  });

  it('say the custody fact once: in the three numbers, not again in the lead (spec §18.4.3 Task 4)', () => {
    for (const lang of LANGS) {
      // "Your tokens stay in your wallet", the first sentence of the "0 keys" number.
      const custody = spoken(story[lang].numKeysSay).toLowerCase().split(/[.,]/)[0];
      expect(custody.length, lang).toBeGreaterThan(10);
      expect(spoken(home[lang].heroLead).toLowerCase(), lang).not.toContain(custody);
    }
  });

  it('never says the vault holds the tokens: they stay in the wallet until release', () => {
    const HOLDS = {
      en: /vault (?:holds|contains|keeps) (?:your|the) (?:tokens|nft|money)/i,
      vi: /vault (?:giữ|chứa) (?:token|tiền)/i,
    };
    for (const m of [home, story] as const) {
      for (const lang of LANGS) {
        for (const [key, text] of Object.entries(m[lang]))
          expect(spoken(text), `${lang}.${key}`).not.toMatch(HOLDS[lang]);
      }
    }
  });

  it('answer each question as the circuit does: the gate opens only where RELEASE says so', () => {
    const KEY = { alive: 'answerAlive', silent: 'answerSilent', liar: 'answerLiar' } as const;
    for (const c of HERO_CASES) {
      expect(home.en[KEY[c]].includes('gate opens'), c).toBe(RELEASE[c]);
      expect(home.en[KEY[c]].includes('gate stays closed'), c).toBe(!RELEASE[c]);
      expect(spoken(home.vi[KEY[c]]).includes('Cổng mở'), c).toBe(RELEASE[c]);
      expect(spoken(home.vi[KEY[c]]).includes('Cổng vẫn đóng'), c).toBe(!RELEASE[c]);
    }
    expect(ask.en.agreeOpen).toContain('the gate opens');
    expect(ask.en.agreeClosed).toContain('the gate stays closed');
    expect(spoken(ask.vi.agreeOpen)).toContain('cổng mở');
    expect(spoken(ask.vi.agreeClosed)).toContain('cổng vẫn đóng');
  });

  it('open one hero sentence with "Nothing": the lead answers the question; the answers and the hint never echo it', () => {
    // The lead, the answer of the checked chip and the hint are read together (7C-T5′ fix round 1).
    const OPENER = { en: /(?:^|[.!?]\s+)Nothing\b/g, vi: /(?:^|[.!?]\s+)Không\b/g } as const;
    for (const lang of LANGS) {
      const m = home[lang];
      const read = [m.heroLead, m.answerAlive, m.answerSilent, m.answerLiar, m.askHint].map(spoken);
      expect(
        read.flatMap((s) => s.match(OPENER[lang]) ?? []),
        lang,
      ).toHaveLength(1);
      expect(spoken(m.heroLead).match(OPENER[lang]), lang).toHaveLength(1);
    }
  });
});
