'use client';

import { type ReactNode, useId, useState } from 'react';
import { useLang, useT } from '@/i18n/provider';
import { formatCount } from '@/lib/count';
import { messages as home } from '@/messages/home.messages';
import { createHref, ROUTES } from '@/routes';
import { NavLink } from '@/shell/nav-link';
import { buttonClass } from '@/ui/button';
import { AskCircuit } from './ask-circuit';
import { drillFee } from './fee';
import { type HeroCase, LETTER } from './hero-cases';
import { CIRCUIT } from './hero-circuit';
import { DOOR } from './look';
import { TitleWeave } from './title-weave';

/**
 * Scene 1 of the home page (spec §5.1, §18.4.3 Task 4): the question and its answer, the two ways in, and the real
 * circuit, asked. The custody and mainnet facts are in the three numbers right under this section (bands.tsx
 * NumbersBand, server text).
 *
 * From 64rem two columns: the words on the left (the question, its answer, the Drill offer and its cost), and on the
 * right the circuit panel, a framed instrument that shows the weave of the real circuit at full contrast over the three
 * questions it answers. A chip lights the wires that carry 1 for its question, layer after layer, up to the release
 * pin (home.css). Under the words, the quiet ways in: the record and the door for heirs. On a phone one column, in
 * that order: the words, the panel (its strip right over the chips, so a chip and the wires it lights share the
 * screen), then the quiet ways in.
 *
 * `art` is the weave, rendered on the server by app/page.tsx, so its numbers are in the HTML and in no script. It
 * comes last in the panel's markup and CSS `order` shows it first: its paths are in the HTML twice (the DOM and
 * Next's payload), and gzip finds the second copy only within 32 KB of the first (ruling R-T5p-1). The H1 carries a
 * woven thread (title-weave.tsx). The Drill offer carries its cost in a note right under it, linked with
 * aria-describedby (R18.11). Nothing here fetches; only Ask X Layer does, when pressed. `record` is the way to the
 * record scene for a reader with no wallet (record-scene.tsx RecordLink, T7b), rendered on the server, or null.
 */
export function HomeHero({ art, record = null }: { art: ReactNode; record?: ReactNode }) {
  const t = useT(home);
  const { lang } = useLang();
  const noteId = useId();
  // The question the chips ask (Task 5′). CSS lights it through :has(); data-ask serves browsers without :has()
  // (home.css) and "Ask X Layer" asks it.
  const [choice, setChoice] = useState<HeroCase>('alive');
  return (
    <section className="hero relative isolate overflow-hidden" data-ask={LETTER[choice]}>
      <div className="hero-grid mx-auto w-full max-w-6xl px-4 pt-14 pb-16 sm:px-6">
        <div className="hero-words flex flex-col gap-6">
          <h1 className="relative isolate text-balance font-display text-display lg:text-h1">
            {t('heroTitle')}
            <TitleWeave />
          </h1>
          <p className="max-w-2xl text-pretty text-ink-muted text-lead">{t('heroLead')}</p>
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-3">
              <NavLink
                href={createHref('drill')}
                prefetch={false}
                aria-describedby={noteId}
                className={buttonClass({ variant: 'primary', size: 'lg' })}
              >
                {t('heroDrill')}
              </NavLink>
              <NavLink href={ROUTES.proof} className={buttonClass({ variant: 'secondary', size: 'lg' })}>
                {t('heroProof')}
              </NavLink>
            </div>
            <p id={noteId} className="text-balance text-ink-muted text-small">
              {t('heroDrillNote', { fee: drillFee(lang) })}
            </p>
          </div>
        </div>
        <div data-testid="hero-panel" className="hero-panel flex flex-col gap-4">
          <p className="hero-panel-head font-mono text-caption text-ink-muted tabular-nums">
            {t('panelHead', { gates: formatCount(CIRCUIT.nands, lang) })}
          </p>
          <AskCircuit choice={choice} onChoice={setChoice} className="hero-panel-ask order-2" />
          {art}
        </div>
        <div className="hero-quiet flex flex-col items-start gap-3">
          {record}
          <p data-testid="hero-door" className="text-balance text-small">
            <NavLink href={ROUTES.verify} prefetch={false} className={DOOR}>
              {t('heroHeirDoor')}
            </NavLink>
          </p>
        </div>
      </div>
    </section>
  );
}
