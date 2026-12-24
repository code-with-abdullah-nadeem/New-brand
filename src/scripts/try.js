// Look through the camera: one screen, one ring, one button, thirty six frames a day.
import { gsap, $, clamp, TOUCH, LIVE, TEST, sound, enter, cut, iris } from './core.js';
import { Dial, STOPS } from './dial.js';
import { Finder, develop, blur } from './finder.js';
import { PHOTOS } from '../data/photos.js';
import * as roll from './roll.js';

let finder,
  view,
  dial,
  at = 0,
  n = 0,
  busy = false;
const EYE = () => (view.w > view.h ? 0.9 : 1.12);

function go(i, d) {
  at = i;
  const p = PHOTOS[i];
  finder.show(d, p.f);
  $('#where').textContent = `${p.place}, ${p.time}`;
  dial.set(STOPS.indexOf(p.stop));
  view.s.aper = blur(dial.v);
  develop((i + 1) % PHOTOS.length);
}
function say(text, hold = 1.3) {
  const s = $('#say');
  s.textContent = text;
  gsap.killTweensOf(s);
  gsap
    .timeline()
    .fromTo(s, { opacity: 0, filter: 'blur(14px)' }, { opacity: 1, filter: 'blur(0px)', duration: 0.5 })
    .to(s, { opacity: 0, filter: 'blur(14px)', duration: 0.5, ease: 'power2.in' }, `+=${hold}`);
}
function count(first) {
  n = roll.left();
  const b = $('#left b');
  if (first) b.textContent = n;
  else
    gsap
      .timeline()
      .to(b, { yPercent: -60, opacity: 0, duration: 0.16, ease: 'power2.in' })
      .add(() => {
        b.textContent = n;
      })
      .fromTo(b, { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.4 });
  $('#mine').hidden = roll.load().length < 1;
}
function press() {
  if (busy) return;
  const s = view.s;
  gsap
    .timeline()
    .to('#shoot i', { scale: 0.88, duration: 0.06, ease: 'power2.in' })
    .to('#shoot i', { scale: 1, duration: 0.7, ease: 'elastic.out(1.1,.4)' });
  if (roll.left() < 1) {
    say('That was all 36. Put it down and look.');
    gsap.fromTo('#shoot', { x: 0 }, { keyframes: { x: [0, -8, 7, -4, 2, 0] }, duration: 0.4, ease: 'none' });
    return;
  }
  busy = true;
  sound.play('shut');
  const kept = roll.add({ p: PHOTOS[at].id, x: s.x, y: s.y, z: s.zoom, f: s.focus, a: s.aper }),
    first = roll.load().length === 1;
  iris.dim = 1;
  gsap
    .timeline({
      onUpdate: iris.draw,
      onComplete() {
        busy = false;
      },
    })
    .to(iris, { k: 1, turn: '+=.5', duration: 0.085, ease: 'power2.in' })
    .to(iris, { k: 0, turn: '+=.5', duration: 0.26, ease: 'power2.out' }, '+=.03');
  count();
  if (!kept) say('Your browser keeps nothing, so this one is only for you.');
  else if (first) say('Kept. You see it tomorrow at 7.', 1.9);
  else if (n === 0) say('Last one. Tomorrow at 7.');
  else if (n % 6 === 0) say(['Lovely light.', 'Slowly.', 'Look first.', 'Again?', 'Good eye.'][(n / 6) % 5]);
}
const elsewhere = () => {
  if (busy) return;
  const i = (at + 1) % PHOTOS.length;
  develop(i).then(d => cut(() => go(i, d)));
};

function hands() {
  addEventListener('keydown', e => {
    const el = document.activeElement;
    if (e.key === ' ' && (!el || el === document.body || el.id === 'aim')) {
      e.preventDefault();
      press();
    }
  });
  $('#shoot').addEventListener('click', press);
  $('#else').addEventListener('click', e => {
    if (e.detail) e.currentTarget.blur();
    elsewhere();
  }); // after a click, space goes back to being the shutter
}

async function start() {
  if (!LIVE) return;
  const asked = PHOTOS.findIndex(p => p.id === new URLSearchParams(location.search).get('at')),
    first = asked < 0 ? 0 : asked,
    d = await develop(first);
  finder = new Finder($('#gl'), $('#aim'), $('#af'));
  view = finder.view;
  dial = new Dial($('#dial'), {
    value: 9,
    label: 'Aperture',
    onChange: v => gsap.to(view.s, { aper: blur(v), duration: 0.25, overwrite: 'auto' }),
  });
  go(first, d);
  count(true);
  hands();
  addEventListener('resize', () => {
    view.s.eye = EYE();
  });
  window.oye = { finder, view, press, go, develop, roll, gsap };
  finder.frame(1);
  if (!TEST) gsap.ticker.add((t, dt) => finder.frame(t, dt));
  view.s.eye = EYE();
  enter(null, tl => {
    tl.fromTo(view.s, { eye: 0.05, zoom: 1.7 }, { eye: EYE(), zoom: 1.16, duration: 2.1, ease: 'power3.inOut' }, 0)
      .from('.marks i', { opacity: 0, scale: 2.4, duration: 0.8, stagger: 0.05 }, 1.3)
      .from(
        '.try-i,.try-b,.try .shoot,.try .dial',
        { y: 40, opacity: 0, duration: 0.9, stagger: 0.07, clearProps: 'transform,opacity' },
        1.25,
      )
      .add(() => {
        if (roll.load().length === 0) say(TOUCH ? 'Tap to focus. Press the button.' : 'Click to focus. Space to press.', 2);
      }, 2.0);
  });
}
start().catch(e => {
  console.warn(e);
  try {
    sessionStorage.setItem('oye-still', '1');
    location.reload();
  } catch {
    document.documentElement.classList.replace('boot', 'calm');
  }
});
