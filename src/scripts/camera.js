// The camera page: a lens you can hold, open and take apart, and a ruler for real size.
import { Observer } from 'gsap/Observer';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import {
  gsap,
  ScrollTrigger,
  $,
  $$,
  html,
  clamp,
  TOUCH,
  LIVE,
  TEST,
  store,
  sound,
  smooth,
  enter,
  pull,
  focusRows,
  steady,
  EYES,
  eyeIndex,
} from './core.js';
import { Dial } from './dial.js';
import { Bench } from '../gl/bench.js';
import { LOOK } from '../data/finishes.js';
import { PARTS } from '../data/camera.js';
import * as name from './name.js';

gsap.registerPlugin(Observer, DrawSVGPlugin);
const NS = 'http://www.w3.org/2000/svg';
let bench,
  dial,
  fin = 0,
  open = false,
  busy = null,
  seen = true,
  sel = null,
  drag = 0;

/* ---------------------------------------------------------------- where the lens stands */
const pose = () => {
  const t = bench.tall,
    H = bench.h;
  const step = t ? clamp(844 / H, 1, 1.5) : 1;
  const low = !t && H < 720; // a short window: the parts move up, out of the way of the words
  return open
    ? t
      ? { k: 1, rx: -1.12, ry: 0, rz: -Math.PI / 2, d: 108 * step, az: -2.7, sx: -0.4, sy: 0.24, sway: 0 }
      : {
          k: 1,
          rx: 0.2,
          ry: -1.12,
          rz: 0,
          d: Math.max(41, 62 / bench.aspect) * (low ? 1.08 : 1),
          az: -2.7,
          sx: 0,
          sy: low ? 0.05 : -0.06,
          sway: 0,
        }
    : t
      ? { k: 0, rx: 0.3, ry: -0.74, rz: 0, d: 40 * step, az: 0, sx: 0, sy: 0.17, sway: 1 }
      : { k: 0, rx: 0.28, ry: -0.8, rz: 0, d: Math.max(20.5, 31 / bench.aspect), az: 0, sx: 0, sy: 0.02, sway: 1 };
};

/* ---------------------------------------------------------------- finishes */
function finish(i, first) {
  const c = LOOK[i],
    s = bench.s,
    box = $('#bench'),
    m = bench.lens.m,
    dir = i > fin ? 1 : -1,
    [r, g, b] = gsap.utils.splitColor(c.bg).map(v => v / 255);
  fin = i;
  store.set('oye-finish', String(i));
  $$('.sw button').forEach((q, k) => {
    q.setAttribute('aria-checked', k === i);
    q.tabIndex = k === i ? 0 : -1;
  });
  const words = () => {
    bench.word.set(c.name, c.word);
    for (const k of ['fi', 'fk', 'fb']) box.style.setProperty(`--${k}`, c[k]);
    html.dataset.tone = seen ? c.tone : html.dataset.tone;
    if (!sel) $('#benchP').textContent = c.p;
  };
  if (first) {
    Object.assign(s.bg, { r, g, b });
    words();
    bench.lens.finish(i, true);
    return;
  }
  sound.play('ring');
  busy?.kill();
  const turn = Math.round(s.spin / (Math.PI * 2)) * Math.PI * 2;
  busy = gsap
    .timeline()
    .to(s, { spin: turn + dir * Math.PI * 2, duration: 1.5, ease: 'swing' }, 0)
    .to(s.word, { x: -dir * 1.15, duration: 0.5, ease: 'power3.in' }, 0)
    .add(() => {
      words();
      s.word.x = dir * 1.15;
      bench.lens.finish(i, false);
      const T = bench.lens.target;
      gsap.to(m.body.color, { ...rgb(T.c), duration: 0.45 });
      gsap.to(m.ring.color, { ...rgb(T.r), duration: 0.45 });
      gsap.to(m.body, { roughness: T.rough, metalness: T.metal, duration: 0.45 });
    }, 0.52)
    .to(s.word, { x: 0, duration: 0.95 }, 0.54)
    .to(s.bg, { r, g, b, duration: 0.7, ease: 'power2.inOut' }, 0.25);
}
const rgb = c => ({ r: c.r, g: c.g, b: c.b });

