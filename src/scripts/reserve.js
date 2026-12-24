// Reserve: your name on the wall and on the barrel, letter by letter, then the camera has its own picture taken.
import { Observer } from 'gsap/Observer';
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
  iris,
  smooth,
  lenis,
  enter,
  pull,
  focusRows,
  steady,
  picture,
  EYES,
  eyeIndex,
} from './core.js';
import { LOOK } from '../data/finishes.js';
import * as name from './name.js';

gsap.registerPlugin(Observer);
const input = $('#nm'),
  FACE = Math.PI / 2;
let bench,
  fin = 0,
  busy = null,
  seen = true,
  mine = '',
  shown = false;
const pose = () => {
  const t = bench.tall;
  return {
    k: 0,
    rx: -1.13,
    ry: 0,
    rz: FACE,
    d: t ? 43 * clamp(844 / bench.h, 1, 1.35) : Math.max(28.5, 40 / bench.aspect) * clamp(820 / bench.h, 1, 1.25),
    az: 0,
    sx: 0,
    sy: t ? 0.165 : 0.17,
    sway: 1,
  };
};

/* ---------------------------------------------------------------- finish */
const swatches = i =>
  $$('.sw button').forEach((q, k) => {
    q.setAttribute('aria-checked', k === i);
    q.tabIndex = k === i ? 0 : -1;
  });
