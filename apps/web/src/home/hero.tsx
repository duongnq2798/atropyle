'use client';

import { type ReactNode, useId, useState } from 'react';
import { useLang, useT } from '@/i18n/provider';
import { messages as home } from '@/messages/home.messages';
import { createHref, ROUTES } from '@/routes';
import { NavLink } from '@/shell/nav-link';
import { buttonClass } from '@/ui/button';
import { AskCircuit } from './ask-circuit';
import { drillFee } from './fee';
import { type HeroCase, LETTER } from './hero-cases';
import { DOOR } from './look';
import { TitleWeave } from './title-weave';

/**
 * Scene 1 of the home page (spec §5.1, §18.4.3 Task 4): the question and its answer, the two ways in, the circuit
 * asked, the door for heirs, and the weave of the real circuit. The custody and mainnet facts are in the three numbers
 * right under this section (bands.tsx NumbersBand, server text). `art` is the weave, rendered on the server by app/page.tsx, so
 * its numbers are in the HTML and in no script. From 64rem home.css lays it behind the whole section, faded under
 * this text column (the left 7/12); on a phone it is a strip, and CSS `order` shows it between the ways in and the
 * chips, so the chips and the wires they light share the screen. It comes last in the column's markup: its paths are
 * in the HTML twice (the DOM and Next's payload), and gzip finds the second copy only within 32 KB of the first (ruling
 * R-T5p-1). The chips ask the circuit what happens (ask-circuit.tsx) after the Drill offer, so the offer stays on the
 * first screen of a laptop (ruling R-T5p-7); the H1 carries a woven thread (title-weave.tsx). The Drill offer carries
 * its cost in a note right under it, linked with aria-describedby (R18.11). Nothing here
 * fetches; only Ask X Layer does, when pressed. `record` is the way to the record scene for a reader with no wallet
 * (record-scene.tsx RecordLink, T7b), rendered on the server with its words in both languages, or null.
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
      <div className="mx-auto w-full max-w-6xl px-4 pt-14 pb-16 sm:px-6 lg:pt-28 lg:pb-28">
        <div className="flex flex-col gap-6 lg:w-7/12">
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
            {record}
          </div>
          {/* order-2 and order-3: on a phone the weave's strip (order 1, home.css) comes before the chips. From 64rem a
              wider gap sets the chips apart from the Drill offer's note. */}
          <AskCircuit choice={choice} onChoice={setChoice} className="order-2 lg:mt-4" />
          <p data-testid="hero-door" className="order-3 text-balance border-line border-t pt-5 text-small">
            <NavLink href={ROUTES.verify} prefetch={false} className={DOOR}>
              {t('heroHeirDoor')}
            </NavLink>
          </p>
          {art}
        </div>
      </div>
    </section>
  );
}