/* ---------------------------------------------------------------- apart, with a name on every part */
const tags = [];
function buildTags() {
  const svg = $('#leads');
  $$('#parts li').forEach((li, i) => {
    const p = document.createElementNS(NS, 'path'),
      c = document.createElementNS(NS, 'circle');
    c.setAttribute('r', 3.5);
    svg.append(p, c);
    tags.push({ li, b: $('button', li), p, c, part: PARTS[i], o: 0 });
  });
  tags.forEach(t => t.b.addEventListener('click', () => choose(sel === t.part.id ? null : t.part.id)));
}
function placeTags() {
  const W = bench.w,
    H = bench.h,
    tall = bench.tall;
  if (!tags.some(t => t.o > 0.01)) {
    tags.forEach(t => {
      t.li.style.opacity = t.p.style.opacity = t.c.style.opacity = 0;
    });
    return;
  }
  const spots = tags.map(t => bench.spot(t.part.id, ...(tall ? [Math.abs(t.part.at[1]), 0, 0] : t.part.at)));
  let ys = null;
  if (tall) {
    // names down the side, pushed apart until each has room
    ys = spots.map((s, i) => ({ i, y: s.y })).sort((a, b) => a.y - b.y);
    for (let k = 1; k < ys.length; k++) ys[k].y = Math.max(ys[k].y, ys[k - 1].y + 32);
    const over = Math.max(0, ys[ys.length - 1].y - H * 0.58);
    ys = Object.fromEntries(ys.map(q => [q.i, q.y - over]));
  }
  tags.forEach((t, i) => {
    const s = spots[i],
      w = t.b.offsetWidth,
      h = t.b.offsetHeight;
    let x, y, d;
    if (tall) {
      x = W * 0.62;
      y = ys[i];
      d = `M${s.x} ${s.y}H${x - 26}L${x - 4} ${y}`;
      t.li.style.transform = `translate(${x}px,${y - h / 2}px)`;
    } else {
      y = H * (H < 720 ? (t.part.row > 0.5 ? 0.66 : t.part.row * 0.8) : t.part.row);
      x = clamp(s.x - w / 2, 24, W - w - 24);
      d = `M${s.x} ${s.y}V${t.part.row > 0.5 ? y : y + h - 4}`;
      t.li.style.transform = `translate(${x}px,${y}px)`;
    }
    t.p.setAttribute('d', d);
    t.c.setAttribute('cx', s.x);
    t.c.setAttribute('cy', s.y);
    t.li.style.opacity = t.p.style.opacity = t.c.style.opacity = t.o;
  });
}
function choose(id) {
  sel = id;
  sound.play('focus');
  tags.forEach(t => {
    const on = t.part.id === id;
    t.b.setAttribute('aria-pressed', on);
    gsap.to(bench.lift, {
      [t.part.id]: on ? (bench.tall ? -1.6 : 1.6) * (t.part.id === 'sensor' ? 0.4 : 1) : 0,
      duration: 0.7,
      ease: 'back.out(1.6)',
    });
  });
  gsap.fromTo('#benchP', { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.5 });
  $('#benchP').textContent = id ? PARTS.find(p => p.id === id).text : LOOK[fin].p;
}
function apart(on) {
  open = on;
  $('#bench').classList.toggle('open', on);
  const b = $('#apart');
  b.setAttribute('aria-pressed', on);
  b.firstElementChild.textContent = on ? 'Put it together' : 'Take it apart';
  $('#parts').hidden = false;
  sound.play('ring');
  gsap.killTweensOf(tags);
  if (!on && sel) choose(null);
  busy?.progress(1);
  const s = bench.s;
  s.spin = 0;
  to.ry = to.rx = 0;
  hand.ry = gsap.utils.wrap(-Math.PI, Math.PI, hand.ry);
  gsap.to(hand, { rx: 0, ry: 0, duration: 1.2, ease: 'swing', overwrite: true });
  const p = pose();
  gsap.to(s, { ...p, duration: TEST ? 0.01 : 1.6, ease: 'swing', overwrite: 'auto' });
  gsap.to(s.word, { a: on ? 0 : 1, duration: 0.5, delay: on ? 0 : 0.8, overwrite: 'auto' });
  gsap.to(tags, {
    o: on ? 1 : 0,
    duration: on ? 0.6 : 0.2,
    stagger: on ? 0.07 : 0,
    delay: on ? 1.05 : 0,
    onComplete: () => {
      if (!on) $('#parts').hidden = true;
    },
  });
}

/* ---------------------------------------------------------------- in the hand */
const to = { rx: 0, ry: 0 },
  hand = { rx: 0, ry: 0 };
function hold() {
  const qx = v => gsap.to(hand, { rx: v, duration: 0.6, ease: 'power3.out', overwrite: 'auto' }),
    qy = v => gsap.to(hand, { ry: v, duration: 0.6, ease: 'power3.out', overwrite: 'auto' });
  const lim = () => (open ? 0.5 : 99);
  Observer.create({
    target: '#grab',
    type: 'pointer,touch',
    dragMinimum: 3,
    onPress: () => {
      drag = 0;
    },
    onDrag(o) {
      drag += Math.abs(o.deltaX) + Math.abs(o.deltaY);
      to.ry = clamp(to.ry + o.deltaX * 0.0085, -lim(), lim());
      if (!TOUCH) to.rx = clamp(to.rx + o.deltaY * 0.006, open ? -0.4 : -1.2, open ? 0.4 : 1.1);
      qx(to.rx);
      qy(to.ry);
    },
    onDragEnd(o) {
      to.ry = clamp(to.ry + o.velocityX * 0.00055, -lim(), lim());
      qy(to.ry);
    },
  });
  $('#grab').addEventListener('click', e => {
    if (drag > 8) return;
    const r = $('#gl').getBoundingClientRect(),
      s = bench.spot('shell', 0, 3.2, -0.62);
    if (Math.hypot(e.clientX - r.left - s.x, e.clientY - r.top - s.y) < 52) press();
  });
  addEventListener(
    'pointermove',
    e => {
      if (e.pointerType === 'mouse')
        gsap.to(bench.ptr, {
          x: (e.clientX / innerWidth) * 2 - 1,
          y: (e.clientY / innerHeight) * 2 - 1,
          duration: 1.1,
          ease: 'power2.out',
          overwrite: true,
        });
    },
    { passive: true },
  );
}
function press() {
  // yes, the button on the model is a button
  const cap = bench.lens.cap;
  sound.play('shut');
  gsap.fromTo('#flash', { opacity: 0.8 }, { opacity: 0, duration: 0.7, ease: 'power2.out' });
  if (cap) gsap.fromTo(cap.position, { z: -0.05 }, { z: 0, duration: 0.6, ease: 'elastic.out(1.1,.4)' });
  $('#benchP').textContent = 'You found the button. There is only the one.';
}

