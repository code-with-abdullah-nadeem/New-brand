// Help: one word in, the right answers come into focus. And a manual you do instead of read.
import { Flip } from 'gsap/Flip';
import { Observer } from 'gsap/Observer';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { gsap, ScrollTrigger, $, $$, html, clamp, LIVE, TEST, sound, smooth, lenis, enter, pull, focusRows } from './core.js';
import { STOPS } from './dial.js';

gsap.registerPlugin(Flip, Observer, DrawSVGPlugin);
let later;
const settle = () => {
  clearTimeout(later);
  later = setTimeout(() => ScrollTrigger.refresh(), 200);
};

/* ---------------------------------------------------------------- search. No pattern is ever built from what somebody types. */
const plain = s =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replaceAll('ø', 'o');
const words = s =>
  plain(s)
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
const SMALL = new Set(
  'a an and are be can did do does for have how i in is it its me my of on or so that the there this to what when where which who why will with you your'.split(
    ' ',
  ),
);
const items = $$('.qa li').map(li => ({
  li,
  words: [...new Set(words(`${$('summary', li).textContent} ${$('.a', li).textContent} ${li.dataset.k}`))],
}));
const box = $('#qa'),
  input = $('#q'),
  TOTAL = items.length;
let now = '';
function find(text) {
  const all = words(text.slice(0, 40)).slice(0, 6),
    ask = all.filter(w => !SMALL.has(w));
  const use = ask.length ? ask : all;
  return new Set(
    items.filter(r => use.every(w => r.words.some(t => t.startsWith(w) || (t.length > 3 && w.startsWith(t))))).map(r => r.li),
  );
}
const pen = document.createElement('canvas').getContext('2d');
function fit(text) {
  // long questions shrink until they fit the line, like the display of a calculator
  const line = $('.ask-i'),
    px = parseFloat(getComputedStyle(line).fontSize),
    room = line.clientWidth - (text ? 84 : 0);
  pen.font = '400 100px "Bebas Neue"';
  const w = (pen.measureText(text).width / 100) * px * 1.01;
  input.style.setProperty('--fit', String(clamp(room / Math.max(1, w), 0.3, 1)));
}
function show(text) {
  fit(text);
  const key = text.trim();
  $('.ask-i').classList.toggle('has', !!text);
  $('#askX').hidden = !text;
  if (key === now) return;
  now = key;
  const hit = find(key),
    n = key ? hit.size : TOTAL;
  $('#askN').textContent = n === 0 ? 'Nothing in focus.' : `${n} answer${n === 1 ? '' : 's'}.`;
  $('#hints').hidden = !!key && n > 0;
  const set = () => {
    items.forEach(r => {
      r.li.hidden = !!key && !hit.has(r.li);
    });
    $$('.qa-g').forEach(g => {
      g.hidden = !$$('li', g).some(l => !l.hidden);
    });
  };
  if (!LIVE) {
    set();
    return;
  }
  const all = $$('.qa-g,.qa li'),
    was = Flip.getState(all),
    h0 = box.offsetHeight;
  gsap.killTweensOf(box);
  gsap.set(box, { clearProps: 'height' });
  set();
  const h1 = box.offsetHeight;
  Flip.from(was, {
    duration: 0.6,
    ease: 'oye',
    nested: true,
    absolute: '.qa li',
    onEnter: e =>
      gsap.fromTo(
        e,
        { opacity: 0, filter: 'blur(14px)' },
        { opacity: 1, filter: 'blur(0px)', duration: 0.5, clearProps: 'filter,opacity' },
      ),
    onLeave: e =>
      gsap.fromTo(
        e,
        { opacity: 1, filter: 'blur(0px)' },
        { opacity: 0, filter: 'blur(14px)', duration: 0.32, clearProps: 'filter,opacity' },
      ),
  });
  gsap.fromTo(box, { height: h0 }, { height: h1, duration: 0.6, clearProps: 'height', onComplete: settle });
  if (key && n === 1) {
    const d = $('details', [...hit][0]);
    if (!d.open)
      gsap.delayedCall(0.35, () => {
        if (now === key) flap(d, true);
      });
  }
}
function flap(d, on = !d.open) {
  // an answer opens from the middle, like a lid
  const a = $('.a', d);
  if (!LIVE) {
    d.open = on;
    return;
  }
  gsap.killTweensOf(a);
  d.classList.toggle('closing', !on);
  sound.play('tap', on ? 1.2 : 0.9);
  if (on) {
    d.open = true;
    gsap.fromTo(
      a,
      { height: 0, clipPath: 'inset(50% 0% 50% 0%)' },
      { height: 'auto', clipPath: 'inset(0% 0% 0% 0%)', duration: 0.7, clearProps: 'height,clipPath', onComplete: settle },
    );
  } else
    gsap.to(a, {
      height: 0,
      clipPath: 'inset(50% 0% 50% 0%)',
      duration: 0.42,
      ease: 'power3.inOut',
      onComplete() {
        d.open = false;
        d.classList.remove('closing');
        gsap.set(a, { clearProps: 'height,clipPath' });
        settle();
      },
    });
}
function search() {
  let t;
  input.addEventListener('input', () => {
    clearTimeout(t);
    $('.ask-i').classList.toggle('has', !!input.value);
    $('#askX').hidden = !input.value;
    fit(input.value);
    sound.play('tick');
    t = setTimeout(() => show(input.value), 140);
  });
  const to = v => {
    input.value = v;
    show(v);
  };
  $('#askX').addEventListener('click', () => {
    to('');
    input.focus();
  });
  $$('[data-hint]').forEach(b =>
    b.addEventListener('click', () => {
      to(b.dataset.hint);
      down();
    }),
  );
  const down = () => {
    const y = box.getBoundingClientRect().top + scrollY - 72;
    if (lenis) lenis.scrollTo(y);
    else scrollTo(0, y);
  };
  $('#askF').addEventListener('submit', e => {
    e.preventDefault();
    show(input.value);
    if (now && find(now).size) {
      input.blur();
      down();
    }
  });
  input.addEventListener('keydown', e => {
    if (e.key === 'Escape' && input.value) {
      e.preventDefault();
      to('');
    }
  });
  $$('.qa summary').forEach(s =>
    s.addEventListener('click', e => {
      if (!LIVE) return;
      e.preventDefault();
      const d = s.parentElement;
      flap(d, !d.open || d.classList.contains('closing'));
    }),
  );
  addEventListener('resize', () => fit(input.value));
  const asked = items.find(r => `#${r.li.id}` === location.hash);
  if (asked) $('details', asked.li).open = true;
}

