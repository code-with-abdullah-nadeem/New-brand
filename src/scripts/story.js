// The story: a word that changes language at the split, a line that draws a thousand years, and a list with most of it crossed out.
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { gsap, ScrollTrigger, $, $$, html, clamp, TOUCH, LIVE, TEST, smooth, enter, pull } from './core.js';
import { ERAS } from '../data/history.js';

gsap.registerPlugin(DrawSVGPlugin);

function name() {
  const box = $('.name-s'),
    s = { m: 0.5, p: 0 };
  const paint = () => box.style.setProperty('--cut', String(clamp(s.m + s.p * (1.02 - s.m), -0.02, 1.02)));
  const go = gsap.quickTo(s, 'm', { duration: 0.9, ease: 'power3.out', onUpdate: paint });
  if (TOUCH) gsap.fromTo(s, { m: 0.24 }, { m: 0.76, duration: 2.8, ease: 'sine.inOut', yoyo: true, repeat: -1, onUpdate: paint });
  else box.addEventListener('pointermove', e => go(e.clientX / innerWidth));
  gsap.to(s, {
    p: 1,
    ease: 'none',
    onUpdate: paint,
    scrollTrigger: { trigger: '#name', start: 'top top', end: 'bottom bottom', scrub: 0.4 },
  });
  paint();
}

/* an odometer that really counts: a wheel only turns while the one below it passes nine */
function odometer(el) {
  const wheels = $$('span i', el).reverse();
  return v => {
    let carry = v % 10;
    wheels.forEach((w, k) => {
      const whole = Math.floor(v / 10 ** k);
      const at = k ? (whole % 10) + clamp(carry - 9) : v % 10;
      carry = at;
      w.style.transform = `translateY(${-(((at % 10) + 10) % 10) * 0.9}em)`;
    });
  };
}
function history() {
  const eras = $$('.era'),
    n = eras.length,
    turn = odometer($('#odo')),
    y = { v: ERAS[0].year };
  turn(y.v);
  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: '#hist', start: 'top top', end: 'bottom bottom', scrub: TOUCH ? 0.5 : 0.35 },
  });
  // one unit per era: most of it standing still and drawing, the rest walking on
  const WALK = 0.34;
  tl.fromTo('#ground', { scaleX: 0 }, { scaleX: 1, duration: 0.3 }, -0.02);
  eras.forEach((e, i) => {
    const paths = $$('.ln:not(.pix):not(.dash)', e),
      pix = $$('.pix', e),
      dash = $$('.dash', e),
      draw = 0.46,
      step = draw / Math.max(1, paths.length);
    const t0 = i ? i - WALK * 0.55 : 0.04;
    gsap.set(paths, { drawSVG: '0%' });
    paths.forEach((p, k) => tl.to(p, { drawSVG: '100%', duration: step * 1.6, ease: 'power1.inOut' }, t0 + k * step));
    if (dash.length) tl.fromTo(dash, { opacity: 0 }, { opacity: 1, duration: 0.12 }, t0 + draw * 0.7);
    if (pix.length)
      tl.fromTo(
        pix,
        { opacity: 0, scale: 0.2, transformOrigin: '50% 50%' },
        { opacity: 1, scale: 1, duration: 0.05, stagger: { each: 0.004, from: 'start' } },
        t0 + draw * 0.62,
      );
    const words = $$('h3,p', e);
    tl.fromTo(
      words,
      { opacity: 0, y: 40 },
      { opacity: 1, y: 0, duration: 0.14, stagger: 0.03, ease: 'power2.out' },
      i ? i - 0.06 : 0.02,
    );
    if (i < n - 1) {
      tl.to(words, { opacity: 0, duration: 0.1 }, i + 1 - WALK);
      tl.to('#eras', { xPercent: (-100 / n) * (i + 1), duration: WALK, ease: 'power2.inOut' }, i + 1 - WALK);
      tl.to(y, { v: ERAS[i + 1].year, duration: WALK * 1.05, ease: 'power2.inOut', onUpdate: () => turn(y.v) }, i + 1 - WALK);
    }
  });
  // now: the phones go down one by one, and the last one becomes the mark
  const last = eras[n - 1],
    T = n - 1 + 0.56,
    others = $$('.ln:not(#last):not(#arm)', last);
  tl.to(others, { y: 420, opacity: 0, duration: 0.18, stagger: 0.025, ease: 'power2.in' }, T)
    .to($('#arm'), { drawSVG: '0%', duration: 0.12 }, T + 0.1)
    .to([$$('h3,p', last), '#odo'], { opacity: 0, duration: 0.12 }, T + 0.06)
    .to('#ground', { scaleX: 0, transformOrigin: '100% 50%', duration: 0.2 }, T + 0.06);
  gsap.set('#mRing,#mBar', { drawSVG: '50% 50%' });
  tl.set('#markBig', { opacity: 1 }, T + 0.2)
    .to($('#last'), { opacity: 0, scale: 1.6, transformOrigin: '50% 50%', duration: 0.12, ease: 'power2.in' }, T + 0.18)
    .to('#mRing', { drawSVG: '0% 100%', duration: 0.2, ease: 'power2.inOut' }, T + 0.22)
    .to('#mBar', { drawSVG: '0% 100%', duration: 0.12, ease: 'power2.out' }, T + 0.38);
  tl.to({}, { duration: 0.06 }, n - 0.06 + 0.06);
  return tl;
}
function strike() {
  $$('.cutout li').forEach(li => {
    const keep = li.classList.contains('keep');
    gsap.fromTo(
      $('path', li),
      { drawSVG: '0%' },
      {
        drawSVG: '100%',
        duration: keep ? 1.5 : 0.55,
        ease: 'power2.inOut',
        scrollTrigger: { trigger: li, start: keep ? 'top 66%' : 'top 58%', toggleActions: 'play none none reverse' },
      },
    );
    if (!keep)
      gsap.to($('s', li), {
        color: '#a9b3b0',
        duration: 0.5,
        scrollTrigger: { trigger: li, start: 'top 58%', toggleActions: 'play none none reverse' },
      });
  });
}
async function start() {
  if (!LIVE) return;
  await document.fonts.ready;
  smooth();
  name();
  const tl = history();
  strike();
  pull();
  for (const s of $$('[data-tone]', $('#main')))
    ScrollTrigger.create({
      trigger: s,
      start: 'top 60px',
      end: 'bottom 60px',
      onToggle: t => {
        if (t.isActive) html.dataset.tone = s.dataset.tone;
      },
    });
  ScrollTrigger.create({
    trigger: '.next',
    start: 'top 60px',
    onToggle: t => {
      if (t.isActive) html.dataset.tone = 'light';
    },
  });
  window.oye = { gsap, ScrollTrigger, tl };
  enter(null, t => {
    t.from('.half b', { scale: 1.5, duration: 1.4, ease: 'expo.out' }, 0).from(
      '.half p',
      { opacity: 0, y: 24, duration: 0.8 },
      0.6,
    );
  });
}
start();
