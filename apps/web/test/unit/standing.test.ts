import { describe, expect, it } from 'vitest';
import { standingRole, standingSentence } from '../../src/app/vault/standing';
import { translate } from '../../src/i18n/core';
import { chainDate } from '../../src/lib/when';
import { messages } from '../../src/messages/standing.messages';
import { messages as vault } from '../../src/messages/vault.messages';
import { fixtureSnapshot } from './fixtures';

const base = fixtureSnapshot().status; // active, lastAlive 990, lateAt 1050, expiresAt 605_800
const W = { alarmAt: 1_100n, windowEndsAt: 1_220n };
const NBSP = String.fromCharCode(0xa0);
/** The one breakable space of a date with its time: after the comma before "20:41 UTC". */
const BETWEEN = new RegExp(`, (?=[0-9]{2}:[0-9]{2}${NBSP}UTC$)`);

/** [case, status over the base, key suffix, the moment `date` names] */
const CASES = [
  ['active', {}, 'Active', 990n],
  ['late', { pending: 'grace' }, 'Late', 1_050n],
  ['grace', { state: 'grace', pending: 'grace', ...W }, 'Grace', 1_100n],
  ['due', { state: 'grace', pending: 'releasedInherit', ...W }, 'Due', 1_220n],
  ['recovery', { state: 'recovery', pending: 'recovery', ...W }, 'Recovery', 1_100n],
  ['recoveryDue', { state: 'recovery', pending: 'releasedRecover', ...W }, 'RecoveryDue', 1_220n],
  [
    'releasedInherit',
    { state: 'releasedInherit', pending: 'releasedInherit', releasedAt: 1_300n },
    'ReleasedInherit',
    1_300n,
  ],
  [
    'releasedRecover',
    { state: 'releasedRecover', pending: 'releasedRecover', releasedAt: 1_300n },
    'ReleasedRecover',
    1_300n,
  ],
  ['expired', { expired: true }, 'Expired', 605_800n],
] as const;

