// The page that is not there. The way out is to take the cap off, like with any other camera.
import { Physics2DPlugin } from 'gsap/Physics2DPlugin';
import { gsap, $, LIVE, TEST, sound, enter } from './core.js';
gsap.registerPlugin(Physics2DPlugin);

const cap = $('#lid'),
  pic = $('#view img');
function off() {
  if (cap.disabled) return;
  cap.disabled = true;
  sound.play('shut');
  const say = (el, t) =>
    gsap
      .timeline()
      .to(el, { opacity: 0, filter: 'blur(14px)', duration: 0.25, ease: 'power2.in' })
      .add(() => {
        $(el).textContent = t;
      })
      .to(el, { opacity: 1, filter: 'blur(0px)', duration: 0.7 });
  gsap
    .timeline()
    .to(cap, { scale: 1.06, rotation: -14, duration: 0.18, ease: 'power2.out' })
    .to(cap, {
      physics2D: { velocity: 1050, angle: -62, gravity: 2600 },
      rotation: 260,
      duration: 2.2,
      ease: 'none',
      onComplete: () => {
        cap.hidden = true;
      },
    });
  gsap.fromTo(
    pic,
    { scale: 1.5, filter: 'blur(26px) brightness(2.2)' },
    { scale: 1.02, filter: 'blur(0px) brightness(1)', duration: 2.2, ease: 'power3.out', delay: 0.18 },
  );
  say('#lostH', 'Much better.');
  say('#lostP', 'Still nothing at this address, but look at\u00a0that.');
}
if (LIVE) {
  cap.addEventListener('click', off);
  let x = 0,
    y = 0;
  cap.addEventListener('pointerdown', e => {
    x = e.clientX;
    y = e.clientY;
    cap.setPointerCapture(e.pointerId);
  });
  cap.addEventListener('pointermove', e => {
    if (e.buttons && Math.hypot(e.clientX - x, e.clientY - y) > 14) off();
  });
  addEventListener(
    'pointermove',
    e => {
      if (e.pointerType === 'mouse' && !cap.disabled)
        gsap.to(cap, { rotation: (e.clientX / innerWidth - 0.5) * 16, duration: 0.9, overwrite: 'auto' });
    },
    { passive: true },
  );
  window.oye = { gsap, off };
  enter(
    pic.decode().catch(() => {}),
    tl => {
      tl.from(cap, { scale: 0.7, rotation: -60, duration: 1.3, ease: 'back.out(1.4)' }, 0).from(
        '.lost-t > *',
        { y: 40, opacity: 0, duration: 0.9, stagger: 0.08, clearProps: 'transform,opacity' },
        0.25,
      );
    },
  );
  if (TEST) gsap.set(cap, { rotation: 0 });
}
