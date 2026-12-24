// How you look through the camera, on any page that has a viewfinder: move to look around, tap to focus, wheel to turn the focus ring.
import { Observer } from 'gsap/Observer';
import { gsap, $, clamp, TOUCH, TEST, sound, steady, picture } from './core.js';
import { View } from '../gl/view.js';
import { PHOTOS } from '../data/photos.js';
gsap.registerPlugin(Observer);

const small = TOUCH && Math.min(screen.width, screen.height) < 700,
  cache = new Map();
/** a photo and its depth, fetched once */
export const develop = i => {
  const id = PHOTOS[i].id;
  if (!cache.has(id))
    cache.set(
      id,
      Promise.all([picture(id, small ? 1280 : 4096), picture(`${id}_d`)]).then(([image, depth]) => ({ image, depth })),
    );
  return cache.get(id);
};
/** dial position to blur: nothing at f/22, a lot at f/0.95 */
export const blur = v => 1.45 * Math.pow(clamp(v / 9), 1.5);

export class Finder {
  constructor(canvas, target, bracket) {
    this.view = new View(canvas, { lite: TOUCH, maxDpr: 1.5 });
    this.s = this.view.s;
    this.pos = { x: 0, y: 0 };
    this.to = { x: 0, y: 0 };
    this.af = bracket;
    this.guard = steady(this.view);
    this.on = true;
    this.hands(target);
  }
  aim(x, y, d = 0.9) {
    this.to.x = clamp(x, -1, 1);
    this.to.y = clamp(y, -1, 1);
    gsap.to(this.pos, { x: this.to.x, y: this.to.y, duration: d, ease: 'power3.out', overwrite: true });
  }
  focus(x, y) {
    const d = this.view.depth(x, y),
      a = this.af;
    a.classList.remove('ok');
    gsap.killTweensOf(a);
    gsap.set(a, { x, y });
    gsap
      .timeline()
      .fromTo(a, { opacity: 0, scale: 1.6 }, { opacity: 1, scale: 1, duration: 0.35 })
      .add(() => {
        a.classList.add('ok');
        sound.play('focus');
      }, 0.3)
      .to(a, { opacity: 0, duration: 0.5 }, '+=.7');
    gsap.to(this.s, { focus: d, duration: 0.8, ease: 'back.out(1.15)', overwrite: 'auto' });
  }
  show(photo, start) {
    this.view.show(photo);
    Object.assign(this.s, { focus: 0.02, x: 0, y: 0 });
    this.pos.x = this.pos.y = this.to.x = this.to.y = 0;
    gsap.to(this.s, { focus: start, duration: 1.4, delay: 0.5, ease: 'back.out(1.2)', overwrite: 'auto' });
  }
  hands(target) {
    const v = this.view,
      s = this.s;
    let moved = 0;
    Observer.create({
      target,
      type: 'touch',
      preventDefault: true,
      onPress: () => {
        moved = 0;
        Object.assign(this.to, this.pos);
      },
      onDrag: o => {
        moved += Math.abs(o.deltaX) + Math.abs(o.deltaY);
        this.aim(this.to.x - o.deltaX / (v.w * 0.32), this.to.y + o.deltaY / (v.h * 0.32), 0.5);
      },
      onRelease: o => {
        if (moved < 10) this.focus(o.x, o.y);
      },
    });
    Observer.create({
      target,
      type: 'wheel',
      preventDefault: true,
      onChangeY: o => gsap.to(s, { focus: clamp(s.focus + o.deltaY * 0.0009, 0.004, 1), duration: 0.3, overwrite: 'auto' }),
    });
    addEventListener(
      'pointermove',
      e => {
        if (this.on && e.pointerType === 'mouse')
          this.aim((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2, 1.2);
      },
      { passive: true },
    );
    target.addEventListener('click', e => {
      if (e.detail === 0) this.focus(v.w / 2, v.h / 2);
      else if (!TOUCH) this.focus(e.clientX, e.clientY);
    });
    addEventListener('keydown', e => {
      const d = { ArrowLeft: [-0.3, 0], ArrowRight: [0.3, 0], ArrowUp: [0, 0.3], ArrowDown: [0, -0.3] }[e.key],
        el = document.activeElement;
      if (d && this.on && (el === target || el === document.body)) {
        e.preventDefault();
        this.aim(this.to.x + d[0], this.to.y + d[1]);
      }
    });
    addEventListener('resize', () => v.resize());
  }
  frame(t, dt) {
    if (!this.on) return;
    if (dt) this.guard(dt);
    const s = this.s,
      k = TEST ? 0 : 1; // nobody holds a camera perfectly still
    s.x = clamp(this.pos.x + k * (Math.sin(t * 0.7) * 0.035 + Math.sin(t * 1.9) * 0.012), -1, 1);
    s.y = clamp(this.pos.y + k * Math.sin(t * 0.9 + 1) * 0.045, -1, 1);
    this.view.render(t);
  }
}
