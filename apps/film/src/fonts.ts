import { continueRender, delayRender } from 'remotion';
import frauncesExt from '../../web/src/fonts/files/fraunces-latin-ext-standard-normal.woff2';
import frauncesItalic from '../../web/src/fonts/files/fraunces-latin-standard-italic.woff2';
import fraunces from '../../web/src/fonts/files/fraunces-latin-standard-normal.woff2';
import interExt from '../../web/src/fonts/files/inter-latin-ext-wght-normal.woff2';
import inter from '../../web/src/fonts/files/inter-latin-wght-normal.woff2';
import monoExt from '../../web/src/fonts/files/jetbrains-mono-latin-ext-wght-normal.woff2';
import mono from '../../web/src/fonts/files/jetbrains-mono-latin-wght-normal.woff2';

/** The site's own three families, from the web app's font files (apps/web/src/fonts/files). */
export const SERIF = "'Atropyle Fraunces', serif";
export const SANS = "'Atropyle Inter', sans-serif";
export const MONO = "'Atropyle Mono', monospace";

/** The Latin-ext subsets carry ₮ (U+20AE, in USD₮0) and the accented letters. */
const EXT = 'U+0100-024F,U+20A0-20C0';

const faces: [string, string, FontFaceDescriptors][] = [
  ['Atropyle Fraunces', fraunces, { weight: '100 900' }],
  ['Atropyle Fraunces', frauncesItalic, { weight: '100 900', style: 'italic' }],
  ['Atropyle Fraunces', frauncesExt, { weight: '100 900', unicodeRange: EXT }],
  ['Atropyle Inter', inter, { weight: '100 900' }],
  ['Atropyle Inter', interExt, { weight: '100 900', unicodeRange: EXT }],
  ['Atropyle Mono', mono, { weight: '100 800' }],
  ['Atropyle Mono', monoExt, { weight: '100 800', unicodeRange: EXT }],
];

const handle = delayRender('Loading the site fonts');
Promise.all(
  faces.map(async ([family, url, desc]) => {
    const face = new FontFace(family, `url(${url}) format('woff2')`, desc);
    document.fonts.add(await face.load());
  }),
)
  .then(() => continueRender(handle))
  .catch((err) => {
    console.error(err);
    continueRender(handle);
  });
