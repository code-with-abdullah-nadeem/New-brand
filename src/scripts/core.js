// What every page shares: easing, smooth scroll, the bar, the cursor, sound, and the cut between pages.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { CustomEase } from 'gsap/CustomEase';
import Lenis from 'lenis';
import { iris } from './iris.js';
import { sound } from './sound.js';

gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase);
CustomEase.create('oye', '0.22,1,0.36,1');
CustomEase.create('swing', '0.62,0.02,0.18,1');
gsap.defaults({ ease: 'oye', duration: 0.9 });
gsap.config({ nullTargetWarn: false });
ScrollTrigger.config({ ignoreMobileResize: true });

export { gsap, ScrollTrigger, SplitText, CustomEase, iris, sound };
export const $ = (q, c = document) => c.querySelector(q);
export const $$ = (q, c = document) => [...c.querySelectorAll(q)];
export const html = document.documentElement;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const TOUCH = matchMedia('(pointer:coarse)').matches;
export const LIVE = html.classList.contains('boot'); // false: the still page (no WebGL, or less motion asked for)
export const TEST = !!window.__still; // test hook: no clock, frames on demand
export const store = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v);
      return true;
    } catch {
      return false;
    }
  },
};
/** Motion was turned off, but this page is something you use rather than watch: it runs, without the show around it. */
export const QUIET = LIVE && store.get('oye-motion') === '0';
const session = {
  take(k) {
    try {
      const v = sessionStorage.getItem(k);
      sessionStorage.removeItem(k);
      return v;
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      sessionStorage.setItem(k, v);
    } catch {
      /* private mode */
    }
  },
};

/* ---------------------------------------------------------------- pictures */
const files = import.meta.glob('../assets/img/*.webp', { query: '?url', import: 'default', eager: true });
export const IMG = Object.fromEntries(Object.entries(files).map(([k, v]) => [k.split('/').pop().replace('.webp', ''), v]));
export async function picture(name, cap = 4096) {
  const im = new Image();
  im.decoding = 'async';
  im.src = IMG[name];
  try {
    await im.decode();
  } catch {
    return im;
  }
  const m = Math.max(im.naturalWidth, im.naturalHeight);
  if (m <= cap) return im;
  const c = document.createElement('canvas'),
    q = cap / m;
  c.width = Math.round(im.naturalWidth * q);
  c.height = Math.round(im.naturalHeight * q);
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  return c;
}

/* ---------------------------------------------------------------- colour of the eye, kept from page to page */
export const EYES = ['#9ad9cf', '#c5d394', '#f3c27e', '#b9d6f2'];
export const eyeIndex = () => {
  const n = parseInt(store.get('oye-eye') ?? '0', 10);
  return Number.isInteger(n) && n >= 0 ? n % EYES.length : 0;
};
if (LIVE) html.style.setProperty('--iris', EYES[TEST ? 0 : eyeIndex()]);

