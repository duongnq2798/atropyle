import { describe, expect, it } from 'vitest';
import { defineMessages, detectLang, format, type Messages, placeholders, translate } from '../../src/i18n/core';

/**
 * Vite's `import.meta.glob`, which vitest compiles away. Typed here rather than through `vite/client`, a type library
 * that would type `import.meta.env` and `import.meta.glob` in all of src, where Next supports neither.
 */
type EagerGlob = <T>(pattern: string, options: { eager: true }) => Record<string, T>;

describe('i18n', () => {
  it('fills placeholders and keeps unknown ones', () => {
    expect(format('Vault {vault} has {n} heirs', { vault: '0xA', n: 2 })).toBe('Vault 0xA has 2 heirs');
    expect(format('Missing {x}', {})).toBe('Missing {x}');
    expect(format('Big {v}', { v: 10n ** 20n })).toBe('Big 100000000000000000000');
  });

  it('translates with the chosen language', () => {
    const m = defineMessages({ hi: 'Hello {name}' }, { hi: 'Xin chào {name}' }, { hi: '你好，{name}' });
    expect(translate(m, 'en', 'hi', { name: 'An' })).toBe('Hello An');
    expect(translate(m, 'vi', 'hi', { name: 'An' })).toBe('Xin chào An');
    expect(translate(m, 'zh', 'hi', { name: 'An' })).toBe('你好，An');
  });

  it('lists placeholders once, sorted', () => {
    expect(placeholders('{b} {a} {b}')).toEqual(['a', 'b']);
  });

  it('detects the language among those the site offers: English and Chinese, never Vietnamese any more', () => {
    expect(detectLang('vi', ['en-US'])).toBe('en');
    expect(detectLang('vi', ['zh-CN'])).toBe('zh');
    expect(detectLang('en', ['vi-VN'])).toBe('en');
    expect(detectLang(null, ['vi-VN', 'en'])).toBe('en');
    expect(detectLang(null, ['en-US', 'vi'])).toBe('en');
    expect(detectLang('fr', [])).toBe('en');
    expect(detectLang('zh', ['vi-VN'])).toBe('zh');
    expect(detectLang(null, ['zh-CN', 'en'])).toBe('zh');
    expect(detectLang(null, ['zh-TW'])).toBe('zh');
    expect(detectLang(null, ['en-US', 'zh-CN'])).toBe('en');
  });

  it('every messages file has the same keys and placeholders in en, vi and zh', () => {
    const mods = (import.meta as ImportMeta & { glob: EagerGlob }).glob<{ messages: Messages<string> }>(
      '../../src/**/*.messages.ts',
      { eager: true },
    );
    const files = Object.keys(mods);
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const { en, vi, zh } = mods[file].messages;
      expect(Object.keys(vi).sort(), file).toEqual(Object.keys(en).sort());
      expect(Object.keys(zh).sort(), file).toEqual(Object.keys(en).sort());
      for (const key of Object.keys(en)) {
        expect(en[key].trim().length, `${file} en.${key}`).toBeGreaterThan(0);
        expect(vi[key].trim().length, `${file} vi.${key}`).toBeGreaterThan(0);
        expect(zh[key].trim().length, `${file} zh.${key}`).toBeGreaterThan(0);
        expect(placeholders(vi[key]), `${file} ${key}`).toEqual(placeholders(en[key]));
        expect(placeholders(zh[key]), `${file} zh ${key}`).toEqual(placeholders(en[key]));
      }
    }
  });

  it('no message carries an escape that lost its backslash', () => {
    // `X00a0Layer` once reached the /verify/ page: a no-break space escape that lost its backslash and its u. A real
    // no-break space never contains the text "00a0", so any such text in a resolved value is a broken escape.
    const mods = (import.meta as ImportMeta & { glob: EagerGlob }).glob<{ messages: Messages<string> }>(
      '../../src/**/*.messages.ts',
      { eager: true },
    );
    const broken: string[] = [];
    for (const [file, mod] of Object.entries(mods)) {
      for (const lang of ['en', 'vi', 'zh'] as const) {
        for (const [key, value] of Object.entries(mod.messages[lang])) {
          if (/00a0/i.test(value)) broken.push(`${file} ${lang}.${key}: ${value}`);
        }
      }
    }
    expect(broken).toEqual([]);
  });
});
