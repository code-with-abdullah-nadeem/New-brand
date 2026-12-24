// The light table: a contact sheet you travel over, a loupe, a viewer that refocuses, and the visitor's own roll.
import * as THREE from 'three';
import {
  gsap,
  ScrollTrigger,
  $,
  $$,
  html,
  clamp,
  lerp,
  TOUCH,
  LIVE,
  TEST,
  store,
  sound,
  smooth,
  lenis,
  enter,
  pull,
  cut,
  picture,
  steady,
} from './core.js';
import { Dial, STOPS } from './dial.js';
import { Finder, develop, blur } from './finder.js';
import { Table } from '../gl/table.js';
import { FRAMES } from '../gl/sheet.js';
import { View } from '../gl/view.js';
import { PHOTOS } from '../data/photos.js';
import { TINY } from '../data/tiny.js';
import * as roll from './roll.js';

const index = id => PHOTOS.findIndex(p => p.id === id),
  rings = new Map();
let table,
  finder,
  dial,
  shown = -1,
  seen = true,
  back = null,
  trip = 0,
  near = '';

/* ---------------------------------------------------------------- the table */
const MARKS = 'oye-marks';
const marked = () => {
  try {
    const a = JSON.parse((store.get(MARKS) || '[]').slice(0, 600));
    return Array.isArray(a) ? a.filter(id => index(id) >= 0) : [];
  } catch {
    return [];
  }
};
function ring(id, on, now) {
  // the best frame of a photo is the uncropped one
  const i = FRAMES.map((f, k) => [f, k])
    .filter(([f]) => f[0] === id)
    .sort((a, b) => b[0][3] - a[0][3])[0][1];
  let m = rings.get(id);
  if (!m) {
    m = table.sheet.ring(i);
    rings.set(id, m);
  }
  gsap.to(m.material.uniforms.uP, {
    value: on ? 1 : 0,
    duration: now ? 0.01 : 0.8,
    ease: 'power1.inOut',
    onUpdate: () => {
      table.dirty = Math.random();
    },
  });
}
function rest() {
  // the whole sheet, in the room the heading leaves over
  if (!table.tall) return { x: -6.0, y: -0.2, d: Math.max(42, 64 / table.aspect), tilt: 0.2, turn: -0.06 };
  const h = $('#tableH'),
    T = h.offsetTop + h.offsetHeight + 24,
    room = table.h - 24 - T,
    s = Math.min(room / 19, (table.w - 24) / 19.6);
  return {
    x: 0,
    y: (T + Math.max(9.4 * s, room * 0.5) - table.h / 2) / s,
    d: table.h / (2 * s * Math.tan(Math.PI / 12)),
    tilt: 0.1,
    turn: -0.03,
  };
}
function travel() {
  // rest, then dive, then snake down the rows
  const s = table.s,
    a = rest(),
    p = clamp(trip),
    k = gsap.parseEase('swing')(clamp((p - 0.04) / 0.16)),
    q = clamp((p - 0.16) / 0.82) * 5,
    wide = 1 / table.aspect,
    d = Math.max(11.6, 5.9 * wide * (table.tall ? 1.55 : 1)),
    X = table.tall ? 6.3 : 4.4;
  const b = { x: -X * Math.cos(Math.PI * q), y: (2.5 - q) * 3.02, d, tilt: 0.1, turn: 0 };
  for (const n in b) s[n] = lerp(a[n], b[n], k);
  gsap.set('#tableH', { opacity: 1 - clamp(p / 0.07), y: -p * 400 });
  const f = k > 0.96 ? table.photoAt(table.w / 2, table.h / 2) : null,
    id = f ? f.id : near && k > 0.96 ? near : '';
  if (id !== near) {
    near = id;
    const P = PHOTOS[index(id)];
    if (P) {
      $('#tableP').textContent = `${P.title} ${P.place}, ${P.time}`;
    }
    gsap.to('#tableP', { opacity: P ? 1 : 0, duration: 0.3, overwrite: true });
  }
}
function onTable() {
  const hit = $('#tableHit'),
    L = table.loupe,
    lx = gsap.quickTo(L, 'x', { duration: 0.35, ease: 'power3.out' }),
    ly = gsap.quickTo(L, 'y', { duration: 0.35, ease: 'power3.out' });
  hit.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    if (L.a < 0.01) {
      L.x = e.clientX;
      L.y = e.clientY;
    }
    lx(e.clientX);
    ly(e.clientY);
    gsap.to(L, { a: 1, duration: 0.5, overwrite: 'auto' });
    gsap.to(table.ptr, {
      x: (e.clientX / innerWidth) * 2 - 1,
      y: (e.clientY / innerHeight) * 2 - 1,
      duration: 1,
      overwrite: true,
    });
  });
  hit.addEventListener('pointerleave', () => gsap.to(L, { a: 0, duration: 0.3, overwrite: 'auto' }));
  hit.addEventListener('click', e => {
    const r = hit.getBoundingClientRect(),
      f = table.photoAt(e.clientX - r.left, e.clientY - r.top);
    if (f) open(index(f.id), hit);
  });
}

