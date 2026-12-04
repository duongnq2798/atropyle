export type Lang = 'en' | 'zh' | 'vi';

/** Every language of the message files. English first: the static HTML reads English until LangProvider sets <html lang> (Quyết định 15). */
export const LANGS: readonly Lang[] = ['en', 'zh', 'vi'];

/**
 * The languages the site offers: English and Simplified Chinese. Vietnamese was offered until 5 Dec 2026, when the
 * maintainer took it off the site. Its strings stay in the message files, and the code still renders them for a
 * caller that asks, but no switch, no browser language and no stored choice leads to it, and no page prints it.
 */
export const SITE_LANGS: readonly Lang[] = ['en', 'zh'];

/** A language the site offers (SITE_LANGS). */
export function isSiteLang(s: string | null | undefined): s is Lang {
  return s === 'en' || s === 'zh';
}

export interface Messages<K extends string> {
  readonly en: Readonly<Record<K, string>>;
  readonly vi: Readonly<Record<K, string>>;
  readonly zh: Readonly<Record<K, string>>;
}

export type Params = Record<string, string | number | bigint>;

/**
 * `vi` and `zh` (Simplified Chinese) must have exactly the keys of `en` (checked by the compiler and by
 * test/unit/i18n.test.ts). The order of the arguments is the order the languages came to the site.
 */
export function defineMessages<K extends string>(
  en: Record<K, string>,
  vi: Record<NoInfer<K>, string>,
  zh: Record<NoInfer<K>, string>,
): Messages<K> {
  return { en, vi, zh };
}

export function format(template: string, params: Params = {}): string {
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => (name in params ? String(params[name]) : whole));
}

export function translate<K extends string>(m: Messages<K>, lang: Lang, key: K, params?: Params): string {
  return format(m[lang][key] ?? m.en[key], params);
}

export function placeholders(s: string): string[] {
  return [...new Set([...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]))].sort();
}

export function isLang(s: string | null | undefined): s is Lang {
  return s === 'en' || s === 'zh' || s === 'vi';
}

export function detectLang(stored: string | null, languages: readonly string[]): Lang {
  if (isSiteLang(stored)) return stored;
  const first = (languages[0] ?? '').toLowerCase();
  if (first.startsWith('zh')) return 'zh';
  return 'en';
}

/**
 * A Chinese heading with its word breaks marked: `|` between two words becomes U+200B, a break that shows nothing.
 * Chinese writes no space between words, and :root:lang(zh) h1 and h2 break only at punctuation and at these marks
 * (globals.css), so a phone never splits a word such as 加密 across two lines.
 */
export function phrases(s: string): string {
  return s.replaceAll('|', '​');
}

/**
 * The `lang` attribute of a language: Simplified Chinese is `zh-CN`, so a browser picks a Simplified Chinese face
 * (PingFang SC, Microsoft YaHei, Noto Sans CJK SC) rather than a Japanese one for the shared ideographs. `:lang(zh)`
 * in CSS still matches it.
 */
export function langTag(lang: Lang): string {
  return lang === 'zh' ? 'zh-CN' : lang;
}

/**
 * The Intl locale of a language. English is `en-US` by default; a caller that writes dates the British way
 * ("4 Dec 2026") passes `en-GB`.
 */
export function intlLocale(lang: Lang, english: 'en' | 'en-US' | 'en-GB' = 'en-US'): string {
  if (lang === 'vi') return 'vi-VN';
  if (lang === 'zh') return 'zh-CN';
  return english;
}