describe('standingSentence', () => {
  for (const [name, over, suffix, at] of CASES) {
    for (const role of ['owner', 'guest'] as const) {
      for (const lang of ['en', 'vi'] as const) {
        it(`${role} · ${name} · ${lang}`, () => {
          const s = standingSentence({
            role,
            status: { ...base, ...over },
            chainNow: 1_000n,
            lang,
            drill: true,
            delivered: false,
            empty: false,
          });
          if (!s) throw new Error('no sentence');
          expect(s.key).toBe(`${role}${suffix}`);
          expect(String(s.params.date).replaceAll(NBSP, ' ')).toBe(chainDate(at, lang, true));
          // At 390 px a date never breaks inside "26 tháng 11, 2026" or "20:41 UTC": only after the comma between them.
          for (const v of Object.values(s.params).map(String)) {
            const [day, time = ''] = v.split(BETWEEN);
            expect(day, v).not.toContain(' ');
            expect(time, v).not.toContain(' ');
            expect(time, v).toMatch(/UTC$/);
          }
          const text = translate(messages, lang, s.key, s.params);
          expect(text, 'every placeholder filled').not.toMatch(/\{\w+\}/);
        });
      }
    }
  }

  it('has no sentence for heirs and guardians: they read their own tab', () => {
    expect(standingRole(['owner'])).toBe('owner');
    expect(standingRole([])).toBe('guest');
    expect(standingRole(['heir'])).toBeNull();
    expect(standingRole(['guardian', 'heir'])).toBeNull();
    expect(
      standingSentence({
        role: null,
        status: base,
        chainNow: 1_000n,
        lang: 'en',
        drill: true,
        delivered: false,
        empty: false,
      }),
    ).toBeNull();
  });

  it('gives the time of day to a Drill and to a moment within two days, a date alone otherwise', () => {
    const far = { ...base, lastAlive: 1_000n - 10n * 86_400n };
    const s = standingSentence({
      role: 'guest',
      status: far,
      chainNow: 1_000n,
      lang: 'en',
      drill: false,
      delivered: false,
      empty: false,
    });
    expect(s?.params.date).not.toContain('UTC');
    const near = standingSentence({
      role: 'guest',
      status: base,
      chainNow: 1_000n,
      lang: 'en',
      drill: false,
      delivered: false,
      empty: false,
    });
    expect(near?.params.date).toContain('UTC');
  });

  it('leaves "the rules now allow" to the moment line under the thread: said once (review fix 2)', () => {
    const due = [
      ['Due', 'predictedReleasedInherit'],
      ['RecoveryDue', 'predictedReleasedRecover'],
    ] as const;
    for (const lang of ['en', 'vi'] as const) {
      for (const [suffix, moment] of due) {
        const line = translate(vault, lang, moment, {});
        const rules = line.slice(0, line.indexOf('.') + 1);
        for (const role of ['owner', 'guest'] as const) {
          const text = translate(messages, lang, `${role}${suffix}`, { date: 'D' });
          expect(text).toMatch(/^[^.]*D\.$/);
          expect(text).not.toContain(rules.slice(0, 20));
        }
      }
    }
  });

  it('once released and delivered, says the assets reached the heirs or the recovery wallet (7B-P1)', () => {
    const released = [
      ['releasedInherit', 'ReleasedInherit', /delivered to them\.$/, /tới họ\.$/],
      ['releasedRecover', 'ReleasedRecover', /delivered there\.$/, /tới ví đó\.$/],
    ] as const;
    for (const [state, suffix, en, vi] of released) {
      for (const role of ['owner', 'guest'] as const) {
        const status = { ...base, state, pending: state, releasedAt: 1_300n };
        const at = (lang: 'en' | 'vi', delivered: boolean) => {
          const s = standingSentence({ role, status, chainNow: 1_000n, lang, drill: true, delivered, empty: false });
          if (!s) throw new Error('no sentence');
          return { key: s.key, text: translate(messages, lang, s.key, s.params) };
        };
        expect(at('en', false).key).toBe(`${role}${suffix}`);
        expect(at('en', false).text).toContain('Anyone can now deliver');
        expect(at('en', true).key).toBe(`${role}${suffix}Done`);
        expect(at('en', true).text).not.toContain('Anyone can now deliver');
        expect(at('en', true).text).toMatch(en);
        expect(at('vi', true).text).toMatch(vi);
        expect(at('vi', true).text).not.toContain('ai cũng có thể chuyển');
      }
    }
  });

  it('once released with no asset covered, says there was nothing to deliver, never that assets were delivered', () => {
    for (const state of ['releasedInherit', 'releasedRecover'] as const) {
      const suffix = state === 'releasedInherit' ? 'ReleasedInherit' : 'ReleasedRecover';
      for (const role of ['owner', 'guest'] as const) {
        const status = { ...base, state, pending: state, releasedAt: 1_300n };
        for (const lang of ['en', 'vi'] as const) {
          // Every asset of an empty list has left the owner: `delivered` is true too, and `empty` wins.
          const s = standingSentence({
            role,
            status,
            chainNow: 1_000n,
            lang,
            drill: true,
            delivered: true,
            empty: true,
          });
          if (!s) throw new Error('no sentence');
          expect(s.key).toBe(`${role}${suffix}Empty`);
          const text = translate(messages, lang, s.key, s.params);
          expect(text, 'every placeholder filled').not.toMatch(/\{\w+\}/);
          if (lang === 'en') {
            expect(text).toContain('It covered no assets, so there was nothing to deliver.');
            expect(text).not.toContain('have been delivered');
            expect(text).not.toContain('Anyone can now deliver');
          } else {
            expect(text).toContain('không có gì để chuyển');
            expect(text).not.toContain('đã được chuyển tới');
            expect(text).not.toContain('ai cũng có thể chuyển');
          }
        }
      }
    }
  });

  it('an empty asset list changes nothing before the release, nor in an expired Drill', () => {
    for (const [, over, suffix] of CASES) {
      if (suffix.startsWith('Released')) continue;
      const s = standingSentence({
        role: 'owner',
        status: { ...base, ...over },
        chainNow: 1_000n,
        lang: 'en',
        drill: true,
        delivered: true,
        empty: true,
      });
      expect(s?.key).toBe(`owner${suffix}`);
    }
  });

  it('a delivered flag changes nothing before the release, nor in an expired Drill', () => {
    for (const [, over, suffix] of CASES) {
      if (suffix.startsWith('Released')) continue;
      const s = standingSentence({
        role: 'guest',
        status: { ...base, ...over },
        chainNow: 1_000n,
        lang: 'en',
        drill: true,
        delivered: true,
        empty: false,
      });
      expect(s?.key).toBe(`guest${suffix}`);
    }
  });

  it('with guardians, the alarm sentence says the heirs receive only once enough of them confirm', () => {
    for (const role of ['owner', 'guest'] as const) {
      for (const lang of ['en', 'vi'] as const) {
        const say = (guarded: boolean) => {
          const s = standingSentence({
            role,
            status: { ...base, state: 'grace', pending: 'grace', ...W },
            chainNow: 1_000n,
            lang,
            drill: true,
            delivered: false,
            empty: false,
            guarded,
          });
          if (!s) throw new Error('no sentence');
          return { key: s.key, text: translate(messages, lang, s.key, s.params) };
        };
        expect(say(false).key).toBe(`${role}Grace`);
        expect(say(true).key).toBe(`${role}GraceGuarded`);
        expect(say(true).text, 'every placeholder filled').not.toMatch(/\{\w+\}/);
        if (lang === 'en') {
          expect(say(true).text).toContain('once enough guardians confirm');
          expect(say(false).text).not.toContain('guardians');
        }
      }
      // Only the alarm says it: before it and after the window, guardians change no sentence.
      for (const [, over, suffix] of CASES) {
        if (suffix === 'Grace') continue;
        const s = standingSentence({
          role,
          status: { ...base, ...over },
          chainNow: 1_000n,
          lang: 'en',
          drill: true,
          delivered: false,
          empty: false,
          guarded: true,
        });
        expect(s?.key).toBe(`${role}${suffix}`);
      }
    }
  });

  it('opens with "Safe." while the owner keeps checking in, and never says the vault holds the assets', () => {
    for (const lang of ['en', 'vi'] as const) {
      for (const role of ['owner', 'guest'] as const) {
        const text = translate(messages, lang, `${role}Active`, { date: 'D', until: 'U' });
        expect(text.startsWith(lang === 'en' ? 'Safe.' : 'An toàn.')).toBe(true);
      }
    }
    for (const text of Object.values(messages.en)) {
      expect(text).not.toMatch(/in the vault|the vault holds/i);
    }
  });
});
