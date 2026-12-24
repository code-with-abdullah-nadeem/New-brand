import * as THREE from 'three';

/* The contact sheet: 36 frames on a light table, with grease pencil. */
export const FW = 3,
  FH = 2,
  GAP = 0.17,
  ROWH = 3.02,
  COLS = 6,
  ROWS = 6,
  STEP = FW + GAP;
const F = [
  // photo, crop centre x y, crop size, exposure. Two photos to a row, three frames of each: the first try, the one, one too many
  ['breakfast', 0.5, 0.5, 0.98, 1],
  ['breakfast', 0.44, 0.36, 0.56, 1],
  ['breakfast', 0.62, 0.66, 0.6, 1.12],
  ['stairs', 0.56, 0.5, 0.74, 0.9],
  ['stairs', 0.5, 0.5, 1, 1],
  ['stairs', 0.6, 0.42, 0.82, 1.5],
  ['pool', 0.5, 0.5, 1, 1],
  ['pool', 0.3, 0.4, 0.8, 1.9],
  ['pool', 0.56, 0.54, 0.52, 1],
  ['umbrella', 0.5, 0.5, 1, 1],
  ['umbrella', 0.58, 0.6, 0.56, 1.05],
  ['umbrella', 0.3, 0.5, 0.74, 0.8],
  ['balloon', 0.5, 0.5, 1, 0.42],
  ['balloon', 0.5, 0.5, 1, 1],
  ['balloon', 0.6, 0.6, 0.46, 1.05],
  ['tennis', 0.4, 0.48, 0.84, 1],
  ['tennis', 0.5, 0.5, 1, 1],
  ['tennis', 0.62, 0.44, 0.8, 0.7],
  ['cabin', 0.5, 0.5, 1, 1],
  ['cabin', 0.58, 0.46, 0.7, 1],
  ['cabin', 0.66, 0.44, 0.44, 1.08],
  ['sea', 0.5, 0.6, 0.9, 0.7],
  ['sea', 0.5, 0.5, 1, 1],
  ['sea', 0.52, 0.54, 0.46, 1.1],
  ['chess', 0.4, 0.5, 0.74, 0.8],
  ['chess', 0.5, 0.5, 1, 1],
  ['chess', 0.26, 0.42, 0.5, 1.1],
  ['rain', 0.5, 0.5, 0.98, 1],
  ['rain', 0.26, 0.56, 0.56, 1],
  ['rain', 0.52, 0.54, 0.5, 1.05],
  ['eight', 0.5, 0.5, 1, 1],
  ['eight', 0.5, 0.5, 0.5, 1.05],
  ['eight', 0.34, 0.6, 0.6, 0.9],
  ['tunnel', 0.5, 0.5, 0.9, 2.2],
  ['tunnel', 0.5, 0.5, 1, 1],
  ['tunnel', 0.53, 0.52, 0.4, 1.1],
];
const ASPECT = { breakfast: 1, rain: 4 / 3 }; // the rest are 3:2
export const FRAMES = F;
export const cell = i => {
  const c = i % COLS,
    r = (i / COLS) | 0;
  return { x: (c - (COLS - 1) / 2) * STEP, y: ((ROWS - 1) / 2 - r) * ROWH };
};
const ROWT = [0.004, -0.006, 0.003, 0.007, -0.004, -0.002],
  ROWX = [0, 0.1, -0.06, 0.05, -0.09, 0.03];