/* ---------------------------------------------------------------- the viewer */
async function put(i) {
  const d = await develop(i),
    p = PHOTOS[i];
  shown = i;
  finder.view.resize();
  finder.show(d, p.f);
  finder.s.eye = 9;
  dial.set(STOPS.indexOf(p.stop));
  finder.s.aper = blur(dial.v);
  $('#vT').textContent = p.title;
  $('#vP').textContent = `${p.place}, ${p.time}, f/${p.stop}`;
  $('#viewer').setAttribute('data-id', p.id);
  const on = marked().includes(p.id),
    m = $('#vMark');
  m.setAttribute('aria-pressed', on);
  m.firstElementChild.textContent = on ? 'Circled' : 'Circle it';
  develop((i + 1) % PHOTOS.length);
}
async function open(i, from) {
  if (shown >= 0) return;
  shown = i;
  back = from;
  await develop(i);
  cut(() => {
    $('#viewer').hidden = false;
    $('#main').inert = true;
    html.dataset.tone = 'dark';
    lenis?.stop();
    if (!finder) {
      finder = new Finder($('#vgl'), $('#vAim'), $('#af'));
      dial = new Dial($('#vDial'), {
        value: 9,
        label: 'Aperture',
        onChange: v => gsap.to(finder.s, { aper: blur(v), duration: 0.25, overwrite: 'auto' }),
      });
    }
    finder.on = true;
    put(i);
    $('#vClose').focus({ preventScroll: true });
  });
}
function close() {
  cut(() => {
    $('#viewer').hidden = true;
    $('#main').inert = false;
    finder.on = false;
    shown = -1;
    tone();
    lenis?.start();
    back?.focus?.({ preventScroll: true });
  });
}
function viewer() {
  $('#vClose').addEventListener('click', close);
  $('#vNext').addEventListener('click', () => {
    const n = (shown + 1) % PHOTOS.length;
    develop(n).then(() => cut(() => put(n)));
  });
  $('#vMark').addEventListener('click', e => {
    const id = PHOTOS[shown].id,
      list = marked(),
      on = !list.includes(id),
      b = e.currentTarget;
    store.set(MARKS, JSON.stringify(on ? [...list, id] : list.filter(x => x !== id)));
    b.setAttribute('aria-pressed', on);
    b.firstElementChild.textContent = on ? 'Circled' : 'Circle it';
    sound.play('focus');
    ring(id, on, true);
  });
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && shown >= 0) close();
  });
  $$('[data-open]').forEach(b => b.addEventListener('click', () => open(+b.dataset.open, b)));
}

/* ---------------------------------------------------------------- your roll */
const span = ms => {
  const m = Math.max(1, Math.round(ms / 6e4)),
    h = Math.floor(m / 60),
    one = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  return h ? `${one(h, 'hour')}${m % 60 ? ` and ${one(m % 60, 'minute')}` : ''}` : one(m, 'minute');
};
async function mine() {
  const shots = roll.load(),
    film = $('#film'),
    now = Date.now() + (new URLSearchParams(location.search).has('morning') ? 864e5 : 0);
  if (!shots.length) return; // ?morning shows tomorrow's roll today, for anybody who has to demonstrate this
  const ready = shots.filter(s => roll.seven(s.t) <= now),
    wait = shots.length - ready.length,
    soon = Math.min(...shots.map(s => roll.seven(s.t)).filter(t => t > now));
  film.hidden = false;
  $('#rollA').firstElementChild.textContent = 'Take more';
  $('#rollP').textContent = [
    ready.length ? `${ready.length} ${ready.length === 1 ? 'photo is' : 'photos are'} back.` : '',
    wait ? `${wait} ${wait === 1 ? 'frame is' : 'frames are'} still in the dark. Ready in ${span(soon - now)}.` : '',
  ]
    .join(' ')
    .trim();
  const lab = document.createElement('canvas');
  lab.width = 600;
  lab.height = 400;
  let v = null;
  for (const [k, s] of shots.slice().reverse().entries()) {
    const li = document.createElement('li'),
      n = document.createElement('p');
    n.textContent = `${shots.length - k}A`;
    li.append(n);
    film.append(li);
    const p = PHOTOS[index(s.p)];
    if (roll.seven(s.t) > now) {
      const d = document.createElement('div');
      d.className = 'dark';
      d.textContent = 'Tomorrow at 7';
      li.append(d);
      continue;
    }
    if (!LIVE) {
      const im = new Image();
      im.src = $(`.plain img[alt="${CSS.escape(p.alt)}"]`)?.src || '';
      im.alt = p.alt;
      li.append(im);
      continue;
    }
    v ||= new View(lab, { maxDpr: 1 });
    const c = document.createElement('canvas');
    c.width = 600;
    c.height = 400;
    c.setAttribute('role', 'img');
    c.setAttribute('aria-label', `Your photo: ${p.alt}`);
    v.w = 600;
    v.h = 400;
    v.r.setPixelRatio(1);
    v.r.setSize(600, 400, false);
    v.photo.u.uRes.value.set(600, 400);
    v.show({ ...(await develop(index(s.p))), t: null, d: null });
    Object.assign(v.s, { x: s.x, y: s.y, zoom: s.z, focus: s.f, aper: s.a, eye: 9 });
    v.render(k);
    c.getContext('2d').drawImage(lab, 0, 0);
    li.append(c);
  }
  v?.r.dispose();
}

