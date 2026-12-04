import { IS_VERCEL } from '@/config/env';
import { Say } from '@/i18n/say';
import { cn } from '@/lib/cn';
import { messages as story } from '@/messages/story.messages';
import { ExternalLink } from '@/ui/external-link';
import { FILM_CAPTIONS, FILM_LENGTH, FILM_POSTER, FILM_SRC, FILM_YOUTUBE } from './film-src';

const BOX = 'relative mx-auto w-full max-w-6xl px-4 sm:px-6';
const FRAME = 'aspect-video w-full overflow-hidden rounded-lg border border-line bg-surface-2';

/**
 * The film, right under the three numbers. On vercel the browser's own player: no script, nothing loads before the
 * reader presses play (preload="none"), captions on by default, and the file served from the site itself, since the
 * web app embeds no third party (AGENTS.md). DeWEB serves files of at most 8.4 MB, so its build shows the poster and
 * links the film on YouTube; ExternalLink keeps that link out of the HTML, as the on-chain badge asks.
 */
export function FilmBand() {
  return (
    <section aria-labelledby="film-title" data-testid="home-film" className={cn(BOX, 'pb-16 md:pb-24')}>
      <div className="mb-6 flex flex-col gap-2">
        <h2 id="film-title" className="voice-proclaim text-balance text-h2">
          <Say m={story} k="filmTitle" />
        </h2>
        <p className="max-w-2xl text-pretty text-body text-ink-muted">
          <Say m={story} k="filmSay" /> <span className="tabular-nums">({FILM_LENGTH})</span>
        </p>
      </div>
      {IS_VERCEL ? (
        <video
          className={FRAME}
          controls
          preload="none"
          playsInline
          poster={FILM_POSTER}
          width={1920}
          height={1080}
          aria-labelledby="film-title"
          data-testid="home-film-video"
        >
          <source src={FILM_SRC} type="video/mp4" />
          <track kind="captions" src={FILM_CAPTIONS} srcLang="en" label="English" default />
        </video>
      ) : (
        <figure className="flex flex-col gap-3">
          {/* biome-ignore lint/performance/noImgElement: a static export, and the poster is already sized for the frame. */}
          <img className={FRAME} src={FILM_POSTER} alt="" width={1280} height={720} loading="lazy" decoding="async" />
          <figcaption className="text-small">
            <ExternalLink href={FILM_YOUTUBE} variant="flow" className="text-ink">
              <Say m={story} k="filmWatch" />
            </ExternalLink>
          </figcaption>
        </figure>
      )}
    </section>
  );
}
