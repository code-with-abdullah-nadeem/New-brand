// The phone in your hand steers the eye: whichever way you lean it, that is where it looks.
// Readings are used on the spot. Nothing is kept and nothing is sent.
// Android simply starts. An iPhone stays silent until it has been asked, and it may only be asked right after a tap.

const D = window.DeviceOrientationEvent,
  RAD = Math.PI / 360, // half angles
  LIMIT = 0.5, // about 30 degrees; past that the middle comes along, so turning back answers at once
  FORGET = 6; // seconds until a new way of holding the phone counts as straight
let held = null, // how the phone is held now
  mid = null; // and how it was when it was last straight

/** the angles a phone reports, as one turn in space: no jumps when it is held upright */
function turn({ alpha, beta, gamma }) {
  const [cz, sz] = [Math.cos(alpha * RAD), Math.sin(alpha * RAD)],
    [cx, sx] = [Math.cos(beta * RAD), Math.sin(beta * RAD)],
    [cy, sy] = [Math.cos(gamma * RAD), Math.sin(gamma * RAD)];
  return [cz * cx * cy - sz * sx * sy, cz * sx * cy - sz * cx * sy, cz * cx * sy + sz * sx * cy, cz * sx * sy + sz * cx * cy];
}
/** where the screen faces now, seen from how it was held in the middle */
function facing(q) {
  const [a, b, c, d] = mid,
    [w, x, y, z] = [
      a * q[0] + b * q[1] + c * q[2] + d * q[3],
      a * q[1] - b * q[0] - c * q[3] + d * q[2],
      a * q[2] + b * q[3] - c * q[0] - d * q[1],
      a * q[3] - b * q[2] + c * q[1] - d * q[0],
    ];
  return [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)];
}
function follow(q, k) {
  const s = mid[0] * q[0] + mid[1] * q[1] + mid[2] * q[2] + mid[3] * q[3] < 0 ? -1 : 1,
    m = mid.map((v, i) => v + (s * q[i] - v) * k),
    l = Math.hypot(...m) || 1;
  mid = m.map(v => v / l);
}
const soft = v => v / Math.hypot(1, v);

function read(e) {
  if (e.beta === null || e.gamma === null) return; // no sensor behind it
  held = turn({ alpha: e.alpha || 0, beta: e.beta, gamma: e.gamma });
  mid ??= held;
  tilt.live = true;
}
const listen = () => addEventListener('deviceorientation', read, { passive: true });

export const tilt = {
  /** readings are coming in */
  live: false,
  /** this phone can be asked, if it stays silent */
  asks: typeof D?.requestPermission === 'function',
  start() {
    if (D) listen();
  },
  /** Call this from a tap. Says whether the phone agreed. */
  async ask() {
    try {
      if ((await D.requestPermission()) !== 'granted') return false;
    } catch {
      return false; // some browsers inside other apps say no by throwing
    }
    removeEventListener('deviceorientation', read);
    listen();
    return true;
  },
  /** Once a frame. Which way it leans, both from -1 to 1; right and away from you are positive. */
  lean(dt) {
    follow(held, 1 - Math.exp(-Math.min(dt, 0.1) / FORGET));
    let n = facing(held);
    for (let i = 0; i < 24 && (n[2] < 0 || Math.hypot(n[0], n[1]) > LIMIT); i++) {
      follow(held, 0.12);
      n = facing(held);
    }
    // the page may lie on its side inside the phone
    const a = ((screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI) / 180;
    return [soft((n[0] * Math.cos(a) - n[1] * Math.sin(a)) * 3.6), soft((n[0] * Math.sin(a) + n[1] * Math.cos(a)) * 3.6)];
  },
};
