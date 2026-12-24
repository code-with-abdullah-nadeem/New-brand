// The name somebody puts on their camera. It never leaves the browser, but it is still treated like anything typed by a stranger.
import { store } from './core.js';
export const MAX = 14;
const KEY = 'oye-name',
  FINE = /^[\p{L}\p{M}\p{N} .'’&-]$/u; // one character at a time, so there is nothing to backtrack
export const tidy = s =>
  [...String(s).slice(0, 200).normalize('NFC')]
    .filter(c => FINE.test(c))
    .join('')
    .replaceAll('  ', ' ')
    .trimStart();
export const cap = s => [...tidy(s)].slice(0, MAX).join('');
export const load = () => cap(store.get(KEY) || '').trimEnd();
export const save = s => store.set(KEY, cap(s).trimEnd());
/** letters outside plain Latin live in a second font file; fetch it before drawing them */
export const ready = s =>
  Promise.race([document.fonts.load('40px "Bebas Neue"', s || 'A').catch(() => {}), new Promise(r => setTimeout(r, 900))]);