/* ---------------------------------------------------------------- smooth scroll, on phones too */
export let lenis = null;
export function smooth({ restore = true } = {}) {
  if (!LIVE || TEST) return null;
  if (!restore) {
    history.scrollRestoration = 'manual';
    scrollTo(0, 0);
  }
  lenis = new Lenis({
    lerp: 0.105,
    wheelMultiplier: 0.95,
    syncTouch: TOUCH,
    syncTouchLerp: 0.085,
    touchInertiaExponent: 1.55,
    autoRaf: false,
    respectReducedMotion: false,
  });
  lenis.on('scroll', () => ScrollTrigger.update());
  gsap.ticker.add(t => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(500, 33);
  return lenis;
}

/* ---------------------------------------------------------------- the cut between pages */
let leaving = false;
export function leave(url, go = () => (location.href = url)) {
  if (leaving) return;
  leaving = true;
  if (!LIVE || QUIET) {
    go();
    return;
  }
  lenis?.stop();
  sound.play('ring');
  iris.dim = 1;
  gsap
    .timeline({
      onUpdate: iris.draw,
      onComplete() {
        if (url) session.set('oye-cut', '1');
        go();
      },
    })
    .to(iris, { k: 1, turn: '+=0.9', duration: 0.62, ease: 'power3.inOut' })
    .to(iris, { dim: 0, duration: 0.14, ease: 'none' }, 0.58);
}
addEventListener('pageshow', e => {
  if (e.persisted) {
    leaving = false;
    iris.k = 0;
    iris.dim = 1;
    iris.draw();
    lenis?.start();
  }
});

/** Hold the page dark until it is ready, then open the blades on it. */
export async function enter(ready, reveal) {
  clearTimeout(window.oyeFallback);
  if (!LIVE) return;
  const cover = $('#cover'),
    cut = session.take('oye-cut'),
    line = $('#coverLine');
  if (!cut && !TEST) gsap.fromTo(line, { scaleX: 0 }, { scaleX: 0.8, duration: 1.6, ease: 'power2.out' });
  await Promise.all([ready, document.fonts?.ready]);
  html.classList.remove('boot');
  if (TEST || QUIET) {
    gsap.killTweensOf(line);
    cover.remove();
    const tl = gsap.timeline();
    reveal?.(tl);
    if (QUIET) tl.progress(1);
    window.oyeReady = true;
    return;
  }
  gsap.killTweensOf(line);
  iris.k = 1;
  iris.dim = 0;
  iris.turn = 0.9;
  iris.draw();
  const tl = gsap.timeline({ onUpdate: iris.draw });
  if (!cut) tl.to(line, { scaleX: 1, duration: 0.25, ease: 'power2.out' }).to(line, { opacity: 0, duration: 0.15 });
  tl.add(() => cover.remove())
    .addLabel('open')
    .to(iris, { dim: 1, duration: 0.3, ease: 'none' }, 'open')
    .to(iris, { k: 0, turn: 2.3, duration: 1.15, ease: 'power3.inOut' }, 'open')
    .add(() => {
      window.oyeReady = true;
    });
  if (reveal) {
    const inner = gsap.timeline();
    reveal(inner);
    tl.add(inner, 'open+=0.45');
  }
  return tl;
}

/** Shut, change something, open again. Used for cuts inside a page. */
export function cut(change) {
  if (!LIVE || QUIET || leaving) {
    change();
    return;
  }
  leaving = true;
  sound.play('ring');
  lenis?.stop();
  iris.dim = 1;
  gsap
    .timeline({
      onUpdate: iris.draw,
      onComplete() {
        leaving = false;
      },
    })
    .to(iris, { k: 1, turn: '+=0.9', duration: 0.6, ease: 'power3.inOut' })
    .add(() => {
      lenis?.start();
      change();
    })
    .to(iris, { k: 0, turn: '+=1', duration: 0.85, ease: 'power3.inOut' }, '+=0.06');
}

/* ---------------------------------------------------------------- links */
const fetched = new Set();
function prefetch(a) {
  const u = new URL(a.href, location.href);
  if (u.origin !== location.origin || u.pathname === location.pathname || fetched.has(u.pathname)) return;
  fetched.add(u.pathname);
  const l = document.createElement('link');
  l.rel = 'prefetch';
  l.href = u.pathname;
  document.head.append(l);
}
function links() {
  addEventListener(
    'pointerover',
    e => {
      const a = e.target.closest?.('a[href]');
      if (a) prefetch(a);
    },
    { passive: true },
  );
  addEventListener('click', e => {
    const a = e.target.closest?.('a[href]');
    if (
      !a ||
      e.defaultPrevented ||
      e.button ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      a.target === '_blank' ||
      a.hasAttribute('download')
    )
      return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin) return;
    if (u.pathname === location.pathname) {
      if (!u.hash && !u.search) {
        e.preventDefault();
        menu(false);
        lenis ? lenis.scrollTo(0) : scrollTo(0, 0);
      }
      return;
    }
    e.preventDefault();
    leave(u.href);
  });
}