const fv = /* glsl */ `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const ff = /* glsl */ `precision highp float; varying vec2 vU; uniform sampler2D tP; uniform vec4 uCrop; uniform float uExp, uLit; void main(){ vec2 e = smoothstep(vec2(0.),vec2(.006,.009),vU)*smoothstep(vec2(0.),vec2(.006,.009),1.-vU); vec2 uv = (vU-.5)*uCrop.zw+uCrop.xy; vec3 c = pow(texture2D(tP,uv).rgb,vec3(2.2))*uExp; c = c/(1.+max(max(c.r,c.g),c.b)*.0); c = pow(clamp(c,0.,1.),vec3(1./2.2)); gl_FragColor = vec4(mix(vec3(.02),c,e.x*e.y)*uLit,1.); }`;
const pv = /* glsl */ `attribute float aT, aS; varying float vT, vS; varying vec2 vP; void main(){ vT = aT; vS = aS; vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const pf = /* glsl */ `precision highp float; varying float vT, vS; varying vec2 vP; uniform float uP; uniform vec3 uCol; float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y); }
void main(){ if(vT>uP) discard; float w = n(vP*46.)*.6+n(vP*110.)*.4; float e = 1.-abs(vS); float a = smoothstep(.02,.42,e+w*.55-.32)*(.80+.25*w); gl_FragColor = vec4(uCol*a, a); }`;

function strip(row, wpx) {
  const W = COLS * STEP + GAP,
    H = 2.86,
    k = wpx / W,
    c = document.createElement('canvas');
  c.width = wpx;
  c.height = Math.round(H * k);
  const x = c.getContext('2d');
  x.fillStyle = '#0b0b0a';
  x.fillRect(0, 0, c.width, c.height);
  const n = COLS * 8;
  const hw = 0.2 * k,
    hh = 0.15 * k,
    r = 0.035 * k;
  x.fillStyle = '#eef1f0';
  for (let i = 0; i < n; i++) {
    const px = (i + 0.5) * (c.width / n) - hw / 2;
    for (const y of [0.115, H - 0.115 - 0.15]) {
      x.beginPath();
      x.roundRect(px, y * k, hw, hh, r);
      x.fill();
    }
  }
  x.fillStyle = '#e9b36a';
  x.font = `400 ${0.135 * k}px "Bebas Neue"`;
  x.textBaseline = 'middle';
  for (let i = 0; i < COLS; i++) {
    const m = row * COLS + i + 1,
      cx = (GAP + i * STEP) * k;
    x.fillText(`${m}`, cx + 0.12 * k, 0.055 * k);
    x.fillText(`${m}A`, cx + 1.62 * k, 0.055 * k);
    x.fillText(i % 2 ? 'ØYE 400' : 'ØYE 1', cx + 0.72 * k, 0.055 * k);
    x.fillText('Made to look', cx + 2.1 * k, (H - 0.055) * k);
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  t.colorSpace = THREE.SRGBColorSpace;
  return { t, W, H };
}
function pencil(pts, w, col) {
  // polyline -> waxy ribbon
  const P = [],
    T = [],
    S = [],
    I = [];
  let L = 0;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)],
      b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0],
      dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    dx /= l;
    dy /= l;
    if (i) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const ww = w * (0.82 + 0.3 * Math.sin(i * 0.37) * Math.sin(i * 0.11));
    for (const s of [-1, 1]) {
      P.push(pts[i][0] - dy * s * ww, pts[i][1] + dx * s * ww, 0);
      T.push(L);
      S.push(s);
    }
    if (i < n - 1) {
      const k = i * 2;
      I.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    }
  }
  for (let i = 0; i < T.length; i++) T[i] /= L;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 1));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 1));
  g.setIndex(I);
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      vertexShader: pv,
      fragmentShader: pf,
      uniforms: { uP: { value: 0 }, uCol: { value: new THREE.Color(col).convertLinearToSRGB() } },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
    }),
  );
  m.renderOrder = 5;
  return m;
}
const loop = (w, h, turns, seed) => {
  const out = [],
    N = Math.round(120 * turns);
  for (let i = 0; i <= N; i++) {
    const t = i / 120,
      a = -2.4 + t * Math.PI * 2,
      gr = 1 + 0.035 * t + 0.018 * Math.sin(t * 9 + seed);
    const c = Math.cos(a),
      s = Math.sin(a);
    const e = 3.1;
    const rr = Math.pow(Math.pow(Math.abs(c), e) + Math.pow(Math.abs(s), e), -1 / e);
    out.push([c * rr * w * gr + 0.05 * Math.sin(a * 2 + seed), s * rr * h * gr + 0.04 * Math.cos(a * 3 + seed)]);
  }
  return out;
};
const line = (x0, y0, x1, y1, b = 0.06) => {
  const o = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    o.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + b * Math.sin(t * Math.PI)]);
  }
  return o;
};

const Z = new THREE.Vector3(0, 0, 1);

