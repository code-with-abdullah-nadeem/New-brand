// The visitor's own film. A frame is a handful of numbers (where they looked, how, when), kept on their device only.
// Nothing is shown before seven the next morning, exactly like the camera.
import { store, clamp } from './core.js';
import { PHOTOS } from '../data/photos.js';

const KEY = 'oye-roll',
  PER_DAY = 36,
  KEEP = 180,
  ids = new Set(PHOTOS.map(p => p.id));
const num = (v, a, b, d) => (Number.isFinite(v) ? clamp(v, a, b) : d);
/** what comes back from storage is treated like anything typed by a stranger */
function clean(s) {
  return s && ids.has(s.p) && Number.isFinite(s.t)
    ? {
        p: s.p,
        x: num(s.x, -1, 1, 0),
        y: num(s.y, -1, 1, 0),
        z: num(s.z, 1, 3, 1.16),
        f: num(s.f, 0, 1, 0.3),
        a: num(s.a, 0, 2, 0),
        t: s.t,
      }
    : null;
}

export function load() {
  try {
    const a = JSON.parse((store.get(KEY) || '[]').slice(0, 40000));
    return Array.isArray(a) ? a.slice(-KEEP).map(clean).filter(Boolean) : [];
  } catch {
    return [];
  }
}
/** the next seven o'clock after a moment, in the visitor's own time */
export function seven(t) {
  const d = new Date(t);
  d.setHours(7, 0, 0, 0);
  if (d.getTime() <= t) d.setDate(d.getDate() + 1);
  return d.getTime();
}
export function left(now = Date.now()) {
  const end = seven(now);
  return Math.max(0, PER_DAY - load().filter(s => seven(s.t) === end).length);
}
export function add(shot) {
  if (left() < 1) return false;
  const s = clean({ ...shot, t: Date.now() });
  if (!s) return false;
  const r = n => Math.round(n * 1000) / 1000;
  return store.set(
    KEY,
    JSON.stringify([...load(), { ...s, x: r(s.x), y: r(s.y), z: r(s.z), f: r(s.f), a: r(s.a) }].slice(-KEEP)),
  );
}