/* ---------------------------------------------------------------- start */
const tone = () => {
  if (shown >= 0) return;
  const y = scrollY + 40,
    r = $('#roll');
  html.dataset.tone = y > r.offsetTop && y < r.offsetTop + r.offsetHeight ? 'dark' : 'light';
};
async function start() {
  if (!LIVE) {
    mine();
    return;
  }
  const names = [...new Set(FRAMES.map(f => f[0]))],
    tex = {};
  await Promise.all(
    names.map(async n => {
      const im = new Image();
      im.src = TINY[n];
      try {
        await im.decode();
      } catch {
        /* keep going */
      }
      const t = new THREE.Texture(im);
      t.colorSpace = THREE.NoColorSpace;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.anisotropy = 4;
      t.needsUpdate = true;
      tex[n] = t;
    }),
  );
  await document.fonts.ready;
  table = new Table($('#gl'), tex, { lite: TOUCH, maxDpr: TOUCH ? 1.75 : 2 });
  const cap = TOUCH ? 800 : 1440,
    fill = async n => {
      const im = await picture(n, cap);
      tex[n].dispose();
      tex[n].image = im;
      tex[n].needsUpdate = true;
      table.dirty = Math.random();
    },
    all = Promise.all(names.map(fill));
  if (TEST) await all;
  for (const n of ['x', 'd']) table.sheet.mark(n, 1);
  marked().forEach(id => ring(id, true, true));
  smooth();
  viewer();
  onTable();
  const T = $('#table');
  ScrollTrigger.create({
    trigger: T,
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: s => {
      trip = s.progress;
    },
  });
  ScrollTrigger.create({
    trigger: T,
    start: 'top bottom',
    end: 'bottom top',
    onToggle: s => {
      seen = s.isActive;
    },
  });
  ScrollTrigger.create({ start: 0, end: 'max', onUpdate: tone });
  const guard = steady(table, 0.75),
    frame = (t, dt) => {
      if (finder?.on) {
        finder.frame(t, dt);
        return;
      }
      if (!seen) return;
      travel();
      if (table.render() && dt) guard(dt);
    };
  addEventListener('resize', () => {
    table.resize();
    ScrollTrigger.refresh();
  });
  pull();
  mine().then(() => ScrollTrigger.refresh());
  window.oye = {
    table,
    open,
    close,
    frame,
    gsap,
    set: v => {
      trip = v;
      frame(1);
    },
    get finder() {
      return finder;
    },
  };
  frame(1);
  if (!TEST) gsap.ticker.add(frame);
  if (location.hash === '#roll')
    setTimeout(() => (lenis ? lenis.scrollTo('#roll', { immediate: true }) : $('#roll').scrollIntoView()), 60);
  enter(null, tl => {
    tl.fromTo(table.s, { d: 90 }, { d: 90, duration: 0.01 }, 0).from('#tableH', { y: 60, opacity: 0, duration: 1 }, 0.35);
  });
}
start().catch(e => {
  console.warn(e);
  try {
    sessionStorage.setItem('oye-still', '1');
    location.reload();
  } catch {
    html.classList.replace('boot', 'calm');
  }
});