export class Sheet {
  constructor(tex, lite) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#ebefee');
    this.cam = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
    this.root = new THREE.Group();
    this.scene.add(this.root);
    const pg = new THREE.PlaneGeometry(FW, FH);
    for (let r = 0; r < ROWS; r++) {
      const g = new THREE.Group();
      g.rotation.z = ROWT[r];
      g.position.x = ROWX[r];
      const s = strip(r, lite ? 1536 : 2560);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(s.W, s.H), new THREE.MeshBasicMaterial({ map: s.t, toneMapped: false }));
      m.position.set(0, cell(r * COLS).y, -0.01);
      g.add(m);
      for (let c = 0; c < COLS; c++) {
        const i = r * COLS + c,
          [n, cx, cy, cs, ex] = F[i];
        const t = tex[n],
          ar = ASPECT[n] || 1.5;
        let w = 1,
          h = ar / 1.5;
        if (h > 1) {
          w = 1.5 / ar;
          h = 1;
        }
        w *= cs;
        h *= cs;
        const x = Math.min(1 - w / 2, Math.max(w / 2, cx)),
          y = Math.min(1 - h / 2, Math.max(h / 2, cy));
        const q = new THREE.Mesh(
          pg,
          new THREE.ShaderMaterial({
            vertexShader: fv,
            fragmentShader: ff,
            uniforms: {
              tP: { value: t },
              uCrop: { value: new THREE.Vector4(x, y, w, h) },
              uExp: { value: ex },
              uLit: { value: 1 },
            },
            toneMapped: false,
          }),
        );
        const p = cell(i);
        q.position.set(p.x, p.y, 0);
        g.add(q);
      }
      this.root.add(g);
    }
    const red = '#ff3d2a';
    this.marks = {};
    const mk = (name, i, m) => {
      const p = cell(i),
        r = (i / COLS) | 0;
      m.position.set(p.x + ROWX[r], p.y, 0.02);
      this.root.add(m);
      (this.marks[name] ||= []).push(m);
    };
    mk('a', 13, pencil(loop(1.72, 1.24, 1.85, 1), 0.05, red));
    mk('b', 29, pencil(loop(1.7, 1.22, 1.6, 4), 0.05, red));
    mk('c', 4, pencil(loop(1.74, 1.22, 2.1, 7), 0.05, red));
    mk('x', 33, pencil(line(-1.3, 0.8, 1.25, -0.8), 0.06, red));
    mk('x', 33, pencil(line(-1.2, -0.85, 1.3, 0.75, -0.06), 0.06, red));
    mk('x', 12, pencil(line(-1.3, -0.8, 1.3, 0.7), 0.055, red));
    mk('x', 17, pencil(line(-1.2, 0.7, 1.2, -0.6), 0.055, red));
    mk('x', 7, pencil(line(-1.25, -0.7, 1.2, 0.8), 0.055, red));
    mk('d', 20, pencil(loop(1.7, 1.22, 1.3, 2), 0.045, red));
    mk('d', 10, pencil(loop(1.66, 1.2, 1.4, 5), 0.045, red));
  }
  /** circle a frame with the grease pencil; returns the mesh, whose uP runs from 0 to 1 as it is drawn */
  ring(i) {
    const p = cell(i),
      r = (i / COLS) | 0,
      m = pencil(loop(1.7, 1.22, 1.7, i * 1.7 + 1), 0.05, '#ff3d2a');
    m.position.set(p.x + ROWX[r], p.y, 0.02);
    this.root.add(m);
    return m;
  }
  /** which frame lies under a point of the table, or -1 */
  frameAt(x, y) {
    for (let i = 0; i < COLS * ROWS; i++) {
      const p = cell(i),
        r = (i / COLS) | 0;
      if (Math.abs(x - p.x - ROWX[r]) < FW / 2 && Math.abs(y - p.y) < FH / 2) return i;
    }
    return -1;
  }
  /** aim the camera: x, y on the table, d away from it, tilt towards the viewer, turn of the paper */
  look(c, aspect, px = 0, py = 0, v = new THREE.Vector3()) {
    this.cam.aspect = aspect;
    this.cam.updateProjectionMatrix();
    this.root.rotation.set(0, 0, c.turn);
    v.set(c.x, c.y, 0).applyAxisAngle(Z, c.turn);
    const t = c.tilt + py;
    this.cam.position.set(v.x + Math.sin(px) * c.d, v.y - Math.sin(t) * c.d, Math.cos(t) * c.d);
    this.cam.up.set(0, 1, 0);
    this.cam.lookAt(v);
    this.cam.updateMatrixWorld();
  }
  mark(n, v) {
    const a = this.marks[n];
    a.forEach((m, i) => {
      const k = a.length;
      m.material.uniforms.uP.value = Math.min(1, Math.max(0, v * k - i));
      m.visible = v > 0;
    });
  }
}