/* ---------------------------------------------------------------- bar, menu, sound */
let menuTl;
export function menu(on) {
  const B = $('#burger'),
    M = $('#menu');
  if (!B || (B.getAttribute('aria-expanded') === 'true') === on) return;
  B.setAttribute('aria-expanded', on);
  M.inert = !on;
  M.setAttribute('aria-hidden', !on);
  on ? lenis?.stop() : lenis?.start();
  menuTl?.kill();
  if (!LIVE) {
    M.style.visibility = on ? 'visible' : 'hidden';
    M.style.opacity = on ? 1 : 0;
    return;
  }
  menuTl = on
    ? gsap
        .timeline()
        .set(M, { visibility: 'visible' })
        .to(M, { opacity: 1, duration: 0.3 })
        .fromTo('.menu .lid', { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, stagger: 0.05 }, 0.05)
    : gsap.timeline().to(M, { opacity: 0, duration: 0.25, ease: 'power2.in' }).set(M, { visibility: 'hidden' });
}
function bar() {
  $('#burger')?.addEventListener('click', () => menu($('#burger').getAttribute('aria-expanded') !== 'true'));
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && $('#burger')?.getAttribute('aria-expanded') === 'true') {
      menu(false);
      $('#burger').focus();
    }
  });
  const s = $('#sound'),
    show = on => s?.setAttribute('aria-pressed', on);
  s?.addEventListener('click', () => {
    const on = sound.toggle();
    show(on);
    store.set('oye-sound', on ? '1' : '0');
    if (on) sound.play('shut');
  });
  if (store.get('oye-sound') === '1') {
    show(true);
    const wake = () => {
      sound.start();
      removeEventListener('pointerdown', wake);
      removeEventListener('keydown', wake);
    };
    addEventListener('pointerdown', wake);
    addEventListener('keydown', wake);
  }
  addEventListener('visibilitychange', () => {
    if (document.hidden) sound.hush();
  });
}

/* ---------------------------------------------------------------- the cursor is a focus bracket that locks on */
let qx, qy, qw, qh;
function cursor(e) {
  if (e.pointerType !== 'mouse') return;
  if (!qx) {
    html.classList.add('fine');
    const o = { duration: 0.32, ease: 'power3.out' };
    [qx, qy, qw, qh] = ['x', 'y', 'width', 'height'].map(p => gsap.quickTo('#ret', p, o));
  }
  const l = e.target.closest?.('[data-lock]');
  if (l) {
    const r = l.getBoundingClientRect(),
      g = 6;
    qx(r.left - g);
    qy(r.top - g);
    qw(r.width + g * 2);
    qh(r.height + g * 2);
  } else {
    qx(e.clientX - 14);
    qy(e.clientY - 14);
    qw(28);
    qh(28);
  }
}

/* ---------------------------------------------------------------- motion: the visitor decides, on every page */
function motion() {
  const can = html.dataset.gl !== 'off',
    live = LIVE && !QUIET;
  for (const b of $$('[data-motion]')) {
    b.hidden = !can;
    if (b.getAttribute('role') === 'switch') b.setAttribute('aria-checked', live);
    else b.firstElementChild.textContent = live ? 'Turn motion off' : 'Turn motion on';
    b.addEventListener('click', () => setMotion(!live));
  }
  if (LIVE) return;
  // coming back from the moving version: carry on where you were
  history.scrollRestoration = 'auto';
  const at = session.take('oye-at');
  if (at) document.getElementById(at)?.scrollIntoView();
}
function setMotion(on) {
  const kept = store.set('oye-motion', on ? '1' : '0');
  if (!on) {
    const here = $$('main > section[id]')
      .filter(s => s.getBoundingClientRect().top < innerHeight * 0.4)
      .pop();
    if (here && scrollY > innerHeight * 0.5) session.set('oye-at', here.id);
    history.scrollRestoration = 'manual';
  }
  // without storage the choice travels in the address, and an address that asks for the still page has to let go of it
  const to = on ? (location.search.includes('still') ? '' : null) : kept ? null : '?still';
  leave(null, () => (to === null ? location.reload() : location.assign(location.pathname + to)));
}

