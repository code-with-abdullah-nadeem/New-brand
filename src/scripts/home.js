// The landing page. GSAP moves a plain state object along the scroll; the stage draws whatever it says.
import * as THREE from 'three';
import { CustomBounce } from 'gsap/CustomBounce';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { Physics2DPlugin } from 'gsap/Physics2DPlugin';
import { Observer } from 'gsap/Observer';
import {
  gsap,
  ScrollTrigger,
  SplitText,
  CustomEase,
  $,
  $$,
  html,
  clamp,
  lerp,
  TOUCH,
  LIVE,
  TEST as STILL,
  store,
  sound,
  smooth,
  lenis,
  picture,
  EYES,
  eyeIndex,
} from './core.js';
import { Dial } from './dial.js';
import { tilt } from './tilt.js';
import { Stage, S } from '../gl/stage.js';
import { LOOK } from '../data/finishes.js';
import { TINY } from '../data/tiny.js';

gsap.registerPlugin(CustomBounce, DrawSVGPlugin, Physics2DPlugin, Observer);
CustomEase.create('dive', 'M0,0 C0.42,0 0.68,0.18 1,1');
CustomBounce.create('drop', { strength: 0.42, squash: 2, squashID: 'drop-squash' });

const S0 = JSON.parse(JSON.stringify(S));
let stage,
  dial,
  maxS = 1,
  P = 0; // P: smoothed scroll, the one playhead
const born = performance.now();
let travelled = 0;

/* ------------------------------------------------------------------ boot */
// The first screen needs two pictures. The rest arrive while the visitor is looking at the eye.
const FIRST = ['iris_a', 'iris_b'],
  LATER = [
    'breakfast',
    'breakfast_d',
    'stairs',
    'balloon',
    'rain',
    'pool',
    'umbrella',
    'tennis',
    'cabin',
    'sea',
    'chess',
    'eight',
    'tunnel',
  ];
const small = TOUCH && Math.min(screen.width, screen.height) < 700,
  tex = {};
function blank(src) {
  const t = new THREE.Texture(src);
  t.colorSpace = THREE.NoColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
async function fill(k) {
  const im = await picture(k, small && !k.startsWith('iris') && !k.endsWith('_d') ? 1024 : 4096);
  const t = tex[k];
  if (stage) t.dispose();
  t.image = im;
  t.needsUpdate = true;
}
const idle = () => new Promise(r => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 400 }) : setTimeout(r, 60)));
async function rest() {
  for (const k of LATER) {
    await fill(k);
    if (!STILL) await idle();
    stage.r.initTexture(tex[k]);
    stage.sig = '';
  }
}

async function boot() {
  if (!LIVE) return still();
  try {
    sessionStorage.removeItem('oye-cut');
  } catch {
    /* private mode */
  }
  const line = v => gsap.to('#coverLine', { scaleX: v, duration: 0.5, ease: 'power2.out', overwrite: true });
  gsap.fromTo('.cover-l,.cover-r', { opacity: 0 }, { opacity: 1, duration: 0.8, delay: 0.1 });
  line(0.12);
  await Promise.all(
    LATER.concat(FIRST).map(async k => {
      const im = new Image();
      im.src = TINY[k];
      try {
        await im.decode();
      } catch {
        /* keep going */
      }
      tex[k] = blank(im);
    }),
  );
  await Promise.all(
    FIRST.map(async k => {
      await fill(k);
      line(0.5);
    }),
  );
  await document.fonts?.ready;
  line(0.7);
  stage = new Stage($('#gl'), tex, { lite: TOUCH, maxDpr: TOUCH ? 1.75 : 2 });
  stage.force = STILL;
  full = stage.dpr;
  window.oye = { stage, S, gsap, ScrollTrigger };
  const beat = () => (STILL ? 0 : new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))));
  await beat();
  stage.warm();
  line(0.9);
  await beat();
  for (const k of FIRST) stage.r.initTexture(tex[k]);
  setPalette(STILL ? 0 : eyeIndex(), true);
  $$('.scene,.why').forEach(e => e.classList.add('live'));
  dial = new Dial($('#dial'));
  if (STILL) {
    stage.buildSheet();
    await rest();
  }
  splitAll();
  build();
  interactions();
  line(1);
  await beat();
  clearTimeout(window.oyeFallback);
  if (STILL) {
    html.classList.remove('boot');
    $('#cover').remove();
    Object.assign(S.eye, { lid: 1, soft: 0 });
    S0.eye.lid = 1;
    S0.eye.soft = 0;
    build();
    window.oye.at = at;
    window.oyeReady = true;
    return;
  }
  gsap.delayedCall(0.25, wake);
  setTimeout(async () => {
    await rest();
  }, 300);
  setTimeout(async () => {
    await idle();
    stage.buildSheet();
    stage.warm();
  }, 3400);
}
function giveUp(e) {
  // something went wrong on the way: the still page is complete on its own
  console.warn(e);
  try {
    sessionStorage.setItem('oye-still', '1');
    location.reload();
  } catch {
    html.classList.remove('boot');
    html.classList.add('calm');
    $('#cover')?.remove();
  }
}
function still() {
  let ly = scrollY;
  addEventListener(
    'scroll',
    () => {
      travelled += Math.abs(scrollY - ly);
      ly = scrollY;
    },
    { passive: true },
  );
  setInterval(() => {
    sN = 11;
    stats();
  }, 1000);
  shutterButton();
}

/* two blinks, then it finds you. The same when the story starts over, only quicker. */
function wake(first = true) {
  if (first) {
    html.classList.remove('boot');
    $('#cover').style.background = 'none';
    gsap.set('.nav', { autoAlpha: 0 });
  }
  const c = lookChars;
  alive = false;
  S.eye.lid = 0;
  S.eye.pupil = 0.58;
  S.eye.soft = 1;
  gsap.set('#lookSub,#lookHint', { autoAlpha: 0 });
  const cx = innerWidth / 2,
    cy = innerHeight / 2;
  const tl = gsap
    .timeline({
      onComplete() {
        alive = true;
        turning = false;
        build(true);
        lenis?.start();
      },
    })
    .to('.cover-l,.cover-r', { opacity: 0, duration: 0.4 }, 0)
    .to('#coverLine', { opacity: 0, duration: 0.25 }, 0.12)
    .to(S.eye, { lid: 0.4, duration: 0.4, ease: 'power2.out' }, 0.08)
    .to(S.eye, { lid: 0.02, duration: 0.2, ease: 'power2.in' }, 0.6)
    .to(S.eye, { lid: 1, duration: 1.0 }, 0.92)
    .to(S.eye, { soft: 0, duration: 1.5, ease: 'power2.inOut' }, 0.95)
    .to(S.eye, { pupil: S0.eye.pupil, duration: 1.1, ease: 'back.out(2.2)' }, 1.15)
    .from(
      c,
      {
        x: i => cx - c[i]._x,
        y: i => cy - c[i]._y,
        scale: 0,
        opacity: 0,
        rotation: () => gsap.utils.random(-70, 70),
        duration: 1.5,
        ease: 'expo.out',
        stagger: { each: 0.028, from: 'random' },
      },
      1.25,
    )
    .fromTo('#lookSub,#lookHint', { y: 24 }, { y: 0, autoAlpha: 1, duration: 0.9, stagger: 0.08 }, 2.0)
    .add(() => {
      $('#cover')?.remove();
      window.oyeReady = true;
    });
  if (first)
    tl.to('.nav', { autoAlpha: 1, duration: 0.9 }, 1.9).fromTo(
      '.nav',
      { y: -24 },
      { y: 0, duration: 0.9, clearProps: 'transform' },
      1.9,
    );
  else tl.timeScale(1.3);
}