/* ---------------------------------------------------------------- real size */
function ruler() {
  const r = $('#mm'),
    s = $('#realS'),
    kept = parseFloat(store.get('oye-mm'));
  r.value = kept >= 2.4 && kept <= 9 ? kept : TOUCH ? 6.1 : 3.78;
  if (TOUCH) s.classList.add('up');
  const set = () => {
    s.style.setProperty('--mm', `${r.value}px`);
    r.setAttribute('aria-valuetext', `${(r.value * 85.6).toFixed(0)} pixels for one card`);
  };
  set();
  r.addEventListener('input', () => {
    set();
    store.set('oye-mm', r.value);
    sound.play('tick');
  });
  r.addEventListener('change', () => {
    $('#mmP').textContent = 'That is it. 62 mm across, the real thing.';
  });
}

/* ---------------------------------------------------------------- start */
let guard;
function frame(t, dt) {
  if (!seen) return;
  if (dt) guard(dt);
  const s = bench.s,
    rx = s.rx,
    ry = s.ry;
  s.rx += hand.rx;
  s.ry += hand.ry;
  bench.render(t);
  placeTags();
  s.rx = rx;
  s.ry = ry;
}
async function start() {
  ruler();
  if (!LIVE) return;
  await document.fonts.ready;
  bench = new Bench($('#gl'), { lite: TOUCH, maxDpr: TOUCH ? 1.75 : 2 });
  bench.lens.accent(EYES[TEST ? 0 : eyeIndex()]);
  bench.warm();
  guard = steady(bench, 0.75);
  fin = clamp(parseInt(store.get('oye-finish') ?? '0', 10) || 0, 0, 2);
  if (TEST) fin = 0;
  Object.assign(bench.s, pose());
  finish(fin, true);
  const mine = TEST ? '' : name.load();
  if (mine) {
    await name.ready(mine);
    bench.lens.engrave(mine);
  }
  buildTags();
  hold();
  smooth();
  dial = new Dial($('#dial'), {
    value: 8,
    label: 'Aperture',
    onChange: v => {
      bench.s.ap = 0.03 + 0.97 * Math.pow(v / 9, 0.85);
    },
  });
  dial.move(8);
  $('#dial').style.visibility = 'visible';
  $$('.sw button').forEach((b, i) => {
    b.addEventListener('click', () => {
      if (i !== fin) finish(i);
    });
    b.addEventListener('keydown', e => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (d) {
        e.preventDefault();
        const n = (i + d + 3) % 3;
        $$('.sw button')[n].focus();
        finish(n);
      }
    });
  });
  $('#apart').addEventListener('click', () => apart(!open));
  ScrollTrigger.create({
    trigger: '#bench',
    start: 'top bottom',
    end: 'bottom top',
    onToggle: s => {
      seen = s.isActive;
    },
  });
  ScrollTrigger.create({
    trigger: '#bench',
    start: 'top top',
    end: 'bottom 60px',
    onToggle: s => {
      html.dataset.tone = s.isActive ? LOOK[fin].tone : 'light';
    },
  });
  pull();
  focusRows($('#specs'));
  gsap.fromTo(
    '#noManual path',
    { drawSVG: '0%' },
    {
      drawSVG: '100%',
      duration: 0.9,
      ease: 'power2.inOut',
      scrollTrigger: { trigger: '#noManual', start: 'top 74%', once: true },
    },
  );
  let rt;
  addEventListener('resize', () => {
    bench.resize();
    clearTimeout(rt);
    rt = setTimeout(() => {
      Object.assign(bench.s, pose());
    }, 150);
  });
  window.oye = { bench, apart, finish, choose, dial, gsap, frame };
  if (!TEST) gsap.ticker.add(frame);
  else frame(1);
  enter(null, tl => {
    const s = bench.s;
    tl.from(s, { d: s.d * 1.7, ry: s.ry - 2.4, duration: 1.9, ease: 'expo.out' }, 0)
      .from(s.word, { x: 1.2, duration: 1.4 }, 0.1)
      .from(s, { ap: 0.02, duration: 1.4, ease: 'power2.inOut' }, 0.5)
      .from(
        '.bench-t,.bench-c,.bench .dial,.nav',
        { y: 24, opacity: 0, duration: 0.9, stagger: 0.06, clearProps: 'transform,opacity' },
        0.7,
      );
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
