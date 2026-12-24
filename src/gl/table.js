import * as THREE from 'three';
import { Sheet, FRAMES } from './sheet.js';

const vert = /* glsl */ `void main(){ gl_Position = vec4(position.xy, 0., 1.); }`;
const frag = /* glsl */ `precision highp float; uniform sampler2D tL; uniform vec2 uC; uniform float uR, uA; out vec4 o;
void main(){
  vec2 p = (gl_FragCoord.xy - uC) / uR; float r = length(p); if (r > 1.13) discard; float px = 1.5 / uR;
  vec2 q = p * (1. - .16 * r * r); float ca = .012 * smoothstep(.55, 1., r);           // bends towards the rim, and splits colour there
  vec3 c = vec3(texture(tL, q * (1. + ca) * .5 + .5).r, texture(tL, q * .5 + .5).g, texture(tL, q * (1. - ca) * .5 + .5).b);
  c *= 1. - .55 * smoothstep(.80, 1., r); c += vec3(.85, .95, 1.) * .16 * smoothstep(.10, 0., abs(length(p - vec2(-.10, -.12)) - .86)) * smoothstep(.2, .9, dot(normalize(p + 1e-4), normalize(vec2(-.7, .7))));
  float ring = smoothstep(1. - px, 1. + px, r); vec3 metal = mix(vec3(.02), vec3(.34, .37, .38), pow(.5 + .5 * dot(p / max(r, 1e-3), normalize(vec2(-.6, .8))), 3.)); c = mix(c, metal, ring);
  float a = smoothstep(1.12 + px, 1.12 - px, r) * uA; o = vec4(c * a, a);
}`;

/** The contact sheet on a light table, with a loupe that follows the pointer. */
export class Table {
  constructor(canvas, tex, { lite = false, maxDpr = 2 } = {}) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.r.autoClear = false;
    this.dpr = Math.min(devicePixelRatio || 1, maxDpr);
    this.sheet = new Sheet(tex, lite);
    this.s = { x: 0, y: 0, d: 42, tilt: 0.2, turn: -0.06 };
    this.ptr = { x: 0, y: 0 };
    this.loupe = { x: 0, y: 0, a: 0, r: 118, zoom: 2.5 };
    this.cam2 = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
    this.over = new THREE.Scene();
    this.ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.ray = new THREE.Raycaster();
    this.plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    this.v = new THREE.Vector3();
    this.n = new THREE.Vector2();
    this.u = { tL: { value: null }, uC: { value: new THREE.Vector2() }, uR: { value: 1 }, uA: { value: 0 } };
    this.over.add(
      new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({
          glslVersion: THREE.GLSL3,
          vertexShader: vert,
          fragmentShader: frag,
          uniforms: this.u,
          transparent: true,
          depthTest: false,
          depthWrite: false,
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneMinusSrcAlphaFactor,
        }),
      ),
    );
    this.over.children[0].frustumCulled = false;
    this.w = 0;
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
    this.sig = '';
    this.r.setPixelRatio(this.dpr);
    this.r.setSize(w, h, false);
    this.aspect = w / h;
    this.tall = w / h < 0.8 || (innerWidth < 900 && innerHeight > 500);
    const n = Math.floor(this.loupe.r * 2 * this.dpr);
    this.u.tL.value?.dispose();
    this.u.tL.value = new THREE.FramebufferTexture(n, n);
    this.u.tL.value.minFilter = this.u.tL.value.magFilter = THREE.LinearFilter;
    this.side = n;
  }
  aim() {
    this.sheet.look(this.s, this.aspect, this.ptr.x * 0.014, this.ptr.y * 0.012, this.v);
  }
  /** table point under a canvas point */
  under(x, y) {
    this.aim();
    this.n.set((x / this.w) * 2 - 1, 1 - (y / this.h) * 2);
    this.ray.setFromCamera(this.n, this.sheet.cam);
    if (!this.ray.ray.intersectPlane(this.plane, this.v)) return null;
    const p = this.v.clone().applyAxisAngle(this.plane.normal, -this.s.turn);
    return { x: p.x, y: p.y };
  }
  photoAt(x, y) {
    const p = this.under(x, y),
      i = p ? this.sheet.frameAt(p.x, p.y) : -1;
    return i < 0 ? null : { frame: i, id: FRAMES[i][0] };
  }
  render() {
    const s = this.s,
      L = this.loupe,
      r = this.r,
      sig = [s.x, s.y, s.d, s.tilt, s.turn, this.ptr.x, this.ptr.y, L.x, L.y, L.a, this.dirty].map(v => +(+v).toFixed(4)).join();
    if (sig === this.sig) return false;
    this.sig = sig;
    const n = this.side;
    if (L.a > 0.01) {
      // what the loupe sees, drawn first in a corner and copied out
      const p = this.under(L.x, L.y);
      if (p) {
        const unit = (2 * s.d * Math.tan(Math.PI / 12)) / this.h,
          d = (L.r * unit) / L.zoom / Math.tan(Math.PI / 12);
        this.v.set(p.x, p.y, 0).applyAxisAngle(this.plane.normal, s.turn);
        this.cam2.position.set(this.v.x, this.v.y, d);
        this.cam2.lookAt(this.v);
        this.cam2.updateMatrixWorld();
        const k = 1 / this.dpr;
        r.setViewport(0, 0, n * k, n * k);
        r.setScissor(0, 0, n * k, n * k);
        r.setScissorTest(true);
        r.clear();
        r.render(this.sheet.scene, this.cam2);
        r.copyFramebufferToTexture(this.u.tL.value, new THREE.Vector2(0, 0));
        r.setScissorTest(false);
        r.setViewport(0, 0, this.w, this.h);
      }
    }
    this.aim();
    r.clear();
    r.render(this.sheet.scene, this.sheet.cam);
    this.u.uA.value = L.a;
    if (L.a > 0.01) {
      this.u.uC.value.set(L.x * this.dpr, (this.h - L.y) * this.dpr);
      this.u.uR.value = (L.r - 14) * this.dpr * (0.6 + 0.4 * L.a);
      r.render(this.over, this.ortho);
    }
    return true;
  }
}
