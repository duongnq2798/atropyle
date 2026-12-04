// The film of the home page (src/home/film.tsx): its files and its link, with no import, so build tests can read them.

/** The film on YouTube (unlisted), the same cut as /film/atropyle-film.mp4: the link of the DeWEB build. */
export const FILM_YOUTUBE = 'https://youtu.be/Yw0WbsHNSS4';
/** Served by the vercel build only: scripts/build-site.ts leaves public/film/ out of DeWEB (a file there is capped at 8.4 MB). */
export const FILM_SRC = '/film/atropyle-film.mp4';
export const FILM_CAPTIONS = '/film/atropyle-film.en.vtt';
/** A frame of the film (8.3 s): the decision that paid the heir, its gold thread through all 196 gates. */
export const FILM_POSTER = '/film-poster.webp';
/** 2 min 45.6 s. */
export const FILM_LENGTH = '2:45';
