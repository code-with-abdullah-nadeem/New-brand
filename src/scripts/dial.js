// The aperture ring. On the home page it shows how far you are; elsewhere it is a real control.
import { Observer } from 'gsap/Observer';
import { gsap, clamp, sound, TEST } from './core.js';
gsap.registerPlugin(Observer);

const STEP = 17,
  R = 150; // degrees between stops, radius of the drum
export const STOPS = ['22', '16', '11', '8', '5.6', '4', '2.8', '2', '1.4', '0.95'];

export class Dial {
  /** @param {HTMLElement} el @param {{ value?: number, onChange?: (v:number)=>void, label?: string }} o value runs from 0 (f/22) to 9 (f/0.95) */
  constructor(el, { value = 0, onChange = null, label = 'Aperture' } = {}) {
    this.el = el;
    this.drum = el.querySelector('.dial-drum');
    this.mark = el.querySelector('.dial-mark');
    this.stop = -1;
    this.onChange = onChange;
    this.build();
    this.set(value);
    if (!onChange) return;
    Object.entries({
      role: 'slider',
      tabindex: 0,
      'aria-label': label,
      'aria-valuemin': 0,
      'aria-valuemax': STOPS.length - 1,
    }).forEach(([k, v]) => el.setAttribute(k, v));
    el.removeAttribute('aria-hidden');
    let x0 = 0,
      v0 = 0;
    Observer.create({
      target: el,
      type: 'pointer,touch',
      preventDefault: true,
      onPress: s => {
        x0 = s.x;
        v0 = this.v;
        this.tween?.kill();
      },
      onDrag: s => this.move(v0 - (s.x - x0) / 42),
      onRelease: () => this.settle(),
    });
    el.addEventListener('keydown', e => {
      const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (d) {
        e.preventDefault();
        e.stopPropagation();
        this.to(Math.round(this.v) + d);
      }
    });
  }
  build() {
    const put = (tag, deg, text) => {
      const b = document.createElement(tag);
      if (text) b.textContent = text;
      b.style.transform = `rotateY(${deg}deg) translateZ(${R}px)`;
      this.drum.append(b);
    };
    STOPS.forEach((s, i) => {
      put('b', i * STEP, s);
      if (i < STOPS.length - 1) for (let k = 1; k < 4; k++) put('s', (i + k / 4) * STEP);
    });
    for (let k = 1; k < 18; k++) {
      put('s', (-k / 4) * STEP);
      put('s', (STOPS.length - 1 + k / 4) * STEP);
    }
  }
  get f() {
    return STOPS[Math.round(clamp(this.v, 0, 9))];
  }
  set(v) {
    this.v = v;
    this.drum.style.transform = `translateZ(${-R}px) rotateY(${-v * STEP}deg)`;
    const n = Math.round(clamp(v, 0, 9));
    if (n === this.stop) return;
    if (this.stop >= 0 && !TEST) {
      sound.play('tick');
      gsap.fromTo(this.mark, { scale: 1.9 }, { scale: 1, duration: 0.5 });
    }
    this.stop = n;
    if (this.onChange) {
      this.el.setAttribute('aria-valuenow', n);
      this.el.setAttribute('aria-valuetext', `f/${STOPS[n]}`);
    }
  }
  move(v) {
    v = clamp(v, 0, 9);
    this.set(v);
    this.onChange?.(v);
  }
  to(v, duration = 0.5) {
    this.tween?.kill();
    const o = { v: this.v };
    this.tween = gsap.to(o, { v: clamp(v, 0, 9), duration, onUpdate: () => this.move(o.v) });
    return this.tween;
  }
  settle() {
    this.to(Math.round(this.v), 0.35);
  }
}