/* ---------------------------------------------------------------- the manual */
const did = new Set();
function done(k) {
  if (did.has(k)) return;
  did.add(k);
  const li = $(`[data-step=${k}]`);
  li.classList.add('did');
  sound.play('focus');
  if (LIVE) gsap.fromTo($('.tk path', li), { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.5, ease: 'power2.inOut' });
  const p = $('#manP'),
    t = did.size === 3 ? 'That was all of it. You have read the manual.' : did.size === 2 ? 'One more.' : 'Two more.';
  if (!LIVE) {
    p.textContent = t;
    return;
  }
  gsap
    .timeline()
    .to(p, { opacity: 0, filter: 'blur(10px)', duration: 0.2, ease: 'power2.in' })
    .add(() => {
      p.textContent = t;
    })
    .to(p, { opacity: 1, filter: 'blur(0px)', duration: 0.5 });
}
function manual() {
  const ball = $('#ball'),
    qx = gsap.quickTo(ball, 'x', { duration: 0.5, ease: 'power3.out' }),
    qy = gsap.quickTo(ball, 'y', { duration: 0.5, ease: 'power3.out' }),
    look = $('#mLook');
  addEventListener(
    'pointermove',
    e => {
      const r = look.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      const x = e.clientX - r.left - r.width / 2,
        y = e.clientY - r.top - r.height / 2,
        l = Math.hypot(x, y) || 1,
        k = Math.min(1, l / 260);
      qx((x / l) * 62 * k);
      qy((y / l) * 26 * k);
    },
    { passive: true },
  );
  const blink = () =>
    gsap
      .timeline()
      .to('#lid', { scaleY: 0.04, transformOrigin: '50% 50%', duration: 0.11, ease: 'power2.in' })
      .to('#lid', { scaleY: 1, duration: 0.5, ease: 'elastic.out(1,.6)' });
  look.addEventListener('click', () => {
    blink();
    done('look');
  });

  const turn = $('#mTurn'),
    paths = $$('#bladesG path'),
    ring = $('#ringG'),
    v = { v: 4 };
  let was = 0,
    last = 4,
    travelled = 0;
  const draw = () => {
    const A = 12 + 128 * Math.pow(v.v / 9, 0.85),
      R = 150,
      off = (1 - v.v / 9) * 1.1,
      pt = k => {
        const a = (k / 11) * Math.PI * 2 + off;
        return [Math.cos(a) * A, Math.sin(a) * A];
      };
    paths.forEach((p, i) => {
      const [x, y] = pt(i),
        [u, w] = pt(i + 1),
        l = Math.hypot(u - x, w - y),
        dx = (u - x) / l,
        dy = (w - y) / l,
        b = x * dx + y * dy,
        t = -b + Math.sqrt(b * b - A * A + R * R);
      p.setAttribute('d', `M${x.toFixed(1)} ${y.toFixed(1)}L${(x + dx * t).toFixed(1)} ${(y + dy * t).toFixed(1)}`);
    });
    gsap.set(ring, { rotation: (v.v - 4) * 24, svgOrigin: '0 0' });
    const n = Math.round(v.v);
    if (n !== last) {
      last = n;
      sound.play('tick');
      turn.setAttribute('aria-valuenow', n);
      turn.setAttribute('aria-valuetext', `f/${STOPS[n]}`);
    }
  };
  const move = n => {
    n = clamp(n, 0, 9);
    travelled += Math.abs(n - v.v);
    v.v = n;
    draw();
    if (travelled > 3) done('turn');
  };
  const angle = s => {
    const r = turn.getBoundingClientRect();
    return Math.atan2(s.y - r.top - r.height / 2, s.x - r.left - r.width / 2);
  };
  Observer.create({
    target: turn,
    type: 'pointer,touch',
    onPress: s => {
      gsap.killTweensOf(v);
      was = angle(s);
    },
    onDrag: s => {
      const a = angle(s);
      let d = a - was;
      if (d > Math.PI) d -= Math.PI * 2;
      if (d < -Math.PI) d += Math.PI * 2;
      was = a;
      move(v.v + (d * 57.3) / 24);
    },
    onRelease: () => gsap.to(v, { v: Math.round(v.v), duration: 0.3, onUpdate: draw }),
  });
  turn.addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (d) {
      e.preventDefault();
      move(Math.round(v.v) + d);
    }
  });

  gsap.set('#rays path', { drawSVG: '0%', opacity: 0 });
  $('#mPress').addEventListener('click', () => {
    sound.play('shut');
    done('press');
    gsap.fromTo('#flash', { opacity: 0.85 }, { opacity: 0, duration: 0.7, ease: 'power2.out', overwrite: true });
    gsap
      .timeline()
      .to('#mCap', { scale: 0.88, transformOrigin: '50% 50%', duration: 0.06 })
      .to('#mCap', { scale: 1, duration: 0.7, ease: 'elastic.out(1.1,.4)' });
    gsap.fromTo(
      '#rays path',
      { drawSVG: '0% 0%', opacity: 1 },
      {
        keyframes: [
          { drawSVG: '0% 100%', duration: 0.16, ease: 'power2.out' },
          { drawSVG: '100% 100%', duration: 0.34, ease: 'power2.in' },
          { opacity: 0, duration: 0.01 },
        ],
        overwrite: true,
      },
    );
  });
  // it introduces itself once: draws, blinks, opens
  if (TEST) return;
  const st = { trigger: '.man-l', start: 'top 72%', once: true };
  gsap.from('#lid .s,#ringG .s,#mPress .s:not(#rays *)', {
    drawSVG: '0%',
    duration: 1.4,
    ease: 'power2.inOut',
    stagger: 0.05,
    scrollTrigger: st,
  });
  gsap.fromTo(v, { v: 0 }, { v: 4, duration: 1.6, ease: 'power2.inOut', onUpdate: draw, scrollTrigger: { ...st } });
  ScrollTrigger.create({ ...st, onEnter: () => gsap.delayedCall(1.7, blink) });
}

