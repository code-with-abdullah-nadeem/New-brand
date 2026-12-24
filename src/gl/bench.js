import * as THREE from 'three';
import { Lens, buildStudio } from './lens.js';
import { Word } from './word.js';

/** The lens on a stand: turn it, open it, take it apart. GSAP moves `s`, render() draws it. */
export class Bench {
  constructor(canvas, { lite = false, maxDpr = 2 } = {}) {
    const r = (this.r = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      stencil: false,
    }));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.12;
    this.dpr = Math.min(devicePixelRatio || 1, maxDpr);
    this.s = {
      rx: 0.3,
      ry: -0.74,
      rz: 0,
      spin: 0,
      k: 0,
      ap: 0.85,
      d: 22,
      sx: 0,
      sy: 0,
      az: 0,
      sway: 1,
      bg: { r: 0, g: 0, b: 0 },
      word: { a: 1, x: 0 },
    };
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(28, 1, 0.05, 260);
    this.lens = new Lens(buildStudio(r, lite ? 256 : 512));
    this.scene.add(this.lens.root);
    this.word = new Word();
    this.scene.add(this.word.mesh);
    this.names = Object.keys(this.lens.parts);
    this.lift = Object.fromEntries(this.names.map(n => [n, 0]));
    this.ptr = { x: 0, y: 0 };
    this.v = new THREE.Vector3();
    this.clear = new THREE.Color();
    this.w = 0;
    this.resize();
    canvas.addEventListener('webglcontextlost', e => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => {
      const env = buildStudio(r, lite ? 256 : 512);
      this.scene.traverse(o => {
        if (o.material?.envMap) o.material.envMap = env;
      });
    });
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
    this.aspect = w / h;
    this.cam.aspect = this.aspect;
    this.tall = w / h < 0.8 || (innerWidth < 900 && innerHeight > 500);
  }
  warm() {
    this.lens.explode(1);
    this.word.mesh.visible = true;
    this.r.compile(this.scene, this.cam);
    this.lens.explode(0);
  }
  /** where a point of a part lands on the canvas, in css pixels */
  spot(name, x = 0, y = 0, z = 0) {
    const p = this.lens.parts[name];
    this.v.set(x, y, z);
    p.localToWorld(this.v);
    this.v.project(this.cam);
    return { x: (this.v.x * 0.5 + 0.5) * this.w, y: (0.5 - this.v.y * 0.5) * this.h };
  }
  render(t) {
    const s = this.s,
      L = this.lens,
      cam = this.cam,
      w = s.sway;
    L.root.rotation.set(
      s.rx + (Math.sin(t * 0.6) * 0.018 + this.ptr.y * 0.05) * w,
      s.ry + (Math.sin(t * 0.43 + 1) * 0.028 + this.ptr.x * 0.08) * w + s.spin,
      s.rz,
    );
    L.explode(s.k);
    for (const n of this.names) L.parts[n].position.y += this.lift[n];
    L.aperture(s.ap);
    L.root.updateMatrixWorld(true);
    cam.updateProjectionMatrix();
    this.v.set(0, 0, s.az);
    L.root.localToWorld(this.v);
    const hh = s.d * Math.tan((cam.fov * Math.PI) / 360);
    cam.position.set(this.v.x - s.sx * hh * this.aspect, this.v.y - s.sy * hh, this.v.z + s.d);
    cam.quaternion.identity();
    cam.updateMatrixWorld();
    this.word.place(cam, s.d, this.aspect, this.tall, s.word.x, s.word.a);
    this.clear.setRGB(s.bg.r, s.bg.g, s.bg.b, THREE.SRGBColorSpace);
    this.r.setClearColor(this.clear, 1);
    this.r.clear();
    this.r.render(this.scene, cam);
  }
  /** Take its picture: one frame at another size and pose, handed to `copy` before the browser clears it. */
  shot(w, h, pose, copy) {
    const keep = { ...this.s };
    Object.assign(this.s, pose);
    this.r.setPixelRatio(1);
    this.r.setSize(w, h, false);
    this.w = w;
    this.h = h;
    this.aspect = this.cam.aspect = w / h;
    this.tall = false;
    this.render(0);
    copy(this.r.domElement);
    Object.assign(this.s, keep);
    this.w = 0;
    this.resize();
    this.render(0);
  }
}
