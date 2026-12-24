import * as THREE from 'three';
import { Photo } from './photo.js';

const texture = src => {
  const t = new THREE.Texture(src);
  t.colorSpace = THREE.NoColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
};

/** One photo with its depth, seen through the eyepiece: look around, refocus, stop down. GSAP moves `s`. */
export class View {
  constructor(canvas, { lite = false, maxDpr = 2 } = {}) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance' });
    this.r.setClearColor(0x000000, 1);
    this.dpr = Math.min(devicePixelRatio || 1, maxDpr);
    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.photo = new Photo(null, null, lite ? 30 : 42);
    this.scene.add(this.photo.mesh);
    this.s = { x: 0, y: 0, zoom: 1.16, focus: 0.3, aper: 1, eye: 9, gain: 1, par: 1, a: 1 };
    this.w = 0;
    this.ar = 1.5;
    this.resize();
  }
  resize() {
    const c = this.r.domElement,
      w = c.clientWidth || innerWidth,
      h = c.clientHeight || innerHeight;
    if (w === this.w && h === this.h && this.pd === this.dpr) return;
    this.w = w;
    this.h = h;
    this.pd = this.dpr;
    this.r.setPixelRatio(this.dpr);
    this.r.setSize(w, h, false);
    this.photo.u.uRes.value.set(w * this.dpr, h * this.dpr);
  }
  /** @param {{ image: CanvasImageSource, depth: HTMLImageElement }} p */
  show(p) {
    const u = this.photo.u;
    p.t ||= texture(p.image);
    p.d ||= texture(p.depth);
    u.tP.value = p.t;
    u.tD.value = p.d;
    this.ar = p.image.width / p.image.height;
    if (!p.px) {
      const c = document.createElement('canvas');
      c.width = 180;
      c.height = Math.round(180 / this.ar);
      const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(p.depth, 0, 0, c.width, c.height);
      p.px = { w: c.width, h: c.height, d: x.getImageData(0, 0, c.width, c.height).data };
    }
    this.px = p.px;
  }
  frac() {
    const A = this.w / this.h,
      z = this.s.zoom;
    return A > this.ar ? [1 / z, this.ar / A / z] : [A / this.ar / z, 1 / z];
  }
  /** depth under a point of the canvas, in the shader's own scale: 0 far, 1 near */
  depth(x, y) {
    const [fx, fy] = this.frac(),
      u = this.photo.u.uShift.value,
      tx = (x / this.w - 0.5) * fx + 0.5 + u.x,
      ty = (y / this.h - 0.5) * fy + 0.5 - u.y,
      q = this.px,
      c = (v, n) => Math.min(n - 1, Math.max(0, Math.round(v * (n - 1))));
    const d = q.d[(c(ty, q.h) * q.w + c(tx, q.w)) * 4] / 255;
    return Math.max(0.004, d * d);
  }
  render(t) {
    const s = this.s,
      u = this.photo.u,
      [fx, fy] = this.frac(),
      mx = (1 - fx) / 2,
      my = (1 - fy) / 2;
    u.uFrac.value.set(fx, fy);
    u.uShift.value.set(s.x * mx, s.y * my);
    u.uPar.value.set(s.x * 0.03 * s.par, s.y * 0.026 * s.par * this.ar);
    u.uFocus.value = s.focus;
    u.uAper.value = s.aper;
    u.uEye.value = s.eye;
    u.uAlpha.value = s.a;
    u.uGain.value = s.gain;
    u.uTime.value = t;
    this.r.render(this.scene, this.cam);
  }
}