async function start() {
  search();
  if (!LIVE) {
    ['look', 'press'].forEach(k => $(k === 'look' ? '#mLook' : '#mPress').addEventListener('click', () => done(k)));
    return;
  }
  await document.fonts.ready;
  smooth();
  manual();
  pull();
  focusRows($('#care'));
  for (const s of $$('#main > section'))
    ScrollTrigger.create({
      trigger: s,
      start: 'top 60px',
      end: 'bottom 60px',
      onToggle: t => {
        if (t.isActive) html.dataset.tone = s.dataset.tone || 'light';
      },
    });
  window.oye = { gsap, ScrollTrigger, show, flap, done };
  enter(null, t => {
    t.from('.ask-f h1', { yPercent: 60, opacity: 0, duration: 1.2, ease: 'expo.out' }, 0)
      .from('.ask-i', { scaleX: 0, transformOrigin: '0 50%', duration: 1.2, ease: 'expo.out' }, 0.1)
      .from('.ask-n', { opacity: 0, y: 20 }, 0.6);
    if (location.hash) {
      const el = document.getElementById(location.hash.slice(1));
      if (el)
        t.add(() => {
          const y = el.getBoundingClientRect().top + scrollY - 90;
          lenis ? lenis.scrollTo(y, { immediate: true }) : scrollTo(0, y);
        }, 0);
    }
  });
}
start();