/* ---------------------------------------------------------------- still page nobody asked for: say why, offer the moving one */
function calmBar() {
  const box = $('#calmBar'),
    why = html.dataset.still;
  if (!box || why === 'asked') return;
  const go = $('#calmGo');
  box.hidden = false;
  $('#calmT').textContent = {
    off: 'This browser cannot draw in 3D, so this is the still version.',
    slow: 'This device draws 3D slowly, so this is the still version.',
    less: 'Your device asks for less motion, so this is the still version.',
  }[why];
  go.firstElementChild.textContent = why === 'off' ? 'Close' : 'Play it moving';
  go.addEventListener('click', () => {
    box.hidden = true;
    if (why !== 'off') setMotion(true);
  });
}

/* ---------------------------------------------------------------- the lit row: one thing in focus, the rest falls off */
export function focusRows(list) {
  const rows = $$('[data-row]', list);
  if (!LIVE || !rows.length) return;
  if (!TOUCH) return; // with a pointer, the style sheet does it on hover
  rows.forEach(r => ScrollTrigger.create({ trigger: r, start: 'top 58%', end: 'bottom 42%', toggleClass: 'lit' }));
}

bar();
links();
motion();
if (LIVE) {
  addEventListener('pointermove', cursor, { passive: true });
} else calmBar();

/* ---------------------------------------------------------------- headings come into focus as they arrive */
export function pull(root = document) {
  if (!LIVE) return;
  for (const el of $$('[data-pull]', root)) {
    // a line inside a heading cannot carry a label of its own, so the heading reads the whole sentence once
    const host = el.tagName === 'SPAN' ? el.closest('h1,h2,h3') : null;
    if (host) {
      if (!host.hasAttribute('aria-label')) host.setAttribute('aria-label', host.textContent.replace(/\s+/g, ' ').trim());
      el.setAttribute('aria-hidden', 'true');
    }
    const s = SplitText.create(el, { type: 'words,chars', aria: host ? 'none' : 'auto' });
    const blur = TOUCH ? 9 : 20;
    if (TEST) continue;
    gsap.fromTo(
      s.chars,
      { opacity: 0, filter: `blur(${blur}px)`, scale: 1.25 },
      {
        opacity: 1,
        filter: 'blur(0px)',
        scale: 1,
        duration: 0.9,
        stagger: { each: 0.018, from: 'random' },
        clearProps: 'filter,transform',
        scrollTrigger: { trigger: el, start: 'top 84%', once: true },
      },
    );
  }
  const n = $('[data-next] .lid-xl');
  if (n)
    gsap.fromTo(
      n,
      { '--o': 0 },
      { '--o': 1, ease: 'none', scrollTrigger: { trigger: n, start: 'top 82%', end: 'top 24%', scrub: 0.4 } },
    );
}

/* ---------------------------------------------------------------- give up pixels before giving up smoothness */
/** Call the result once a frame. If fewer pixels do not help, the device is holding the rate down on purpose (battery saver), so they are given back. */
export function steady(scene, least = 0.6) {
  let n = 0,
    sum = 0,
    was = 0,
    same = 0,
    done = false;
  const full = scene.dpr,
    set = d => {
      scene.dpr = d;
      scene.resize();
    };
  return dt => {
    if (dt > 250 || done) return;
    n++;
    sum += dt;
    if (n < 40) return;
    const avg = sum / n;
    n = sum = 0;
    if (avg < 22) {
      was = same = 0;
      return;
    }
    if (scene.dpr <= least) return;
    same = was && avg > was * 0.92 ? same + 1 : 0;
    was = avg;
    if (same >= 3) {
      done = true;
      set(full);
    } else set(Math.max(least, scene.dpr * 0.82));
  };
}
