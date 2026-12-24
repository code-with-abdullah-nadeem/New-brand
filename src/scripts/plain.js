import { gsap, LIVE, smooth, enter } from './core.js';
if (LIVE) {
  smooth();
  window.oye = { gsap };
  enter(null, t => t.from('.plain > *', { y: 40, opacity: 0, duration: 0.9, stagger: 0.07, clearProps: 'transform,opacity' }, 0));
}
