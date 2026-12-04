import type { ReactNode } from 'react';
import { type Lang, langTag, type Messages, type Params, SITE_LANGS, translate } from './core';

/**
 * Text of a server component in every language, each in a span with its own `lang`; src/home/home.css shows the one
 * that <html lang> names and keeps the others at display: none, so neither a screen reader nor find-in-page meets it. No
 * hook and no script: the words are in the HTML only (test/build/home.test.ts), which is how the home page's bands
 * stay out of a first load with no JavaScript to spare (7C-T7a).
 */
export function ByLang({ text }: { text: (lang: Lang) => string }): ReactNode {
  // The same words in every language (a name, "Agent") need no span: they read the same under any <html lang>.
  const en = text('en');
  if (SITE_LANGS.every((lang) => text(lang) === en)) return en;
  return SITE_LANGS.map((lang) => (
    <span key={lang} lang={langTag(lang)} className={`say-${lang}`}>
      {text(lang)}
    </span>
  ));
}

/** A message of `m` in every language; `params` gives each language its own values (numbers, durations). */
export function Say<K extends string>({
  m,
  k,
  params,
}: {
  m: Messages<K>;
  k: K;
  params?: (lang: Lang) => Params;
}): ReactNode {
  return <ByLang text={(lang) => translate(m, lang, k, params?.(lang))} />;
}