function dress(c) {
  for (const k of ['fi', 'fk', 'fb']) {
    $('#desk').style.setProperty(`--${k}`, c[k]);
    $('#print').style.setProperty(`--${k}`, c[k]);
  }
  if (seen) html.dataset.tone = c.tone;
}
function finish(i, first) {
  const dir = i > fin ? 1 : -1;
  fin = i;
  store.set('oye-finish', String(i));
  swatches(i);
  if (!LIVE) return;
  const c = LOOK[i],
    s = bench.s,
    m = bench.lens.m,
    [r, g, b] = gsap.utils.splitColor(c.bg).map(v => v / 255),
    word = () => {
      bench.word.set(mine || 'Yours', c.word);
      dress(c);
    };
  if (first) {
    Object.assign(s.bg, { r, g, b });
    bench.lens.finish(i, true);
    word();
    return;
  }
  sound.play('ring');
  busy?.progress(1);
  const rgb = q => ({ r: q.r, g: q.g, b: q.b });
  busy = gsap
    .timeline()
    .to(
      s,
      {
        rz: `+=${dir * Math.PI * 2}`,
        duration: 1.5,
        ease: 'swing',
        onComplete: () => {
          s.rz = FACE;
        },
      },
      0,
    )
    .to(s.word, { x: -dir * 1.15, duration: 0.5, ease: 'power3.in' }, 0)
    .add(() => {
      word();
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

/* ---------------------------------------------------------------- engraving: the barrel turns under the needle, the letter glows and cools */
let idle,
  wrote = 0;
async function write(v, quiet) {
  const was = mine,
    turn = ++wrote;
  mine = name.cap(v);
  await name.ready(mine);
  if (turn !== wrote || !bench) return;
  const L = bench.lens,
    s = bench.s,
    grew = [...mine].length > [...was].length;
  busy?.progress(1);
  L.engrave(mine.trimEnd());
  bench.word.set(mine.trim() || 'Yours', LOOK[fin].word);
  if (quiet) return;
  sound.play(grew ? 'tap' : 'tick', 1.6);
  clearTimeout(idle);
  gsap.killTweensOf([s, L.scaleMat], 'rz,emissiveIntensity');
  if (grew && mine.trim()) {
    const f = L.ownerFit(L.hot.image.getContext('2d'));
    gsap.fromTo(L.scaleMat, { emissiveIntensity: 9 }, { emissiveIntensity: 0, duration: 1.7, ease: 'power2.out' });
    gsap.to(s, { rz: FACE - f.turn, duration: 0.45, ease: 'power3.out' });
  }
  idle = setTimeout(() => gsap.to(s, { rz: FACE, duration: 1.1, ease: 'swing' }), TEST ? 0 : 900);
}
function typing() {
  let soft = false;
  input.addEventListener('compositionstart', () => {
    soft = true;
  });
  input.addEventListener('compositionend', () => {
    soft = false;
    go();
  });
  const go = () => {
    const v = name.cap(input.value);
    if (v !== input.value) {
      const at = input.selectionStart - (input.value.length - v.length);
      input.value = v;
      input.setSelectionRange(Math.max(0, at), Math.max(0, at));
    }
    const left = name.MAX - [...v].length;
    $('#nmE').textContent = !v
      ? 'Up to 14 letters, opposite\u00a0ours.'
      : left
        ? `${left} letter${left === 1 ? '' : 's'} left.`
        : 'That is all that\u00a0fits.';
    write(v);
  };
  input.addEventListener('input', () => {
    if (!soft) go();
  });
}

/* ---------------------------------------------------------------- the print */
function paint(source) {
  // everything on it is drawn here, so the picture you save is the one you see
  const c = $('#printC'),
    x = c.getContext('2d'),
    f = LOOK[fin],
    who = mine.trim() || 'ØYE 1',
    font = px => {
      x.font = `400 ${px}px "Bebas Neue"`;
    };
  x.fillStyle = '#fff';
  x.fillRect(0, 0, 1200, 1500);
  x.fillStyle = LIVE ? f.bg : '#000';
  x.fillRect(56, 56, 1088, 1160);
  if (source) {
    const w = source.naturalWidth || source.width,
      h = source.naturalHeight || source.height,
      k = LIVE ? Math.max(1088 / w, 1160 / h) : 1088 / w;
    x.save();
    x.beginPath();
    x.rect(56, 56, 1088, 1160);
    x.clip();
    x.drawImage(source, 600 - (w * k) / 2, 636 - (h * k) / 2, w * k, h * k);
    x.restore();
  }
  x.fillStyle = '#000';
  x.textBaseline = 'alphabetic';
  x.textAlign = 'left';
  font(100);
  const px = Math.min(236, 70000 / x.measureText(who).width);
  font(px);
  x.fillText(who, 54, 1420);
  x.textAlign = 'right';
  font(60);
  x.fillText('No. 0418', 1144, 1304);
  x.fillText(`ØYE 1, ${f.name}`, 1144, 1362);
  x.fillText(new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()), 1144, 1420);
  c.setAttribute('aria-label', `A print of ØYE 1 in ${f.name}${mine.trim() ? `, engraved ${mine.trim()}` : ''}, number 0418`);
}
function open() {
  const P = $('#print');
  shown = true;
  html.classList.add('showing');
  P.hidden = false;
  $('#main').inert = true;
  $('.nav').inert = true;
  lenis?.stop();
  $('#printP').textContent = 'Number 0418 is yours.';
  $('#keep').focus({ preventScroll: true });
}
async function reserve(e) {
  e.preventDefault();
  if (shown || iris.k > 0) return;
  name.save(mine);
  document.activeElement?.blur?.();
  if (!LIVE) {
    const im = await picture('fb_lens');
    paint(im);
    open();
    return;
  }
  busy?.progress(1);
  clearTimeout(idle);
  const s = bench.s;
  gsap.killTweensOf(s, 'rz');
  s.rz = FACE;
  bench.lens.scaleMat.emissiveIntensity = 0;
  sound.play('shut');
  iris.dim = 1;
  const I = $('#printI');
  gsap.set(I, { yPercent: -170, rotation: -16, rotationX: 0, rotationY: 0 });
  gsap.set('#dev', { opacity: 1 });
  gsap.set('.print-b > *', { opacity: 0, y: 20 });
  gsap.to('.order > *', { opacity: 0, y: 30, duration: 0.12, stagger: 0.02 });
  gsap
    .timeline({ onUpdate: iris.draw })
    .to(iris, { k: 1, turn: '+=.5', duration: 0.1, ease: 'power2.in' })
    .add(() => {
      bench.shot(1088, 1160, { rx: -1.08, ry: 0.0, rz: FACE, d: 19.6, sx: 0, sy: 0.05, sway: 0, word: { a: 1, x: 0 } }, paint);
      s.word.a = 0;
      s.d *= 1.35;
      s.sy += 0.06;
      open();
    })
    .to(iris, { k: 0, turn: '+=.5', duration: 0.34, ease: 'power2.out' }, '+=.05');
  gsap
    .timeline({ delay: 0.32 })
    .to(I, { yPercent: 0, rotation: -2.5, duration: 1.15, ease: 'back.out(1.15)' })
    .to('#dev', { opacity: 0, duration: 2.4, ease: 'power1.inOut' }, 0.55)
    .to('.print-b > *', { opacity: 1, y: 0, duration: 0.7, stagger: 0.07, clearProps: 'transform' }, 1.0);
}
function close() {
  if (!shown) return;
  shown = false;
  const P = $('#print'),
    end = () => {
      P.hidden = true;
      html.classList.remove('showing');
      $('#main').inert = false;
      $('.nav').inert = false;
      lenis?.start();
      $('#go').focus({ preventScroll: true });
    };
  if (!LIVE) {
    end();
    return;
  }
  sound.play('ring');
  const s = bench.s;
  gsap.to('.print-b > *', { opacity: 0, duration: 0.2 });
  gsap.to('#printI', { yPercent: 170, rotation: 12, duration: 0.6, ease: 'power3.in', onComplete: end });
  gsap.to(s, { ...pose(), duration: 1.2, ease: 'swing', delay: 0.25 });
  gsap.to(s.word, { a: 1, duration: 0.6, delay: 0.7 });
  gsap.to('.order > *', { opacity: 1, y: 0, duration: 0.8, stagger: 0.06, delay: 0.5, clearProps: 'transform,opacity' });
}
function keep() {
  $('#printC').toBlob(async blob => {
    if (!blob) return;
    const file = new File([blob], 'oye-1-number-0418.png', { type: 'image/png' });
    if (TOUCH && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    }
    const a = document.createElement('a'),
      u = URL.createObjectURL(blob);
    a.href = u;
    a.download = file.name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 4000);
    $('#printP').textContent = 'Saved. Now go and look at something.';
  }, 'image/png');
}

/* ---------------------------------------------------------------- hands */
const hand = { rz: 0 };
let to = 0;
function hold() {
  const turn = v => gsap.to(hand, { rz: v, duration: 0.6, ease: 'power3.out', overwrite: 'auto' });
  Observer.create({
    target: '#grab',
    type: 'pointer,touch',
    dragMinimum: 3,
    onDrag(o) {
      to += o.deltaX * 0.0085;
      turn(to);
    },
    onDragEnd(o) {
      to += o.velocityX * 0.00055;
      turn(to);
      gsap.delayedCall(2.2, () => {
        const home = Math.round(hand.rz / (Math.PI * 2)) * Math.PI * 2;
        to = home;
        gsap.to(hand, { rz: home, duration: 1.4, ease: 'swing', overwrite: true });
      });
    },
  });
  addEventListener(
    'pointermove',
    e => {
      if (e.pointerType !== 'mouse') return;
      const x = (e.clientX / innerWidth) * 2 - 1,
        y = (e.clientY / innerHeight) * 2 - 1;
      gsap.to(bench.ptr, { x, y, duration: 1.1, ease: 'power2.out', overwrite: true });
      if (shown) gsap.to('#printI', { rotationY: x * 7, rotationX: -y * 5, duration: 0.9, overwrite: 'auto' });
    },
    { passive: true },
  );
}
let guard;
function frame(t, dt) {
  if (!seen) return;
  if (dt) guard(dt);
  const s = bench.s,
    rz = s.rz;
  s.rz += hand.rz;
  bench.render(t);
  s.rz = rz;
}

function controls() {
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
  $('#order').addEventListener('submit', reserve);
  $('#keep').addEventListener('click', keep);
  $('#again').addEventListener('click', close);
  addEventListener('keydown', e => {
    if (!shown) return;
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') {
      const b = [$('#keep'), $('#again')],
        i = b.indexOf(document.activeElement);
      e.preventDefault();
      b[(i + (e.shiftKey ? -1 : 1) + 2) % 2].focus();
    }
  });
  typing();
}
async function start() {
  fin = TEST ? 0 : clamp(parseInt(store.get('oye-finish') ?? '0', 10) || 0, 0, 2);
  mine = TEST ? '' : name.load();
  input.value = mine;
  controls();
  if (!LIVE) {
    swatches(fin);
    return;
  }
  const { Bench } = await import('../gl/bench.js');
  await Promise.all([document.fonts.ready, name.ready(mine)]);
  bench = new Bench($('#gl'), { lite: TOUCH, maxDpr: TOUCH ? 1.75 : 2 });
  bench.lens.accent(EYES[TEST ? 0 : eyeIndex()]);
  bench.lens.forge();
  bench.warm();
  guard = steady(bench, 0.75);
  Object.assign(bench.s, pose(), { ap: 0.9 });
  finish(fin, true);
  await write(mine, true);
  hold();
  smooth();
  ScrollTrigger.create({
    trigger: '#desk',
    start: 'top bottom',
    end: 'bottom top',
    onToggle: t => {
      seen = t.isActive;
    },
  });
  ScrollTrigger.create({
    trigger: '#desk',
    start: 'top top',
    end: 'bottom 60px',
    onToggle: t => {
      html.dataset.tone = t.isActive ? LOOK[fin].tone : 'light';
    },
  });
  pull();
  focusRows($('#deal'));
  let rt;
  addEventListener('resize', () => {
    bench.resize();
    clearTimeout(rt);
    rt = setTimeout(() => {
      if (!shown) Object.assign(bench.s, pose());
    }, 150);
  });
  window.oye = { bench, finish, write, reserve, close, gsap, frame };
  if (!TEST) gsap.ticker.add(frame);
  else frame(1);
  enter(null, tl => {
    const s = bench.s;
    tl.from(s, { d: s.d * 1.6, rz: s.rz - 3.4, rx: -0.2, duration: 1.9, ease: 'expo.out' }, 0)
      .from(s.word, { x: 1.2, duration: 1.4 }, 0.1)
      .from('.order > *', { y: 40, opacity: 0, duration: 0.9, stagger: 0.08, clearProps: 'transform,opacity' }, 0.7);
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