/* ------------------------------------------------------------------ and again */
// The page does end, so the last links can be reached. But pull past the end and the eye starts to open;
// let go and it falls shut, keep pulling and it wakes up at the top of the page, in its next colour.
const PULL = 520; // px of scrolling past the end
let turning = false;
function goRound() {
  let pull = 0,
    fresh = false,
    wheelAt = 0,
    rest;
  const show = (v, d = 0.3) => {
    pull = v;
    const k = v / PULL;
    gsap.to(S.life, { peek: 0.3 * k, duration: d, ease: 'power2.out', overwrite: 'auto' });
    gsap.to('#endT,#wake', { '--p': k, duration: d, ease: 'power2.out', overwrite: 'auto' });
  };
  lenis.on('virtual-scroll', ({ deltaY, event }) => {
    if (turning || lenis.isStopped) return;
    const now = performance.now(),
      wheel = event.type === 'wheel';
    if (P < maxS - 2 || scrollY < html.scrollHeight - innerHeight - 3) {
      fresh = false;
      if (pull) show(0);
    } else {
      // the flick that brought you here does not count, it has to be a new one
      if (event.type === 'touchstart' || (wheel && now - wheelAt > 180)) fresh = true;
      if (fresh && event.type !== 'touchend') show(clamp(pull + clamp(deltaY, -120, 120), 0, PULL));
      clearTimeout(rest);
      if (pull >= PULL) again();
      else rest = setTimeout(() => show(0, 0.9), event.type === 'touchend' ? 120 : 700);
    }
    if (wheel) wheelAt = now;
  });
  $('#wake').addEventListener('click', again);
  // whoever comes with the keyboard should see what they have landed on
  $('#end').addEventListener('focusin', () => {
    if (!turning) lenis.scrollTo(maxS + 200, { duration: 0.8 });
  });
}
function again() {
  if (turning) return;
  turning = true;
  lenis.stop();
  sound.play('shut');
  gsap
    .timeline()
    .to(S.life, { peek: 0, duration: 0.22, ease: 'power2.in', overwrite: true }, 0)
    .to('.s-end .stage', { opacity: 0, duration: 0.4, ease: 'power2.in' }, 0)
    .add(() => {
      jump(0);
      gsap.set('.s-end .stage', { clearProps: 'opacity' });
      gsap.set('#endT,#wake', { '--p': 0 });
      setPalette(pal + 1);
      store.set('oye-eye', String(pal));
      wake(false);
    }, '+=0.12');
}

/* ------------------------------------------------------------------ colour of the eye */
let pal = 0;
function setPalette(i, now) {
  pal = i % EYES.length;
  const p = stage.palette(pal);
  if (now) html.style.setProperty('--iris', p.ui);
  else gsap.to(html, { '--iris': p.ui, duration: 0.6 });
}

/* ------------------------------------------------------------------ text */
let lookChars = [],
  apartChars = [],
  whyWords = [],
  shutChars = [],
  caps = [];
function splitAll() {
  lookChars = SplitText.create('#lookH .ln', { type: 'chars', charsClass: 'ch', aria: 'none' }).chars;
  $('#lookH').setAttribute('aria-label', 'No body. No screen. All eye.');
  apartChars = $$('#apart span').map(s => SplitText.create(s, { type: 'chars', charsClass: 'ch', aria: 'none' }).chars);
  // words of the manifesto, pictures count as words
  const w = $('#whyT');
  const out = document.createDocumentFragment();
  const label = w.textContent.replace(/\s+/g, ' ').replace('12:04', '').trim();
  w.setAttribute('role', 'text');
  for (const n of [...w.childNodes]) {
    if (n.nodeType === 3)
      for (const t of n.textContent.split(/(\s+)/)) {
        if (!t.trim()) {
          if (t) out.append(' ');
          continue;
        }
        const s = document.createElement('span');
        s.className = 'wd';
        s.textContent = t;
        out.append(s);
      }
    else {
      n.style.width = n.dataset.w + 'em';
      out.append(n);
    }
  }
  w.replaceChildren(out);
  w.setAttribute('aria-label', label);
  whyWords = [...w.querySelectorAll('.wd,.pill')];
  // letters of the shutter line
  shutChars = [];
  for (const word of $$('#shutT .w')) {
    for (const n of [...word.childNodes]) {
      if (n.nodeType === 3) {
        const f = document.createDocumentFragment();
        for (const c of n.textContent) {
          const s = document.createElement('span');
          s.className = 'ch';
          s.textContent = c;
          f.append(s);
          shutChars.push(s);
        }
        n.replaceWith(f);
      } else {
        n.classList.add('ch');
        shutChars.push(n);
      }
    }
  }
  caps = $$('.cap').map(el => ({
    el,
    sec: el.dataset.cap,
    a: +el.dataset.in,
    b: +el.dataset.out,
    on: false,
    h: $('h2,h3', el),
    p: $$('p', el),
  }));
  splitCaps();
}
function splitCaps() {
  for (const c of caps) {
    c.split?.revert();
    c.split = SplitText.create(c.h, { type: 'lines', mask: 'lines', linesClass: 'li', aria: 'none' });
    $$('.li-mask', c.h).forEach(m => {
      m.style.paddingBottom = '.14em';
      m.style.marginBottom = '-.14em';
    });
    gsap.set(c.split.lines, { yPercent: c.on ? 0 : 118 });
    gsap.set(c.p, { autoAlpha: c.on ? 1 : 0, y: 0 });
    gsap.set(c.el, { opacity: 1 });
  }
}
function capShow(c, on) {
  c.on = on;
  const L = c.split.lines;
  const d = STILL ? 0.001 : 1;
  c.tl?.kill();
  c.tl = gsap.timeline();
  if (on)
    c.tl
      .set(L, { yPercent: 118 })
      .to(L, { yPercent: 0, duration: 0.95 * d, stagger: 0.075 * d })
      .fromTo(c.p, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.8 * d, stagger: 0.06 * d }, 0.22 * d);
  else
    c.tl
      .to(L, { yPercent: -118, duration: 0.5 * d, ease: 'power3.in', stagger: 0.03 * d })
      .to(c.p, { autoAlpha: 0, y: -12, duration: 0.3 * d, ease: 'power2.in' }, 0);
}

/* ------------------------------------------------------------------ the one timeline */
let sec = {},
  master,
  mst,
  alive = STILL,
  hooks = [],
  built = 0,
  shutY = 0;
let VH = 0;
const vh = () => VH || (VH = $('#look .stage').offsetHeight); // measured once per layout, never per frame

/* How much scrolling each stretch of a scene takes: [up to this point of the scene, screens].
   Points are what the timeline below is written in. To make the story longer or shorter, change the screens here:
   the height of every scene follows from them. */
