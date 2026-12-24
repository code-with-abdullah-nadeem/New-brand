import * as THREE from 'three';
import { Eye, IRISES } from './eye.js';
import { Lens, Rays, buildStudio } from './lens.js';
import { Photo } from './photo.js';
import { Blades } from './blades.js';
import { Sheet } from './sheet.js';
import { Word } from './word.js';

/* Everything the scroll can move. GSAP writes here, render() reads. */
export const S = {
  bg: { r: 0, g: 0, b: 0 },
  eye: { a: 1, R: 1, x: 0, y: 0, pupil: 0.3, lid: 0, soft: 1, gain: 1, hole: 0, glint: 1 },
  gaze: { x: 0, y: 0 },
  life: { blink: 1, hip: 0, flash: 0 },
  lens: { on: 0, x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, k: 0, clear: 0, pass: 0, hold: 0, ap: 0.35, lit: 1, sway: 1, spin: 0 },
  word: { a: 0, x: 0 },
  cam: { d: 17, sx: 0, sy: 0, az: 0, ay: 0, fov: 28, dive: 0 },
  ray: { p: -0.05, tail: -0.12, g: 1 },
  sensor: { a: 0 },
  photo: { a: 0, rot: Math.PI, z: 0, x: 0, y: 0, zoom: 1, focus: 0.3, aper: 0, gain: 1 },
  sheet: { on: 0, x: 0, y: 0, d: 40, tilt: 0, turn: 0, a: 0, b: 0, c: 0, m: 0 },
  wipe: { k: 0, t: 0 },
};
const sv = `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const sf = `precision highp float; varying vec2 vU; uniform sampler2D tP; uniform float uA; void main(){ vec3 c = texture2D(tP, vec2(vU.x, (vU.y-.5)*.66667+.5)).rgb; gl_FragColor = vec4(c*uA, uA); }`;

export class Stage {
  constructor(cv, tex, { lite, maxDpr }) {
    this.lite = lite;
    const r = (this.r = new THREE.WebGLRenderer({
      canvas: cv,
      antialias: true,
      alpha: true,
      premultipliedAlpha: true,
      powerPreference: 'high-performance',
      stencil: false,
    }));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.02;
    r.autoClear = false;
    this.maxDpr = maxDpr;
    this.dpr = Math.min(devicePixelRatio || 1, maxDpr);
    this.cam = new THREE.PerspectiveCamera(28, 1, 0.05, 220);
    this.scene = new THREE.Scene();
    this.env = buildStudio(r, lite ? 256 : 512);
    this.lens = new Lens(this.env);
    cv.addEventListener('webglcontextlost', e => e.preventDefault());
    cv.addEventListener('webglcontextrestored', () => {
      const env = buildStudio(r, lite ? 256 : 512);
      this.scene.traverse(o => {
        if (o.material?.envMap) o.material.envMap = env;
      });
      this.sig = '';
    });
    this.rays = new Rays();
    this.lens.root.add(this.rays.mesh);
    this.scene.add(this.lens.root);
    // the picture as it lands on the sensor
    const sp = (this.sensorPic = new THREE.Mesh(
      new THREE.PlaneGeometry(1.8, 1.2),
      new THREE.ShaderMaterial({
        vertexShader: sv,
        fragmentShader: sf,
        uniforms: { tP: { value: tex.breakfast }, uA: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
      }),
    ));
    sp.position.z = 0.096;
    sp.renderOrder = 4;
    this.lens.parts.sensor.children[0].add(sp);
    // the finish name stands behind the lens, like a wall
    this.word = new Word();
    this.scene.add(this.word.mesh);
    this.over = new THREE.Scene();
    this.ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.eye = new Eye(tex.iris_a, tex.iris_b);
    this.photo = new Photo(tex.breakfast, tex.breakfast_d, lite ? 34 : 60);
    this.blades = new Blades();
    this.over.add(this.photo.mesh, this.eye.mesh, this.blades.mesh);
    this.tex = tex;
    this.sheet = null;
    this.ptr = { x: 0, y: 0 };
    this.v = new THREE.Vector3();
    this.q0 = new THREE.Quaternion();
    this.q1 = new THREE.Quaternion();
    this.m4 = new THREE.Matrix4();
    this.sensorW = new THREE.Vector3();
    this.clear = new THREE.Color();
    this.palette(0);
    this.w = 0;
    this.resize();
  }
  buildSheet() {
    if (!this.sheet) this.sheet = new Sheet(this.tex, this.lite);
  }
  palette(i) {
    this.pal = i % IRISES.length;
    const p = this.eye.palette(this.pal);
    this.lens.accent(p.ui);
    return p;
  }
  setWord(txt, col) {
    this.word.set(txt, col);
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
    const W = w * this.dpr,
      H = h * this.dpr;
    this.W = W;
    this.H = H;
    for (const u of [this.eye.u, this.photo.u, this.blades.u, this.rays.u]) u.uRes.value.set(W, H);
    this.cam.aspect = w / h;
    this.aspect = w / h;
    this.tall = w / h < 0.8 || (w < 900 && h > 500);
  }
  quality(q) {
    this.dpr = Math.max(0.75, this.dpr * q);
    this.resize();
  }
  warm() {
    const L = this.lens;
    L.explode(1);
    this.rays.mesh.visible = true;
    this.r.compile(this.scene, this.cam);
    for (const m of [this.photo.mesh, this.eye.mesh, this.blades.mesh]) m.visible = true;
    this.r.compile(this.over, this.ortho);
    if (this.sheet) this.r.compile(this.sheet.scene, this.sheet.cam);
    L.explode(0);
  }
  /* screen position (0..1) of a point on the lens axis, for captions */
  project(z, y = 0) {
    this.v.set(0, y, z);
    this.lens.root.localToWorld(this.v);
    this.v.project(this.cam);
    return [this.v.x * 0.5 + 0.5, 0.5 - this.v.y * 0.5];
  }
  poseCam() {
    const c = S.cam,
      cam = this.cam,
      L = this.lens.root;
    cam.fov = c.fov;
    cam.updateProjectionMatrix();
    this.v.set(0, c.ay, c.az);
    L.localToWorld(this.v);
    const hh = c.d * Math.tan((c.fov * Math.PI) / 360);
    cam.position.set(this.v.x - c.sx * hh * this.aspect, this.v.y - c.sy * hh, this.v.z + c.d);
    cam.up.set(0, 1, 0);
    cam.quaternion.identity();
    if (c.dive > 0) {
      // slide under the sensor, look straight up at it, world inverted
      const sp = this.lens.parts.sensor;
      sp.updateWorldMatrix(true, false);
      const face = this.sensorPic;
      face.updateWorldMatrix(true, false);
      const P = this.sensorW.setFromMatrixPosition(face.matrixWorld);
      const n = new THREE.Vector3(0, 0, 1).transformDirection(face.matrixWorld),
        up = new THREE.Vector3(0, -1, 0).transformDirection(face.matrixWorld);
      const vis = Math.min(1.2, 1.8 / this.aspect),
        dist = vis / (2 * Math.tan((c.fov * Math.PI) / 360));
      this.frac0 = [(vis * this.aspect) / 1.8, vis / 1.8];
      const sm = q => {
          q = Math.min(1, Math.max(0, q));
          return q * q * (3 - 2 * q);
        },
        k = c.dive,
        e = sm(k);
      const T = P.clone().addScaledVector(n, dist),
        tgt = new THREE.Vector3(cam.position.x, cam.position.y, cam.position.z - c.d).lerp(P, sm(k * 2.1));
      cam.position.lerp(T, e);
      cam.up
        .set(0, 1, 0)
        .lerp(up, sm(k * 1.15))
        .normalize();
      cam.lookAt(tgt);
    }
    cam.updateMatrixWorld();
  }
  render(t) {
    const r = this.r,
      s = S,
      L = this.lens,
      over = [this.photo.mesh, this.eye.mesh, this.blades.mesh];
    const e = s.eye,
      P = s.photo,
      eyeOn = e.a > 0.002,
      photoOn = P.a > 0.002,
      wipeOn = s.wipe.k > 0.0005;
    // a still picture costs nothing: draw again only when something moved
    const still = !eyeOn && s.lens.on < 0.5 && !wipeOn && (P.a > 0.998 || s.sheet.on > 0.5);
    const sig = still
      ? [
          this.W,
          this.H,
          P.a,
          P.rot,
          P.z,
          P.x,
          P.y,
          P.zoom,
          P.focus,
          P.aper,
          s.sheet.on,
          s.sheet.x,
          s.sheet.y,
          s.sheet.d,
          s.sheet.tilt,
          s.sheet.turn,
          s.sheet.a,
          s.sheet.b,
          s.sheet.c,
          s.sheet.m,
          s.sheet.on > 0.5 ? this.ptr.x.toFixed(3) + this.ptr.y.toFixed(3) : 0,
        ].join()
      : '';
    if (still && sig === this.sig && !this.force) return false;
    this.sig = sig;
    const solidPhoto = P.a > 0.998,
      solidEye = eyeOn && e.a > 0.998 && e.hole < 0.5,
      solidWipe = s.wipe.k >= 0.9995;
    this.clear.setRGB(s.bg.r, s.bg.g, s.bg.b, THREE.SRGBColorSpace);
    r.setClearColor(this.clear, 1);
    r.clear();
    if (!solidPhoto && !solidEye && !solidWipe) {
      if (s.sheet.on > 0.5) {
        if (!this.sheet) this.buildSheet();
        const h = this.sheet,
          c = s.sheet;
        h.mark('a', c.a);
        h.mark('b', c.b);
        h.mark('c', c.c);
        h.mark('x', c.m);
        h.mark('d', c.m);
        h.look(c, this.aspect, this.ptr.x * 0.012, this.ptr.y * 0.01, this.v);
        r.render(h.scene, h.cam);
      } else if (s.lens.on > 0.5) {
        const l = s.lens,
          sw = l.sway;
        L.root.position.set(l.x, l.y, l.z);
        L.root.rotation.set(
          l.rx + (Math.sin(t * 0.6) * 0.018 + this.ptr.y * 0.07) * sw,
          l.ry + (Math.sin(t * 0.43 + 1) * 0.028 + this.ptr.x * 0.12) * sw + l.spin,
          l.rz,
        );
        L.explode(l.k, l.clear, l.pass, l.hold);
        L.aperture(l.ap);
        const ray = this.rays.u;
        this.rays.mesh.visible = s.ray.p > 0 && s.ray.g > 0.01;
        ray.uP.value = s.ray.p;
        ray.uTail.value = s.ray.tail;
        ray.uGain.value = s.ray.g;
        ray.uWidth.value = (this.tall ? 9 : 11) * this.dpr * Math.min(1.4, 30 / s.cam.d);
        this.sensorPic.visible = s.sensor.a > 0.01;
        this.sensorPic.material.uniforms.uA.value = s.sensor.a;
        r.toneMappingExposure = 1.02 * l.lit;
        L.root.updateMatrixWorld(true);
        this.poseCam();
        this.word.place(this.cam, s.cam.d, this.aspect, this.tall, s.word.x, s.word.a);
        r.render(this.scene, this.cam);
      }
    }
    this.photo.mesh.visible = photoOn && !solidWipe;
    this.eye.mesh.visible = eyeOn && !solidWipe;
    this.blades.mesh.visible = wipeOn;
    if (photoOn) {
      const u = this.photo.u,
        A = this.aspect;
      const cover = A > 1 ? [1, 1 / A] : [A, 1];
      const f0 = this.frac0 || (A > 1.5 ? [1, 1 / A] : [A * 0.6667, 0.6667]);
      const z = P.z,
        ab = Math.abs(Math.sin(P.rot));
      const need = 0.996 / (1 + ab * (Math.max(A, 1 / A) - 1) * 0.98);
      u.uFrac.value.set(((f0[0] + (cover[0] - f0[0]) * z) / P.zoom) * need, ((f0[1] + (cover[1] - f0[1]) * z) / P.zoom) * need);
      const mx = (1 - u.uFrac.value.x) / 2,
        my = (1 - u.uFrac.value.y) / 2;
      u.uShift.value.set(Math.max(-mx, Math.min(mx, P.x)), Math.max(-my, Math.min(my, P.y)));
      u.uRot.value = P.rot;
      u.uFocus.value = P.focus;
      u.uAper.value = P.aper;
      u.uAlpha.value = P.a;
      u.uGain.value = P.gain;
      u.uTime.value = t;
    }
    if (eyeOn) {
      const u = this.eye.u,
        b = this.tall ? Math.min(0.97, (0.64 * this.h) / Math.min(this.w, this.h)) : Math.min(0.88, 0.6 * this.aspect);
      u.uR.value = b * e.R;
      u.uC.value.set(e.x, e.y);
      u.uGaze.value.set(s.gaze.x, s.gaze.y);
      u.uLight.value.set(e.x + 0.55 * b, e.y + 0.8 * b);
      u.uPupil.value = Math.max(
        0.1,
        e.pupil + s.life.hip + 0.0045 * Math.sin(t * 1.3) + 0.0028 * Math.sin(t * 3.1) - 0.045 * Math.hypot(s.gaze.x, s.gaze.y),
      );
      u.uLid.value = e.lid * s.life.blink;
      u.uSoft.value = e.soft;
      u.uAlpha.value = e.a;
      u.uGain.value = e.gain + s.life.flash;
      u.uHole.value = e.hole;
      u.uCatch.value = e.glint;
      u.uTime.value = t;
    }
    if (wipeOn) {
      const u = this.blades.u;
      u.uK.value = s.wipe.k;
      u.uTurn.value = s.wipe.t;
    }
    if (over.some(m => m.visible)) r.render(this.over, this.ortho);
  }
}
