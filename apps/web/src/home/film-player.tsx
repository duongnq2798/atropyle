'use client';

import { Play } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';

/**
 * The film's own face on vercel (src/home/film.tsx): the poster with one large play button, in place of the browser's
 * bar. The HTML carries the browser's controls, so a reader without JavaScript can still play it; once the page runs,
 * the button takes their place until the first press, which plays the film with the browser's controls from then on.
 * Nothing loads before that press (preload="none"). `label` is the button's name in every language (Say), `length`
 * the film's length, shown on the button; `captions` the English captions, on by default.
 */
export function FilmPlayer({
  className,
  src,
  captions,
  poster,
  length,
  label,
}: {
  className: string;
  src: string;
  captions: string;
  poster: string;
  length: string;
  label: ReactNode;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [armed, setArmed] = useState(false);
  const [started, setStarted] = useState(false);
  // After hydration only: the first render matches the HTML, which keeps the browser's controls.
  useEffect(() => setArmed(true), []);
  // The button is gone once pressed: the focus moves to the player it started, not to the page.
  useEffect(() => {
    if (started) video.current?.focus();
  }, [started]);
  const face = armed && !started;
  return (
    <div className="film-player relative">
      <video
        ref={video}
        className={className}
        controls={!face}
        preload="none"
        playsInline
        poster={poster}
        width={1920}
        height={1080}
        aria-labelledby="film-title"
        data-testid="home-film-video"
      >
        <source src={src} type="video/mp4" />
        <track kind="captions" src={captions} srcLang="en" label="English" default />
      </video>
      {face ? (
        <button
          type="button"
          data-testid="home-film-play"
          onClick={() => {
            setStarted(true);
            void video.current?.play().catch(() => undefined);
          }}
          className="film-face"
        >
          <span className="film-disc">
            <Play aria-hidden="true" strokeWidth={1.5} className="film-glyph" />
          </span>
          <span className="film-length font-mono text-caption tabular-nums">
            {label} · {length}
          </span>
        </button>
      ) : null}
    </div>
  );
}