const PACE = {
  look: [
    [0.27, 0.55],
    [0.45, 0.4],
    [0.68, 0.55],
    [0.73, 0.1],
    [0.93, 0.5],
    [1, 0.1],
  ],
  inside: [
    [0.055, 0.15],
    [0.172, 0.45],
    [0.185, 0.05],
    [0.315, 0.6],
    [0.345, 0.12],
    [0.472, 0.95],
    [0.525, 0.2],
    [0.635, 0.5],
    [0.655, 0.08],
    [0.765, 0.45],
    [0.785, 0.08],
    [0.885, 0.47],
    [1, 0.45],
  ],
  flip: [
    [0.05, 0.08],
    [0.31, 0.55],
    [0.4, 0.12],
    [0.52, 0.45],
    [0.56, 0.08],
    [0.74, 0.5],
    [0.78, 0.07],
    [1, 0.4],
  ],
  shutter: [
    [0.74, 1.4],
    [0.77, 0.05],
    [0.97, 0.5],
    [1, 0.05],
  ],
  roll: [
    [0.1, 0.2],
    [0.3, 0.55],
    [0.39, 0.25],
    [0.52, 0.45],
    [0.6, 0.22],
    [0.71, 0.42],
    [0.79, 0.22],
    [0.9, 0.42],
    [1, 0.25],
  ],
  finish: [
    [0.34, 0.5],
    [0.67, 0.5],
    [1, 0.5],
  ],
  end: [[1, 0.75]],
};
// before a scene is pinned and after it lets go, one unit of progress is this many screens: [wide, upright]
const APPROACH = {
  look: [4, 3.1],
  inside: [7.8, 6.2],
  flip: [4.4, 3.4],
  shutter: [3.8, 2.9],
  roll: [6.1, 4.8],
  finish: [3.2, 2.4],
};
const px = (id, p) => {
  // section progress -> scroll px
  const s = sec[id];
  if (p <= 0) return s.t + p * s.out;
  if (p >= 1) return s.t + s.l + (p - 1) * s.out;
  let i = 0;
  while (p > s.at[i + 1][0]) i++;
  const [a, b] = [s.at[i], s.at[i + 1]];
  return s.t + a[1] + ((p - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
};
const prog = (id, y = P) => {
  // and back
  const s = sec[id];
  if (!s) return 0;
  const d = y - s.t;
  if (d <= 0) return d / s.out;
  if (d >= s.l) return 1 + (d - s.l) / s.out;
  let i = 0;
  while (d > s.at[i + 1][1]) i++;
  const [a, b] = [s.at[i], s.at[i + 1]];
  return a[0] + ((d - a[1]) / (b[1] - a[1])) * (b[0] - a[0]);
};
function measure() {
  VH = 0;
  const H = vh(),
    k = innerWidth < 900 ? 0.92 : 1;
  for (const id in PACE)
    $('#' + id).style.setProperty('--h', (100 * (1 + k * PACE[id].reduce((n, q) => n + q[1], 0))).toFixed(1));
  sec = {};
  for (const id of ['look', 'why', 'inside', 'flip', 'shutter', 'roll', 'finish', 'details', 'more', 'reserve', 'end']) {
    const e = $('#' + id);
    sec[id] = { t: e.offsetTop, h: e.offsetHeight, l: Math.max(1, e.offsetHeight - H) };
  }
  maxS = Math.max(1, html.scrollHeight - Math.max(innerHeight, $('#gl').offsetHeight)); // reachable whether or not the browser hides its own bars
  sec.end.l = Math.max(1, maxS - sec.end.t);
  for (const id in sec) {
    const s = sec[id],
      list = PACE[id] || [[1, 1]],
      all = list.reduce((n, q) => n + q[1], 0);
    let d = 0;
    s.at = [[0, 0], ...list.map(([p, n]) => [p, (s.l * (d += n)) / all])];
    s.out = APPROACH[id] ? APPROACH[id][stage.tall ? 1 : 0] * H : s.l;
  }
}

// upright windows: lower the eye if its reflection (our mark) would land on the headline.
// 0.204, 0.347 and 0.135 are the mark's offset and half size, in eye radii (see gl/eye.js)
function clearOfHeadline() {
  const line = $('#lookH .l2'),
    m = Math.min(stage.w, stage.h) / 2,
    b = Math.min(0.97, (0.64 * stage.h) / Math.min(stage.w, stage.h)),
    half = 0.135 * b * m;
  if (line.offsetLeft + line.offsetWidth + 8 < stage.w / 2 + 0.204 * b * m - half) return 0.1;
  // the last term leaves room for the reflection to drift when the eye looks up
  const centre = line.offsetTop + line.offsetHeight * 0.9 + 14 + half + 0.06 * b * m;
  return Math.min(0.1, (stage.h / 2 - centre) / m - 0.347 * b);
}

function build(keep) {
  const y = scrollY;
  mst?.kill();
  if (master) {
    master.pause(0, true);
    master.kill();
  }
  hooks = [];
  for (const k in S0) if (k !== 'gaze' && k !== 'life') Object.assign(S[k], S0[k]);
  if (alive) Object.assign(S.eye, { lid: 1, soft: 0 });
  stage.resize();
  measure();
  built++;
  const tall = stage.tall,
    W = (a, b) => (tall ? b : a);
  const tl = (master = gsap.timeline({ paused: true, defaults: { ease: 'none', overwrite: false } }));
  const to = (o, id, a, b, v, ease = 'none') =>
    tl.to(o, { ...v, ease, duration: Math.max(0.001, px(id, b) - px(id, a)) }, Math.max(0, px(id, a)));
  const set = (o, id, a, v) => tl.set(o, v, Math.max(0, px(id, a)));
  const at2 = (o, a, b, v, ease = 'none') => tl.to(o, { ...v, ease, duration: Math.max(0.001, b - a) }, Math.max(0, a)); // same, between two absolute positions
  const E = S.eye,
    L = S.lens,
    C = S.cam,
    R = S.ray,
    F = S.photo,
    K = S.sheet;

  const fit = tall ? clamp((1 - 313 / vh()) / 0.629, 0.62, 1) : 1,
    far = d => d / fit,
    up = y => y + (1 - fit) * 0.25; // short phones: step back, look a little higher, so nothing sits behind the words

  /* 1. through the pupil ------------------------------------------------ */
  {
    const st = $('#look .stage').getBoundingClientRect();
    for (const c of lookChars) {
      gsap.set(c, { clearProps: 'transform,opacity' });
      const r = c.getBoundingClientRect();
      c._x = r.left - st.left + r.width / 2;
      c._y = r.top - st.top + r.height / 2;
    }
  }
  const cx = innerWidth / 2,
    cy = vh() / 2;
  lookChars.forEach((c, i) => {
    const dx = c._x - cx,
      dy = c._y - cy,
      k = 0.8 + ((i * 7919) % 13) / 9;
    tl.fromTo(
      c,
      { x: 0, y: 0, z: 0, rotation: 0, opacity: 1 },
      {
        x: dx * 0.55 * k,
        y: dy * 0.55 * k,
        z: 520 * k,
        rotation: (i % 2 ? 1 : -1) * 16 * k,
        opacity: 0,
        ease: 'power2.in',
        duration: px('look', 0.15) - px('look', 0.004),
        immediateRender: false,
      },
      px('look', 0.004) + ((i * 5) % 7) * vh() * 0.018,
    );
  });
  tl.fromTo(
    '#lookSub',
    { autoAlpha: 1, y: 0 },
    { autoAlpha: 0, y: -40, duration: px('look', 0.06) - px('look', 0), immediateRender: false },
    1,
  );
  tl.fromTo('#lookHint', { opacity: 1 }, { opacity: 0, duration: px('look', 0.04) - px('look', 0), immediateRender: false }, 1);
  if (tall) S.eye.y = clearOfHeadline();
  to(E, 'look', 0.012, 0.27, { R: 5.4 }, 'dive');
  to(E, 'look', 0.012, 0.25, { pupil: 0.72 }, 'power1.inOut');
  to(E, 'look', 0.1, 0.18, { hole: 1 });
  to(E, 'look', 0.05, 0.15, { glint: 0 });
  to(E, 'look', 0.15, 0.27, { soft: 0.5 });
  if (tall) to(E, 'look', 0.05, 0.25, { y: 0 }, 'power2.in');
  set(E, 'look', 0.272, { a: 0 });
  set(L, 'look', 0.07, { on: 1, lit: 0, rx: 0, ry: 0, rz: 0, k: 0, ap: 0.06, sway: 1 });
  set(C, 'look', 0.07, { d: W(70, 110), sx: 0, sy: 0, az: 0, ay: 0 });
  to(C, 'look', 0.08, 0.335, { d: W(16.6, 31) }, 'power2.out');
  to(L, 'look', 0.11, 0.27, { lit: 1 });
  to(L, 'look', 0.24, 0.4, { ap: 0.78 }, 'swing');
  to(L, 'look', 0.36, 0.5, { ry: -0.74, rx: 0.24 }, 'swing');
  to(C, 'look', 0.36, 0.5, { d: W(21.5, 40), sx: W(0.36, 0), sy: W(0.02, 0.3) }, 'swing');
  to(L, 'look', 0.5, 0.675, { ry: -1.02 });
  to(L, 'look', 0.675, 0.8, { ry: -3.72, rx: 0.3 }, 'swing');
  to(C, 'look', 0.675, 0.8, { d: W(20.5, 38) }, 'swing');
  to(L, 'look', 0.8, 1, { ry: -3.98 });
  to(C, 'look', 0.92, 1.16, { sy: 2.4 }, 'power2.in');
  set(L, 'look', 1.17, { on: 0 });

  /* 2. words come into focus ------------------------------------------- */
  {
    const H = vh(),
      base = sec.why.t;
    const box = $('#whyT').getBoundingClientRect(),
      off = box.top + y;
    const blur = TOUCH ? 5 : 11;
    for (const w of whyWords) {
      const r = w.getBoundingClientRect(),
        c = r.top + y + r.height / 2,
        xk = ((r.left - box.left) / box.width) * H * 0.055;
      const a = Math.max(sec.look.t + 1, c - H * 0.8 + xk),
        d = H * 0.24;
      if (w.classList.contains('pill')) {
        tl.fromTo(
          w,
          { clipPath: 'inset(8% 50% 8% 50% round 99px)' },
          { clipPath: 'inset(0% 0% 0% 0% round 99px)', duration: d * 1.25, ease: 'power3.out', immediateRender: true },
          a,
        );
        const im = $('img', w);
        if (im)
          tl.fromTo(
            im,
            { scale: 1.9, xPercent: -50, yPercent: -50 },
            { scale: 1, xPercent: -50, yPercent: -50, duration: H * 0.7, immediateRender: true },
            a,
          );
      } else
        tl.fromTo(
          w,
          { opacity: 0.22, filter: `blur(${blur}px)` },
          { opacity: 1, filter: 'blur(0px)', duration: d, ease: 'power1.out', immediateRender: true },
          a,
        );
    }
    const aw = whyWords.find(w => w.textContent.startsWith('away')),
      sp = $('.p-screen');
    if (aw && sp) {
      const r = aw.getBoundingClientRect(),
        a = r.top + y - H * 0.52;
      tl.to('.p-screen em', { opacity: 1, duration: H * 0.05 }, a)
        .to('.p-screen .scr', { scaleY: 0.05, duration: H * 0.07, ease: 'power2.in' }, a + H * 0.05)
        .to('.p-screen .scr', { scaleX: 0, duration: H * 0.06, ease: 'power2.in' }, a + H * 0.12);
    }
  }

  /* 3. take it apart ----------------------------------------------------- */
  set(L, 'inside', -0.105, {
    on: 1,
    k: 0,
    clear: 0,
    lit: 1,
    ap: 0.5,
    rx: W(0.26, -0.95),
    ry: W(-0.95, 0),
    rz: W(0, -Math.PI / 2 + 0.35),
  });
  set(C, 'inside', -0.105, { d: W(24, 40), sx: 0, sy: -2.3, az: 0, ay: 0 });
  to(C, 'inside', -0.1, 0.015, { sy: 0 }, 'power2.out');
  to(L, 'inside', -0.1, 0.07, W({ ry: -1.1 }, { rz: -Math.PI / 2 + 0.12 }));
  tl.fromTo('#apart', { opacity: 0 }, { opacity: 1, duration: px('inside', 0.012) - px('inside', -0.035) }, px('inside', -0.035));
  to(L, 'inside', 0.055, 0.138, { k: 1, rx: W(0.24, -1.1), ry: W(-1.06, 0), rz: (-Math.PI / 2) * W(0, 1) }, 'swing');
  to(C, 'inside', 0.05, 0.138, { d: W(43, 104), az: -2.7, sy: W(0.02, 0) }, 'swing');
  to(L, 'inside', 0.138, 0.175, { ry: W(-1.16, 0) });
  apartChars.forEach((g, gi) =>
    g.forEach((c, i) => {
      const n = g.length,
        u = tall ? (i / (n - 1) - 0.5) * 2 : gi ? i / n : -(n - 1 - i) / n;
      tl.fromTo(
        c,
        { x: 0, y: 0, opacity: 1 },
        {
          x: u * innerWidth * W(0.34, 0.5),
          y: tall ? (gi ? 1 : -1) * vh() * 0.06 : 0,
          opacity: 0,
          ease: 'power2.in',
          duration: px('inside', 0.125) - px('inside', 0.055),
          immediateRender: false,
        },
        px('inside', 0.055),
      );
    }),
  );
  set('#apart', 'inside', 0.13, { opacity: 0 });
  // light falls in from above, on a phone straight down, on a wide screen from the upper left, clear of the words
  const capY = W(0.2, up(0.34)),
    capX = W(0.28, 0);
  to(C, 'inside', 0.172, 0.225, { az: W(5.4, 5.2), d: W(24, far(44)), sx: capX, sy: capY }, 'swing');
  to(L, 'inside', 0.175, 0.225, { ry: W(-0.92, 0), rx: W(-0.34, -1.02) }, 'swing');
  if (tall) {
    to(L, 'inside', 0.178, 0.225, { hold: 1 }, 'power1.in');
    to(L, 'inside', 0.472, 0.525, { hold: 0 }, 'power1.out');
  }
  set(R, 'inside', 0.16, { p: 0, g: 1, sun: 0.85, end: 2 });
  to(R, 'inside', 0.19, 0.25, { p: 0.345 });
  to(R, 'inside', 0.25, 0.32, { p: 0.4 });
  // in the sun the blades close and only a needle gets through; when it gets dark they open and let all of it in
  to(L, 'inside', 0.318, 0.368, { pass: 1 }, 'power1.in');
  to(L, 'inside', 0.318, 0.368, { gap: W(2.2, 2.4) }, 'swing');
  to(C, 'inside', 0.318, 0.368, { az: W(1.2, 0.9), d: W(20, far(44)), sx: W(0.34, 0), sy: W(0.16, up(0.34)) }, 'swing');
  to(L, 'inside', 0.318, 0.368, { ry: W(-0.8, 0), rx: W(-0.36, -0.98) }, 'swing');
  to(R, 'inside', 0.325, 0.39, { p: 0.58 });
  set(R, 'inside', 0.322, { end: W(2, 0.6) });
  set(L, 'inside', 0.16, { ap: 0.5 });
  to(R, 'inside', 0.33, 0.365, { sun: 1, g: 1.2 }, 'power2.in');
  to(L, 'inside', 0.34, 0.375, { ap: 0.02 }, 'power2.inOut');
  to(R, 'inside', 0.405, 0.455, { sun: 0 }, 'power1.inOut');
  to(L, 'inside', 0.415, 0.465, { ap: 1 }, 'power1.inOut');
  to(L, 'inside', 0.475, 0.525, { pass: 2 }, 'power1.in');
  to(L, 'inside', 0.475, 0.53, { gap: 0 }, 'swing');
  to(C, 'inside', 0.475, 0.53, { az: -5.4, ay: W(0.6, 0.8), d: W(24, far(47)), sx: W(0.22, 0), sy: W(0.16, up(0.4)) }, 'swing');
  to(L, 'inside', 0.475, 0.53, { ry: W(-1.08, 0), rx: W(-0.32, -1.18) }, 'swing');
  to(R, 'inside', 0.475, 0.52, { sun: 0.85, g: 1 }, 'power1.inOut');
  set(R, 'inside', 0.5, { end: 2 });
  to(R, 'inside', 0.48, 0.56, { p: 0.75 });
  to(R, 'inside', 0.56, 0.63, { p: 1.02 });
  to(C, 'inside', 0.635, 0.685, { az: -8.6, ay: 0, d: W(23, far(44)), sx: W(0.3, 0), sy: W(0.24, up(0.38)) }, 'swing');
  to(L, 'inside', 0.635, 0.685, { ry: W(-0.98, 0), rx: W(-0.28, -1.05) }, 'swing');
  to(L, 'inside', 0.765, 0.815, { pass: 3 }, 'power1.in');
  to(C, 'inside', 0.765, 0.82, { az: -4.9, ay: 2.6, d: W(17.5, far(38)), sx: W(0.26, 0), sy: W(0.2, up(0.3)) }, 'swing');
  to(L, 'inside', 0.765, 0.82, { ry: W(-0.86, 0), rx: W(-0.42, -1.3), rz: W(0, -Math.PI / 2 + 0.28) }, 'swing');
  to(S.sensor, 'inside', 0.795, 0.85, { a: 1 });
  to(L, 'inside', 0.885, 0.945, { clear: 1 }, 'power1.in');
  to(R, 'inside', 0.885, 0.925, { g: 0 });
  to(C, 'inside', 0.885, 1.0, { dive: 1 }, 'power1.inOut');
  set(F, 'inside', 1.001, { a: 1, z: 0, rot: Math.PI, aper: 0, focus: 0.006 });
  set(L, 'inside', 1.004, { on: 0, pass: 0, clear: 0 });
  set(C, 'inside', 1.004, { dive: 0 });
  hooks.push(() => {
    const p = prog('inside');
    if (p > 0.3 && p < 0.5) {
      const f = 22 * Math.pow(0.95 / 22, clamp((p - 0.415) / 0.05));
      $('#fnum').textContent = 'f/' + (f < 1.05 ? '0.95' : f < 10 ? f.toFixed(1) : Math.round(f));
    }
  });

  /* 4. right way up ------------------------------------------------------ */
  tl.fromTo(
    '#flipRot',
    { opacity: 0, rotation: 180 },
    { opacity: 1, rotation: 180, duration: px('flip', -0.02) - px('flip', -0.14) },
    px('flip', -0.14),
  );
  at2(F, px('inside', 1.003), px('flip', 0.05), { zoom: 1.07 }, 'power1.inOut');
  to(F, 'flip', 0.05, 0.31, { rot: 0, z: 1, zoom: 1 }, 'swing');
  to('#flipRot', 'flip', 0.05, 0.31, { rotation: 0 }, 'swing');
  to('#flipRot', 'flip', 0.35, 0.4, { opacity: 0 });
  to(F, 'flip', 0.3, 0.5, { y: W(-0.055, -0.03), x: W(0, -0.04) }, 'power1.inOut');
  to(F, 'flip', 0.54, 0.62, { aper: 1 }, 'power1.inOut');
  to(F, 'flip', 0.6, 0.72, { focus: 0.92 }, 'power2.inOut');
  to(F, 'flip', 0.54, 0.74, { zoom: 1.08 }, 'power1.inOut');
  hooks.push(() => {
    const p = prog('flip'),
      on = p > 0.765 && p < 1.12;
    if (on !== afOn) {
      afOn = on;
      $('#afHit').classList.toggle('on', on);
      if (on && !afDone && !STILL) hint();
    }
  });
  set(F, 'shutter', 0.02, { a: 0 });

  /* 5. the ball --------------------------------------------------------- */
  buildBall(tl, W);

  /* 6. contact sheet ----------------------------------------------------- */
  const cell = i => {
      const c = i % 6,
        r = (i / 6) | 0;
      return {
        x: (c - 2.5) * 3.17 + [0, 0.1, -0.06, 0.05, -0.09, 0.03][r],
        y: (2.5 - r) * 3.02,
        t: -[0.004, -0.006, 0.003, 0.007, -0.004, -0.002][r],
      };
    },
    a = cell(13),
    b = cell(29),
    c4 = cell(4);
  const wide = 1 / stage.aspect,
    dIn = Math.max(4.35, 6.56 * wide),
    dNear = dIn * 0.895; // one frame fills the width, whatever the screen
  set(K, 'shutter', 0.97, { on: 1, x: -2, y: -3, d: W(30, 60), tilt: 1.0, turn: 0.3, a: 0, b: 0, c: 0, m: 0 });
  set(S.bg, 'shutter', 0.97, { r: 0.922, g: 0.937, b: 0.933 });
  const rest = (() => {
    if (!tall) return { y: -0.3, d: 42 };
    const cr = $('.cap-roll'),
      T = cr.offsetTop + cr.offsetHeight + 18,
      room = vh() - 70 - T,
      s = Math.min(room / 19, (innerWidth - 28) / 19.6),
      Hc = stage.h;
    return { y: (T + Math.max(9.4 * s, room * 0.46) - Hc / 2) / s, d: Hc / (2 * s * Math.tan(Math.PI / 12)) };
  })();
  to(K, 'roll', -0.13, 0.11, { x: W(-5.7, 0), ...rest, tilt: W(0.2, 0.1), turn: W(-0.07, -0.04) }, 'power3.out');
  to(K, 'roll', 0.12, 0.27, { m: 1 }, 'power1.inOut');
  to(K, 'roll', 0.11, 0.3, { turn: W(-0.02, 0) });
  to(K, 'roll', 0.3, 0.4, { x: a.x, y: a.y, tilt: 0, turn: a.t }, 'swing');
  to(K, 'roll', 0.3, 0.4, { d: dIn }, 'swing');
  to(K, 'roll', 0.345, 0.425, { a: 1 }, 'power1.inOut');
  to(K, 'roll', 0.4, 0.525, { d: dNear });
  to(K, 'roll', 0.525, 0.6, { x: b.x, y: b.y, turn: b.t }, 'swing');
  to(K, 'roll', 0.525, 0.562, { d: W(15, Math.max(15, 18.5 * wide)), tilt: 0.42 }, 'power2.in');
  to(K, 'roll', 0.562, 0.6, { d: dIn, tilt: 0 }, 'power2.out');
  to(K, 'roll', 0.575, 0.63, { b: 1 }, 'power1.inOut');
  to(K, 'roll', 0.6, 0.715, { d: dNear });
  to(K, 'roll', 0.715, 0.785, { x: c4.x, y: c4.y, turn: c4.t }, 'swing');
  to(K, 'roll', 0.715, 0.75, { d: W(17, Math.max(17, 20.3 * wide)), tilt: 0.3 }, 'power2.in');
  to(K, 'roll', 0.75, 0.785, { d: dIn, tilt: 0 }, 'power2.out');
  to(K, 'roll', 0.765, 0.82, { c: 1 }, 'power1.inOut');
  to(K, 'roll', 0.79, 0.905, { d: dNear, turn: 0.22 }, 'power1.in');
  shutY = px('roll', 1) + vh() * 0.4;
  at2(K, px('roll', 0.905), shutY, { turn: 2.4, d: Math.max(0.9, 0.924 * wide), x: c4.x - 0.01, y: c4.y + 0.005 }, 'power2.in');
  at2(S.wipe, px('roll', 0.93), shutY, { k: 1, t: 1.1 }, 'power2.in');

  /* 7. finishes ---------------------------------------------------------- */
  const sw = (o, v) => tl.set(o, v, shutY + 2);
  sw(K, { on: 0 });
  sw(L, { on: 1, k: 0, clear: 0, lit: 1.12, ap: 0.85, rx: W(0.3, 0.34), ry: W(-0.74, -0.66), rz: 0, sway: 1 });
  sw(C, { d: W(27, far(48)), sx: 0, sy: W(0.02, up(0.05)), az: 0, ay: 0, dive: 0 });
  sw(S.word, { a: 1, x: 0 });
  at2(S.wipe, shutY + 4, sec.finish.t + vh() * 0.22, { k: 0, t: 2.4 }, 'power2.out');
  at2(L, shutY + 4, px('finish', 1), { ry: W(-1.0, -0.9) });
  at2(C, shutY + 4, px('finish', 0.1), { d: W(20.5, 37 * (1 + (1 / fit - 1) * 0.55)) }, 'power2.out');
  tl.fromTo(
    '#finC',
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0, duration: px('finish', 0.07) - px('finish', 0) },
    px('finish', 0),
  );
  hooks.push(() => {
    if (P < px('shutter', 0.5)) S.bg.r = S.bg.g = S.bg.b = 0;
  });
  hooks.push(() => {
    const p = prog('finish');
    if (P > shutY && p < 1.4) goFinish(p < 0.34 ? 0 : p < 0.67 ? 1 : 2);
  });
  set(L, 'details', 0.25, { on: 0 });
  set(S.word, 'details', 0.25, { a: 0 });
  set(S.bg, 'details', 0.25, { r: 0, g: 0, b: 0 });

  /* 8. small, on purpose --------------------------------------------------- */
  {
    const H = vh(),
      t = sec.details.t;
    tl.fromTo(
      '.det-h',
      { scale: W(1.75, 1.55), transformOrigin: '0% 100%' },
      { scale: 1, ease: 'power2.out', duration: H * 0.92, immediateRender: true },
      t - H * 0.98,
    );
  }

  /* 9. it closes ----------------------------------------------------------- */
  set(E, 'reserve', 0.2, { a: 1, R: 1, hole: 0, soft: 0, glint: 1, pupil: 0.34, lid: 1, x: 0, y: 0 });
  to(E, 'end', -0.25, 0.3, { pupil: 0.5 });
  to(E, 'end', 0.18, 0.8, { lid: 0 }, 'power1.inOut');
  to(E, 'end', 0.3, 0.8, { soft: 0.55 });
  tl.fromTo(
    '#endT',
    { opacity: 0, scale: 0.92 },
    { opacity: 1, scale: 1, duration: px('end', 0.94) - px('end', 0.78) },
    px('end', 0.78),
  );
  tl.fromTo('#wake,#endP', { autoAlpha: 0 }, { autoAlpha: 1, duration: px('end', 0.99) - px('end', 0.9) }, px('end', 0.9));
  tl.fromTo('.end-f', { opacity: 0 }, { opacity: 1, duration: px('end', 0.98) - px('end', 0.84) }, px('end', 0.84));
  tl.set({}, {}, maxS);
  mst = STILL ? null : ScrollTrigger.create({ animation: tl, start: 0, end: () => maxS, scrub: TOUCH ? 0.45 : 0.28 });
  if (keep) {
    /* same place, new sizes */
  }
  tl.time(clamp(y, 0, maxS));
  P = y;
  stopY = STOPS.map(s => px(...s));
  after();
}

/* runs whenever the playhead moves */
let tone = '';
function after() {
  P = master.time();
  for (const h of hooks) h();
  for (const c of caps) {
    const p = prog(c.sec),
      on = p >= c.a && p < c.b;
    if (on !== c.on) capShow(c, on);
  }
  const y = P + 40;
  let t = 'dark';
  for (const id in sec) {
    if (y >= sec[id].t) t = $('#' + id).dataset.tone;
  }
  if (y >= sec.roll.t && y < sec.finish.t - vh() * 0.5) {
    const p = prog('roll');
    t = p < 0.36 ? 'light' : p > 0.74 && p < 0.93 ? 'light' : 'dark';
  }
  if (y >= sec.finish.t - vh() * 0.5 && y < sec.details.t) t = fin === 1 ? 'dark' : 'light';
  if (t !== tone) {
    tone = t;
    html.dataset.tone = t;
  }
  dialTurn();
  const shut = prog('end') > 0.86;
  if (shut !== footOn) {
    footOn = shut;
    $('.end-f').style.pointerEvents = shut ? '' : 'none'; // links nobody can see yet should not catch a tap
  }
  const dOn = P > px('look', 0.035) && prog('end') < 0.8;
  if (dOn !== dialOn) {
    dialOn = dOn;
    gsap.to('#dial', { autoAlpha: dOn ? 1 : 0, duration: 0.5, overwrite: 'auto' });
  }
}
let dialOn = null,
  footOn = null;

/* ------------------------------------------------------------------ the ball */
let ballPath = [],
  ballFn = null,
  landed = false;
function buildBall(tl, W) {
  const T = $('#track'),
    t = $('#shutT'),
    H = vh(),
    vw = innerWidth,
    fs = parseFloat(getComputedStyle(t).fontSize),
    B = fs * 0.125;
  gsap.set(T, { x: 0 });
  gsap.set(shutChars, { clearProps: 'transform' });
  gsap.set('#iDot', { clearProps: 'all' });
  T.style.setProperty('--b', B + 'px');
  const tr = T.getBoundingClientRect();
  const cv = document.createElement('canvas').getContext('2d');
  cv.font = `400 ${fs}px "Bebas Neue"`;
  const pr = document.createElement('i');
  pr.style.cssText = 'display:inline-block;width:0;height:0';
  t.append(pr);
  const base = pr.getBoundingClientRect().top - tr.top;
  pr.remove();
  const pos = shutChars.map(c => {
    const r = c.getBoundingClientRect(),
      ch = c.textContent.trim() || 'ı';
    const m = cv.measureText(ch);
    return {
      x: r.left - tr.left + r.width / 2,
      w: r.width,
      y: base - m.actualBoundingBoxAscent * (c.classList.contains('ii') ? 0.77 : 1),
      ch,
    };
  });
  const s = shutChars.map(c => c.textContent.trim()[0]).join('');
  const pick = [0, 2, 4, 6, 8, 10, 11];
  const di = s.indexOf('ı'); // F s e | t a | a | b -> i
  const dot = $('#iDot').getBoundingClientRect(),
    dx = dot.left - tr.left + dot.width / 2,
    dy = dot.top - tr.top + dot.height / 2;
  const hits = pick.filter(i => i < di).map(i => ({ i, x: pos[i].x, y: pos[i].y - B / 2 }));
  hits.push({ i: di, x: dx, y: dy, last: true });
  const pts = [{ x: hits[0].x - fs * 1.5, y: -B }, ...hits];
  ballPath = pts;
  let tot = 0;
  const seg = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i],
      b = pts[i + 1],
      d = Math.max(fs * 0.55, b.x - a.x);
    const top = i === 0 ? null : Math.min(a.y, b.y) - Math.min(fs * 0.42, d * 0.5);
    seg.push({ a, b, top, t0: tot, t1: (tot += Math.sqrt(d)) });
  }
  const at = u => {
    const q = clamp(u) * tot;
    let g = seg.find(k => q <= k.t1) || seg[seg.length - 1];
    const f = clamp((q - g.t0) / (g.t1 - g.t0));
    const x = lerp(g.a.x, g.b.x, f);
    let y;
    if (g.top === null) y = lerp(g.a.y, g.b.y, f * f);
    else {
      const h1 = Math.sqrt(g.a.y - g.top),
        h2 = Math.sqrt(g.b.y - g.top),
        k = h1 / (h1 + h2);
      y = f < k ? g.top + (g.a.y - g.top) * (1 - f / k) ** 2 : g.top + (g.b.y - g.top) * ((f - k) / (1 - k)) ** 2;
    }
    return { x, y, f, g };
  };
  // strobe: one outline per flash
  const NS = 'http://www.w3.org/2000/svg',
    gh = $('#ghosts');
  gh.replaceChildren();
  const N = 84,
    gs = [];
  const tw = T.scrollWidth;
  gh.setAttribute('width', tw);
  gh.setAttribute('height', H);
  for (let i = 0; i < N; i++) {
    const u = (i + 0.5) / N,
      p = at(u),
      g = document.createElementNS(NS, 'g');
    g.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${(p.x / B) * 70})`);
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('r', B * 0.485);
    c.setAttribute('stroke-width', Math.max(1, B * 0.03));
    const l = document.createElementNS(NS, 'path');
    l.setAttribute('d', `M${-B * 0.34} ${B * 0.34}L${B * 0.34} ${-B * 0.34}`);
    l.setAttribute('stroke-width', Math.max(1, B * 0.03));
    g.append(c, l);
    gh.append(g);
    gs.push({ g, u, o: -1 });
  }
  const st = { u: 0 };
  tl.fromTo(st, { u: 0 }, { u: 1, duration: px('shutter', 0.74) - px('shutter', -0.14) }, px('shutter', -0.14));
  const cen = pos[di].x,
    trackMax = Math.max(0, tw - vw);
  tl.fromTo(
    '#shutC',
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0, duration: px('shutter', 0.84) - px('shutter', 0.77) },
    px('shutter', 0.77),
  );
  const cnt = { v: 0 };
  tl.fromTo(
    cnt,
    { v: 0 },
    { v: 10667, ease: 'power2.inOut', duration: px('shutter', 0.97) - px('shutter', 0.78) },
    px('shutter', 0.78),
  );
  const ball = $('#ball'),
    inn = $('.ball-in'),
    dotEl = $('#iDot'),
    bl = $('#blinks');
  let lastSeg = -1,
    lastU = -1,
    lastV = -1;
  landed = false;
  const end = pos[pos.length - 1];
  const word = shutChars.slice(s.indexOf('b'));
  const wx = (pos[s.indexOf('b')].x + end.x) / 2,
    ww = end.x + end.w / 2 - pos[s.indexOf('b')].x + pos[s.indexOf('b')].w / 2,
    fitS = Math.min(1, (vw - 32) / ww);
  ballFn = () => {
    const p = prog('shutter');
    if (p < -0.25 || p > 1.25) return;
    const u = st.u;
    if (u !== lastU) {
      const q = at(u),
        g = seg.indexOf(q.g),
        near = Math.min(q.f, 1 - q.f),
        v = Math.abs(q.f - 0.5) * 2;
      const sq = q.g.top === null && q.f < 0.9 ? 0 : clamp(1 - near / 0.045);
      const str = 0.16 * v * (1 - sq);
      const sx = 1 + 0.26 * sq - str * 0.7,
        sy = 1 - 0.3 * sq + str;
      gsap.set(ball, { x: q.x, y: q.y + B * 0.15 * sq, scaleX: u >= 1 ? 1 : sx, scaleY: u >= 1 ? 1 : sy });
      gsap.set(inn, { rotation: (q.x / B) * 70 * (u >= 1 ? 1 : 1), svgOrigin: '0 0' });
      for (const k of gs) {
        const age = u - k.u;
        const o = age < 0 ? 0 : Math.max(0.16, 0.75 - age * 3.2);
        if (o !== k.o) {
          k.o = o;
          k.g.style.opacity = o;
        }
      }
      const z = clamp((q.x - vw * W(0.36, 0.42)) / 1, 0, trackMax),
        m = clamp((u - 0.82) / 0.18);
      const e = m * m * (3 - 2 * m),
        k = lerp(1, fitS, e);
      gsap.set(T, { x: lerp(-z, vw / 2 - wx * k, e), scale: k, transformOrigin: '0 64%' });
      if (g !== lastSeg && lastSeg >= 0 && Math.abs(g - lastSeg) === 1 && !STILL) {
        const h = pts[Math.max(g, lastSeg)];
        if (h && h.i != null) thump(h.i);
      }
      lastSeg = g;
      lastU = u;
      if (u >= 1 !== landed) {
        landed = u >= 1;
        if (landed) land(dotEl, fs, word);
        else {
          gsap.killTweensOf([dotEl, ...word]);
          gsap.set(dotEl, { clearProps: 'all' });
          gsap.set(word, { clearProps: 'transform' });
        }
      }
    }
    const v = Math.round(cnt.v);
    if (v !== lastV) {
      lastV = v;
      bl.textContent = v.toLocaleString('en-US');
    }
  };
  hooks.push(ballFn);
}
function thump(i) {
  const c = shutChars[i];
  sound.play('tap', 0.5 + i * 0.03);
  gsap.fromTo(
    c,
    { scaleY: 0.72, scaleX: 1.12 },
    { scaleY: 1, scaleX: 1, duration: 1.1, ease: 'elastic.out(1.1,.34)', overwrite: true },
  );
  [-1, 1].forEach(d => {
    const n = shutChars[i + d];
    if (n) gsap.fromTo(n, { y: 0 }, { keyframes: { y: ['0%', '-3.4%', '0%'] }, duration: 0.42, ease: 'power1.inOut' });
  });
}
function land(dot, fs, word) {
  if (STILL) {
    gsap.set(dot, { opacity: 0 });
    return;
  }
  sound.play('tap', 1.2);
  gsap.to(dot, {
    duration: 1.9,
    physics2D: { velocity: fs * 2.6, angle: -58, gravity: fs * 6.2 },
    rotation: 300,
    overwrite: true,
  });
  gsap.to(dot, { opacity: 0, duration: 0.3, delay: 1.5 });
  const all = [...word, $('#ball')];
  gsap
    .timeline({ delay: 0.55 })
    .to(word, { scaleY: 0.05, duration: 0.12, ease: 'power2.in', transformOrigin: '50% 62%' })
    .to(word, { scaleY: 1, duration: 0.5, ease: 'back.out(2)', onStart: () => sound.play('shut') })
    .to(word, { scaleY: 0.05, duration: 0.1, ease: 'power2.in' }, '+=.28')
    .to(word, { scaleY: 1, duration: 0.6, ease: 'back.out(1.7)', clearProps: 'transform' });
  gsap
    .timeline({ delay: 0.55 })
    .to('#ball g', { scaleY: 0.05, svgOrigin: '0 46', duration: 0.12, ease: 'power2.in' })
    .to('#ball g', { scaleY: 1, svgOrigin: '0 46', duration: 0.5, ease: 'back.out(2)' })
    .to('#ball g', { scaleY: 0.05, svgOrigin: '0 46', duration: 0.1, ease: 'power2.in' }, '+=.28')
    .to('#ball g', { scaleY: 1, svgOrigin: '0 46', duration: 0.6, ease: 'back.out(1.7)' });
}

/* ------------------------------------------------------------------ finishes */
let fin = -1,
  finTl;
function goFinish(i) {
  if (i === fin) {
    const c = LOOK[i];
    if (!finTl?.isActive()) {
      const [r, g, b] = gsap.utils.splitColor(c.bg);
      S.bg.r = r / 255;
      S.bg.g = g / 255;
      S.bg.b = b / 255;
    }
    return;
  }
  const dir = i > fin ? 1 : -1,
    first = fin < 0 || STILL;
  fin = i;
  const c = LOOK[i],
    [r, g, b] = gsap.utils.splitColor(c.bg),
    m = stage.lens.m;
  const f = $('#finC');
  $$('.sw button').forEach((q, k) => {
    q.setAttribute('aria-checked', k === i);
    q.tabIndex = k === i ? 0 : -1;
  });
  const paint = () => {
    stage.lens.finish(i, false);
    const T = stage.lens.target,
      d = first ? 0 : 0.45;
    gsap.to(m.body.color, { r: T.c.r, g: T.c.g, b: T.c.b, duration: d, ease: 'power1.inOut' });
    gsap.to(m.ring.color, { r: T.r.r, g: T.r.g, b: T.r.b, duration: d, ease: 'power1.inOut' });
    gsap.to(m.body, { roughness: T.rough, metalness: T.metal, duration: d });
  };
  finTl?.kill();
  const vars = { r: r / 255, g: g / 255, b: b / 255 };
  if (first) {
    Object.assign(S.bg, vars);
    S.word.x = 0;
    S.lens.spin = 0;
    stage.setWord(c.name, c.word);
    paint();
    f.style.setProperty('--fi', c.fi);
    f.style.setProperty('--fk', c.fk);
    f.style.setProperty('--fb', c.fb);
    $('#finP').textContent = c.p;
    return;
  }
  sound.play('ring');
  finTl = gsap
    .timeline()
    .to(S.lens, { spin: dir * Math.PI * 2, duration: 1.5, ease: 'swing' }, 0)
    .to(S.word, { x: -dir * 1.15, duration: 0.55, ease: 'power3.in' }, 0)
    .add(() => {
      stage.setWord(c.name, c.word);
      S.word.x = dir * 1.15;
      paint();
      $('#finP').textContent = c.p;
      f.style.setProperty('--fi', c.fi);
      f.style.setProperty('--fk', c.fk);
      f.style.setProperty('--fb', c.fb);
      tone = '';
      after();
    }, 0.56)
    .to(S.word, { x: 0, duration: 0.95, ease: 'oye' }, 0.58)
    .to(S.bg, { ...vars, duration: 0.7, ease: 'power2.inOut' }, 0.25)
    .fromTo('#finP', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.6 }, 0.62)
    .add(() => {
      S.lens.spin = 0;
    });
}

/* ------------------------------------------------------------------ aperture ring: here it shows how far you are */
const STOPS = [
  ['look', 0],
  ['look', 0.42],
  ['why', 0],
  ['inside', 0],
  ['flip', 0],
  ['shutter', 0],
  ['roll', 0],
  ['finish', 0],
  ['details', 0],
  ['reserve', 0],
];
let stopY = [];
function dialTurn() {
  let i = 0;
  while (i < stopY.length - 1 && P >= stopY[i + 1]) i++;
  const n = i < stopY.length - 1 ? (P - stopY[i]) / (stopY[i + 1] - stopY[i]) : 0;
  dial.set(i + clamp(n));
}

/* ------------------------------------------------------------------ hands on */
let afOn = false,
  afDone = false;
const gz = { x: 0, y: 0 };
let lean = null; // set on phones
function hint() {
  gsap.delayedCall(0.5, () => {
    if (afOn && !afDone) focusAt(innerWidth * 0.52, vh() * 0.55, true);
  });
}
function focusAt(x, y, auto) {
  const u = stage.photo.u,
    W = innerWidth,
    H = stage.h;
  const fx = (x / W - 0.5) * u.uFrac.value.x + 0.5 + u.uShift.value.x,
    fy = (0.5 - y / H) * u.uFrac.value.y + 0.5 + u.uShift.value.y;
  const d = depthAt(fx, 1 - fy);
  const af = $('#af');
  if (!auto) afDone = true;
  gsap.killTweensOf(af);
  gsap.set(af, { x, y });
  gsap
    .timeline()
    .fromTo(af, { opacity: 0, scale: 1.5 }, { opacity: 1, scale: 1, duration: 0.35 })
    .to(af, { opacity: 0.25, duration: 0.09, repeat: 3, yoyo: true, ease: 'none' })
    .to(af, { opacity: 0, duration: 0.4 }, '+=.5');
  gsap.to(S.photo, { focus: d, duration: 0.85, ease: 'back.out(1.15)', overwrite: 'auto' });
  sound.play('focus');
}
let depthPx = null;
function depthAt(u, v) {
  if (!depthPx) {
    const im = stage.tex.breakfast_d.image,
      c = document.createElement('canvas');
    c.width = c.height = 200;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, 0, 200, 200);
    depthPx = x.getImageData(0, 0, 200, 200).data;
  }
  const i = (clamp(Math.round(v * 199), 0, 199) * 200 + clamp(Math.round(u * 199), 0, 199)) * 4;
  const d = depthPx[i] / 255;
  return Math.max(0.004, d * d);
}
function blink(recolour) {
  if (S.life.busy) return;
  S.life.busy = 1;
  gsap
    .timeline({
      onComplete: () => {
        S.life.busy = 0;
      },
    })
    .to(S.life, { blink: 0, duration: 0.11, ease: 'power2.in' })
    .add(() => {
      if (recolour) {
        setPalette(pal + 1);
        store.set('oye-eye', String(pal));
        sound.play('shut');
      }
    })
    .to(S.life, { blink: 1, duration: 0.34, ease: 'power2.out' });
  if (recolour) gsap.fromTo(S.life, { hip: 0.16 }, { hip: 0, duration: 1.2, ease: 'elastic.out(1,.5)', delay: 0.12 });
}
function flash(k = 1) {
  gsap.fromTo('#flash', { opacity: k }, { opacity: 0, duration: 0.7, ease: 'power2.out' });
}

function interactions() {
  shutterButton();
  reserveButton();
  // the eye looks at you, or where the phone leans, or at what it likes
  const quick = (o, k, duration, ease = 'power3.out') => gsap.quickTo(o, k, { duration, ease }),
    gx = quick(gz, 'x', 0.55),
    gy = quick(gz, 'y', 0.55),
    swayX = quick(stage.ptr, 'x', 1.1, 'power2.out'),
    swayY = quick(stage.ptr, 'y', 1.1, 'power2.out');
  let last = 0;
  const look = (x, y) => {
    gx(x * 0.92);
    gy(y * 0.72 - (stage.tall ? 0.05 : 0));
  };
  const point = e => {
    const x = clamp((e.clientX / innerWidth) * 2 - 1, -1, 1),
      y = clamp(1 - (e.clientY / innerHeight) * 2, -1, 1);
    look(x, y);
    swayX(x);
    swayY(-y);
    last = performance.now();
  };
  addEventListener('pointermove', point, { passive: true });
  addEventListener('pointerdown', point, { passive: true });
  if (TOUCH && !STILL) {
    const say = $('#tiltHint'),
      hint = text => {
        say.textContent = text;
        say.hidden = false;
      };
    tilt.start();
    gsap.delayedCall(1.5, () => {
      if (tilt.asks && !tilt.live) hint('Tap the eye, then tilt');
    });
    let told = false,
      was = [9, 9];
    lean = dt => {
      if (S.eye.a < 0.5 && S.lens.on < 0.5) return; // nothing on screen that would answer
      const [x, y] = tilt.lean(dt);
      if (!told) hint('Tilt to steer the eye');
      told = true;
      if (performance.now() - last < 900) return; // a finger on the glass comes first
      if (Math.abs(x - was[0]) + Math.abs(y - was[1]) < 0.006) return; // a hand is never quite still
      was = [x, y];
      look(x, y);
      swayX(x * 1.5);
      swayY(-y * 1.5);
    };
  }
  const saccade = () => {
    if (performance.now() - last > 1800 && S.eye.a > 0.5) {
      if (!tilt.live)
        gsap.to(gz, { x: gsap.utils.random(-0.42, 0.42), y: gsap.utils.random(-0.22, 0.26), duration: 0.13, ease: 'power3.out' });
      if (Math.random() < 0.3) blink();
    }
    gsap.delayedCall(gsap.utils.random(0.8, 2.6), saccade);
  };
  if (!STILL) gsap.delayedCall(4, saccade);
  $('#eyeHit').addEventListener('click', async () => {
    // on an iPhone the first tap asks for the sensors; whatever the answer, the eye blinks
    if (tilt.asks && !tilt.live && !(await tilt.ask())) $('#tiltHint').hidden = true;
    blink(true);
  });
  $('#afHit').addEventListener('click', e => focusAt(e.clientX, e.clientY));
  // smooth scroll, on phones too
  if (!STILL) {
    smooth({ restore: false });
    lenis.stop();
    lenis.on('scroll', e => {
      travelled += Math.abs(e.velocity) || 0;
    });
  }
  // ring: drag it to travel
  let sx = 0,
    sy = 0;
  Observer.create({
    target: '#dial',
    type: 'pointer,touch',
    preventDefault: true,
    onPress(s) {
      sx = s.x;
      sy = scrollY;
    },
    onDrag(s) {
      lenis?.scrollTo(clamp(sy - ((s.x - sx) * maxS) / 420, 0, maxS), { immediate: false, lerp: 0.16, force: true });
    },
  });
  $$('.sw button').forEach((b, i) => {
    b.addEventListener('click', () => {
      const y = px('finish', [0.16, 0.5, 0.84][i]);
      lenis ? lenis.scrollTo(y, { duration: 0.9 }) : scrollTo(0, y);
    });
    b.addEventListener('keydown', e => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (d) {
        e.preventDefault();
        const n = $$('.sw button')[(i + d + 3) % 3];
        n.focus();
        n.click();
      }
    });
  });
  if (!STILL) goRound();
  // tiles
  gsap.set('[data-tile]', { transformPerspective: 1100, opacity: STILL ? 1 : 0 });
  ScrollTrigger.batch('[data-tile]', {
    start: 'top 96%',
    once: true,
    onEnter: b =>
      gsap.fromTo(
        b,
        { rotationX: -16, y: 90, opacity: 0 },
        { rotationX: 0, y: 0, opacity: 1, duration: 1.2, stagger: 0.09, clearProps: 'transform,opacity' },
      ),
  });
  if (!STILL) gsap.set('#gram span,#gram em', { y: () => -innerHeight * 0.7 });
  ScrollTrigger.create({
    trigger: '.t-gram',
    start: 'top 74%',
    once: true,
    onEnter() {
      gsap.to('#gram span,#gram em', { y: 0, duration: 1.5, ease: 'drop', stagger: 0.11 });
      gsap.to('#gram span', {
        duration: 1.5,
        scaleX: 1.12,
        scaleY: 0.84,
        ease: 'drop-squash',
        transformOrigin: '50% 100%',
        stagger: 0.11,
      });
    },
  });
  gsap.set('#dArc', { drawSVG: '0%' });
  if (!STILL) $('#days').textContent = '0';
  ScrollTrigger.create({
    trigger: '.t-days',
    start: 'top 78%',
    once: true,
    onEnter() {
      gsap.to('#dArc', { drawSVG: '100%', duration: 2.2, ease: 'power2.inOut' });
      const o = { v: 0 };
      gsap.to(o, {
        v: 11,
        duration: 2.2,
        ease: 'power2.inOut',
        onUpdate: () => {
          $('#days').textContent = Math.round(o.v);
        },
      });
    },
  });
  const rh = SplitText.create('#resH', { type: 'words,chars', charsClass: 'ch', aria: 'none' });
  $('#resH').setAttribute('aria-label', 'Now go look at something.');
  gsap.fromTo(
    rh.chars,
    { opacity: 0, scale: 1.7, filter: `blur(${TOUCH ? 8 : 18}px)` },
    {
      opacity: 1,
      scale: 1,
      filter: 'blur(0px)',
      duration: 1.1,
      stagger: { each: 0.03, from: 'random' },
      scrollTrigger: { trigger: '#resH', start: 'top 78%', once: true },
    },
  );
  ScrollTrigger.create({
    trigger: '#reserve',
    start: 'top bottom',
    end: 'bottom top',
    onToggle: s => {
      statOn = s.isActive;
    },
  });
  // keep the playhead and the pictures in step
  if (!STILL) gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(500, 33);
  let rw = innerWidth,
    rt;
  addEventListener('resize', () => {
    stage.resize();
    if (Math.abs(innerWidth - rw) < 2 && TOUCH) return;
    clearTimeout(rt);
    rt = setTimeout(() => {
      rw = innerWidth;
      splitCaps();
      build(true);
      ScrollTrigger.refresh();
    }, 180);
  });
  addEventListener('visibilitychange', () => {
    if (!document.hidden) stage.sig = '';
  });
  addEventListener('pageshow', () => {
    stage.sig = '';
  });
}

/* ------------------------------------------------------------------ frame */
let statOn = false,
  fN = 0,
  fT = 0,
  lastP = -1;
const statT = $('#stT'),
  statM = $('#stM');
let was = 0,
  same = 0,
  capped = false,
  full = 1; // capped: the device holds the frame rate down (battery saver), fewer pixels would not help
function covered() {
  const H = stage.h;
  for (const id of ['shutter', 'details', 'more', 'reserve']) {
    const s = sec[id];
    if (scrollY >= s.t - 1 && scrollY + H <= s.t + s.h + 1) return true;
  }
  return scrollY >= sec.details.t && scrollY + H <= sec.reserve.t + sec.reserve.h;
}
function tick(time, dt) {
  if (!master) return;
  const t = master.time();
  if (t !== lastP || built) {
    lastP = t;
    built = 0;
    after();
  }
  if (lean && tilt.live) lean(dt / 1000);
  S.gaze.x = gz.x * (1 - clamp(prog('look') * 3));
  S.gaze.y = gz.y * (1 - clamp(prog('look') * 3));
  if (P > sec.reserve.t) {
    S.gaze.x = gz.x;
    S.gaze.y = gz.y;
  }
  if (statOn) stats();
  // give up pixels before giving up smoothness
  if (alive && dt < 250) {
    fN++;
    fT += dt;
    if (fN >= 45) {
      const avg = fT / fN;
      fN = fT = 0;
      if (avg > 45 && lenis?.options.syncTouch) lenis.options.syncTouch = false;
      if (avg < 22) was = same = 0;
      else if (!capped && stage.dpr > 0.8) {
        same = was && avg > was * 0.92 ? same + 1 : 0;
        was = avg;
        if (same >= 3) {
          capped = true;
          stage.dpr = full;
          stage.resize();
        } else stage.quality(0.84);
      }
    }
  }
  if (!covered()) stage.render(time);
}
let sN = 0;
function stats() {
  if (++sN % 12) return;
  const s = Math.round((performance.now() - born) / 1000),
    m = Math.floor(s / 60),
    r = s % 60;
  const sc = n => `${n} ${n === 1 ? 'second' : 'seconds'}`;
  statT.textContent = m ? `${m} ${m > 1 ? 'minutes' : 'minute'}${r ? ` and ${sc(r)}` : ''}` : sc(s);
  const d = (travelled * 0.0254) / 96;
  statM.textContent = d < 10 ? `${d.toFixed(1)} metres` : `${Math.round(d)} metres`;
}
function at(y, t = 1) {
  scrollTo(0, y);
  gsap.ticker.tick?.();
  master.time(clamp(y, 0, maxS));
  after();
  gsap.globalTimeline.time(gsap.globalTimeline.time() + 6);
  S.gaze.x = S.gaze.y = 0;
  stage.render(t);
}

function jump(y) {
  lenis.scrollTo(y, { immediate: true, force: true });
  scrollTo(0, y);
  ScrollTrigger.update();
  mst.getTween()?.progress(1);
  master.time(clamp(y, 0, maxS));
  after();
}

/* ------------------------------------------------------------------ two buttons */
function shutterButton() {
  // 36 a day, and then it says no
  let left = 36;
  const b = $('#shoot');
  b.addEventListener('click', () => {
    gsap
      .timeline()
      .to('#shoot i', { scale: 0.9, y: 5, duration: 0.07, ease: 'power2.in' })
      .to('#shoot i', { scale: 1, y: 0, duration: 0.7, ease: 'elastic.out(1.1,.4)' });
    if (left > 0) {
      left--;
      if (LIVE) flash(0.85);
      sound.play('shut');
      $('#shootP').textContent = left
        ? `${left} left today. You will see ${36 - left > 1 ? 'them' : 'it'} tomorrow.`
        : 'That was all 36. See you tomorrow.';
    } else gsap.fromTo(b, { x: 0 }, { keyframes: { x: [0, -7, 6, -4, 2, 0] }, duration: 0.4, ease: 'none' });
  });
}
function reserveButton() {
  // fills from where you came in
  const b = $('#resBtn'),
    f = $('.rb-f'),
    big = () => b.offsetWidth * 0.23,
    at = e => {
      const r = b.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
  b.addEventListener('pointerenter', e => {
    if (e.pointerType !== 'mouse') return;
    gsap.set(f, at(e));
    gsap.to(f, { scale: big(), duration: 0.9, overwrite: 'auto' });
  });
  b.addEventListener('pointerleave', e => {
    if (e.pointerType === 'mouse') gsap.to(f, { ...at(e), scale: 0, duration: 0.6, overwrite: 'auto' });
  });
  b.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return;
    gsap.set(f, { ...at(e), scale: 0 });
    gsap.to(f, { scale: big(), duration: 0.7, overwrite: 'auto' });
  });
}
boot().catch(giveUp);
