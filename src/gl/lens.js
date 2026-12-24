import * as THREE from 'three';

/* ØYE 1, modelled in code. Axis is z, front is +z, one unit is one centimetre. */
const V2 = (x, y) => new THREE.Vector2(x, y);
const TAU = Math.PI * 2;

/* Turned part: hard faces, small rounded edges that catch the light. prof = [r,z][] */
export function turned(prof, { seg = 128, c = 0.03, closed = true, rmod = null, a0 = 0, a1 = TAU } = {}) {
  const n = prof.length,
    faces = [];
  const P = prof.map(p => V2(p[0], p[1]));
  const nrm = (a, b) => {
    const d = b.clone().sub(a).normalize();
    return V2(d.y, -d.x);
  };
  const E = [];
  const cnt = closed ? n : n - 1;
  for (let i = 0; i < cnt; i++) {
    const a = P[i],
      b = P[(i + 1) % n];
    const L = a.distanceTo(b),
      k = Math.min(c, L * 0.32),
      d = b.clone().sub(a).normalize();
    E.push({
      a: a.clone().addScaledVector(d, closed || i > 0 ? k : 0),
      b: b.clone().addScaledVector(d, closed || i < cnt - 1 ? -k : 0),
      n: nrm(a, b),
    });
  }
  for (let i = 0; i < E.length; i++) {
    const e = E[i];
    faces.push([e.a, e.n, e.b, e.n]);
    if (closed || i < E.length - 1) {
      const f = E[(i + 1) % E.length];
      faces.push([e.b, e.n, f.a, f.n]);
    }
  }
  const pos = [],
    nor = [],
    uv = [],
    idx = [];
  let base = 0;
  for (const [p, np, q, nq] of faces) {
    for (let s = 0; s <= seg; s++) {
      const t = a0 + ((a1 - a0) * s) / seg,
        ct = Math.cos(t),
        st = Math.sin(t);
      const m1 = rmod ? rmod(t, p.x, p.y) : 0,
        m2 = rmod ? rmod(t, q.x, q.y) : 0;
      pos.push((p.x + m1) * ct, (p.x + m1) * st, p.y, (q.x + m2) * ct, (q.x + m2) * st, q.y);
      nor.push(np.x * ct, np.x * st, np.y, nq.x * ct, nq.x * st, nq.y);
      uv.push(s / seg, p.y, s / seg, q.y);
      if (s < seg) {
        const k = base + s * 2;
        idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      }
    }
    base += (seg + 1) * 2;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
/* smooth surface of revolution */
function revolve(prof, seg = 128, flip = false) {
  const n = prof.length,
    pos = [],
    nor = [],
    uv = [],
    idx = [];
  for (let s = 0; s <= seg; s++) {
    const t = (TAU * s) / seg,
      ct = Math.cos(t),
      st = Math.sin(t);
    for (let i = 0; i < n; i++) {
      const a = prof[Math.max(0, i - 1)],
        b = prof[Math.min(n - 1, i + 1)];
      let nx = b[1] - a[1],
        ny = -(b[0] - a[0]);
      const l = Math.hypot(nx, ny) || 1;
      nx /= l;
      ny /= l;
      if (flip) {
        nx = -nx;
        ny = -ny;
      }
      const [r, z] = prof[i];
      pos.push(r * ct, r * st, z);
      nor.push(nx * ct, nx * st, ny);
      uv.push(s / seg, i / (n - 1));
    }
  }
  for (let s = 0; s < seg; s++)
    for (let i = 0; i < n - 1; i++) {
      const a = s * n + i,
        b = (s + 1) * n + i;
      flip ? idx.push(a, b, a + 1, a + 1, b, b + 1) : idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
const cap = (R, sag, z, n = 26) => {
  const S = Math.sign(sag) || 1,
    s = Math.abs(sag),
    rho = (R * R + s * s) / (2 * s),
    out = [];
  for (let i = 0; i <= n; i++) {
    const r = (R * i) / n;
    out.push([r, z + S * (Math.sqrt(rho * rho - r * r) - (rho - s))]);
  }
  return out;
};

const glassVert = /* glsl */ `varying vec3 vW, vN; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }`;
const glassFrag = /* glsl */ `precision highp float; varying vec3 vW, vN; uniform vec3 uTint, uTint2; uniform float uK, uRim, uSpin, uMark;
float bx(vec2 p, vec2 b, float s){ vec2 d = abs(p)-b; return smoothstep(s,-s,max(d.x,d.y)); }
vec2 hit(vec3 O, vec3 R, vec3 C){ vec3 n = normalize(-C), X = normalize(cross(vec3(0.,1.,0.),n)), Y = cross(n,X); float d = dot(R,n); if(d>-.02) return vec2(1e4); float t = dot(C-O,n)/d; if(t<0.) return vec2(1e4); vec3 h = O+R*t-C; return vec2(dot(h,X),dot(h,Y)); }
void main(){
  vec3 V = normalize(cameraPosition-vW), N = normalize(vN); if(dot(N,V)<0.) N = -N; float nv = clamp(dot(N,V),0.,1.);
  vec3 R = reflect(-V,N); float cs = cos(uSpin), sn = sin(uSpin); mat3 M = mat3(cs,0.,-sn, 0.,1.,0., sn,0.,cs); R = M*R; vec3 O = M*vW;
  float F = .11 + .89*pow(1.-nv,5.);
  vec2 a = hit(O,R,vec3(-3.4,3.6,10.)); float ring = abs(length(a)-1.45)-.20; vec2 s = vec2(a.y-a.x, a.x+a.y)*.70711; float bar = max(abs(s.y)-.17, abs(s.x)-2.35);
  float mark = smoothstep(.07,-.05,min(ring,bar));
  vec2 b = hit(O,R,vec3(-8.,7.5,5.)); float key = bx(b,vec2(4.6,2.6),.35)*(.35+.65*smoothstep(-2.6,2.6,b.y));
  vec2 c = hit(O,R,vec3(9.5,1.5,3.5)); float st = bx(c,vec2(.9,6.),.25);
  vec2 d = hit(O,R,vec3(3.,-7.,5.5)); float wm = bx(d,vec2(4.2,1.1),.5);
  vec2 e = hit(O,R,vec3(6.5,5.5,8.)); float win = bx(e,vec2(1.5,2.),.06)*step(.06,abs(e.x))*step(.07,abs(e.y-.2));
  vec2 h1 = hit(O,R,vec3(-9.5,.5,-3.6)); float r1 = bx(h1,vec2(1.1,6.),.35); vec2 h2 = hit(O,R,vec3(7.5,1.,-7.)); float r2 = bx(h2,vec2(1.,6.),.35);
  float hz = exp(-pow((R.y-.16)/.085,2.))*(.45+.55*sin(atan(R.x,R.z)*3.+1.2)); hz = max(hz,0.)*.85*smoothstep(.985,.80,nv) + smoothstep(.55,.95,R.y)*.30;
  vec3 L = vec3(1.)*mark*4.6*uMark + mix(uTint,vec3(1.),.10)*key*3.6 + uTint2*st*3.8 + mix(uTint2,vec3(1.,.62,.32),.5)*wm*1.7 + uTint*win*1.5 + mix(uTint2,vec3(1.),.35)*(r1+r2)*1.9 + mix(uTint,vec3(1.),.25)*hz*1.25;
  vec3 col = L*F*uK + mix(uTint2,vec3(.55,.85,.88),.6)*pow(1.-nv,3.2)*uRim;
  col = col/(1.+max(max(col.r,col.g),col.b)*.55); col = pow(max(col,0.),vec3(1./2.1));
  gl_FragColor = vec4(col,1.);
}`;
export function glassMat(tint, tint2, k = 1, rim = 0.1, mark = 0) {
  return new THREE.ShaderMaterial({
    vertexShader: glassVert,
    fragmentShader: glassFrag,
    uniforms: {
      uTint: { value: new THREE.Color(...tint) },
      uTint2: { value: new THREE.Color(...tint2) },
      uK: { value: k },
      uRim: { value: rim },
      uSpin: { value: 0 },
      uMark: { value: mark },
    },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
}
const VIOLET = [0.52, 0.34, 1],
  GREEN = [0.22, 1, 0.62],
  AMBER = [1, 0.62, 0.2],
  ROSE = [1, 0.3, 0.52],
  CYAN = [0.3, 0.86, 1];

function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d');
  draw(x, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const setFont = (x, w, px) => {
  x.font = `400 ${px}px "Bebas Neue"`;
};

export const FINISHES = [
  { id: 'soot', name: 'Soot', body: 0x2a2d2f, ring: 0x141617, rough: 0.43, metal: 0.86, ink: '#f2f4f3' },
  { id: 'salt', name: 'Salt', body: 0xd9dcda, ring: 0xc4c8c6, rough: 0.4, metal: 0.3, ink: '#111413' },
  { id: 'fjord', name: 'Fjord', body: 0x1d6a72, ring: 0x124a51, rough: 0.4, metal: 0.82, ink: '#e9f3f1' },
];

export function buildStudio(renderer, size = 512) {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0x010202);
  const M = (c, i) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide });
  const add = (g, m, p, look = [0, 0, 0]) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(...p);
    o.lookAt(...look);
    s.add(o);
    return o;
  };
  const R = (w, h) => new THREE.PlaneGeometry(w, h);
  add(R(9, 4.2), M(0xf2faff, 10), [-7, 8, 6.5]); // key softbox, upper left
  add(R(1.5, 12), M(0xffffff, 20), [10, 1.5, 2.2]); // strip right
  add(R(1.2, 13), M(0xe2f3ff, 26), [-9.5, 0, -4.2]); // rim left, behind
  add(R(1.0, 13), M(0xffffff, 24), [7.5, 0, -7.2]); // rim right, behind
  add(R(14, 6), M(0xdcecf3, 3.2), [0, 10.5, -1]); // big soft overhead
  add(R(10, 2.6), M(0xffb57a, 2.6), [2.5, -8, 4.5]); // warm bounce from below
  add(R(5, 5), M(0x9fc3cc, 0.22), [4, -1, 11]); // faint front fill
  // the ring light with a bar: the same mark that sits in the eye
  const rl = new THREE.Group();
  const lm = M(0xffffff, 26);
  rl.add(new THREE.Mesh(new THREE.RingGeometry(1.12, 1.46, 64), lm));
  const bar = new THREE.Mesh(R(4.3, 0.3), lm);
  bar.rotation.z = -Math.PI / 4;
  rl.add(bar);
  rl.scale.x = -1;
  rl.position.set(-3.1, 3.4, 10);
  rl.lookAt(0, 0, 0);
  s.add(rl);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(s, 0, 0.1, 60, { size });
  pm.dispose();
  return rt.texture;
}

const rayVert = /* glsl */ `attribute vec3 aNext; attribute float aSide, aT, aW; attribute vec3 aCol; uniform vec2 uRes; uniform float uWidth; varying float vS, vT; varying vec3 vC;
void main(){ vec4 a = projectionMatrix*modelViewMatrix*vec4(position,1.), b = projectionMatrix*modelViewMatrix*vec4(aNext,1.); vec2 A = a.xy/a.w, B = b.xy/b.w; vec2 d = (B-A)*uRes; float l = length(d); d = l>1e-5 ? d/l : vec2(1.,0.); vec2 n = vec2(-d.y,d.x);
 a.xy += n*aSide*uWidth*aW/uRes*2.*a.w; gl_Position = a; vS = aSide; vT = aT; vC = aCol; }`;
const rayFrag = /* glsl */ `precision highp float; uniform float uP, uTail, uGain; varying float vS, vT; varying vec3 vC; void main(){ float on = smoothstep(uP+.004,uP-.010,vT)*smoothstep(uTail-.06,uTail+.02,vT); float head = exp(-pow((vT-uP+.012)/.018,2.)); float s = abs(vS); float core = exp(-s*s*90.), glow = exp(-s*s*7.)*.20; vec3 c = (vC*(core+glow)*on + vec3(1.)*(core+glow*2.2)*head*step(vT,uP+.01))*uGain; gl_FragColor = vec4(c*(1.-smoothstep(.8,1.,s)),1.); }`;
export class Rays {
  constructor() {
    const P = [],
      N = [],
      S = [],
      T = [],
      W = [],
      C = [],
      I = [];
    const hs = [-1.55, -1.05, -0.52, 0, 0.52, 1.05, 1.55];
    const cols = [
      [0.6, 0.62, 1],
      [0.62, 0.86, 1],
      [0.8, 1, 0.98],
      [1, 1, 1],
      [1, 0.97, 0.84],
      [1, 0.86, 0.56],
      [1, 0.68, 0.36],
    ];
    const add = (pts, col, w, t0 = null) => {
      let L = [0];
      for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
      const ts = pts.map((p, i) => p[3] ?? L[i]);
      for (let i = 0; i < pts.length - 1; i++) {
        const n = 12;
        for (let k = 0; k < n; k++) {
          const a = k / n,
            b = (k + 1) / n,
            base = P.length / 3;
          for (const u of [a, b])
            for (const s of [-1, 1]) {
              const at = q => [0, 1, 2].map(j => pts[i][j] + (pts[i + 1][j] - pts[i][j]) * q);
              const p = at(u),
                q = at(u + 0.02);
              P.push(...p);
              N.push(...q);
              S.push(s);
              T.push(ts[i] + (ts[i + 1] - ts[i]) * u);
              W.push(w);
              C.push(...col);
            }
          I.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
        }
      }
    };
    // z stations: world, front, second, iris, doublet, mirror; t is hand-set so every ray keeps step
    const M = -4.9,
      F = 3.9;
    hs.forEach((h, i) => {
      const m = 0.217 * h,
        zm = M - m;
      const c = cols[i];
      const x = 0;
      add(
        [
          [x, h, 30, 0],
          [x, h, 7.25, 0.34],
          [x, h * 0.97, 6.8, 0.35],
          [x, h * 0.74, 4.25, 0.4],
          [x, h * 0.58, 2.35, 0.44],
          [x, h * 0.52, 0.5, 0.48],
          [x, m, zm, 0.6],
        ],
        c,
        1,
      );
      add(
        [
          [x, m, zm, 0.6],
          [x, F - 0.08, M - h * 0.002, 0.74],
        ],
        c,
        0.72,
      );
      add(
        [
          [x, m, zm, 0.6],
          [x, -h * 0.34, -14.9, 0.8],
          [x, -h * 0.34, -34, 1.0],
        ],
        c,
        0.92,
      );
    });
    const g = new THREE.BufferGeometry();
    const f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
    f('position', P, 3);
    f('aNext', N, 3);
    f('aSide', S, 1);
    f('aT', T, 1);
    f('aW', W, 1);
    f('aCol', C, 3);
    g.setIndex(I);
    this.u = {
      uRes: { value: new THREE.Vector2(1, 1) },
      uWidth: { value: 15 },
      uP: { value: 0 },
      uTail: { value: -0.1 },
      uGain: { value: 1 },
    };
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        vertexShader: rayVert,
        fragmentShader: rayFrag,
        uniforms: this.u,
        transparent: true,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
        depthTest: true,
        toneMapped: false,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
  }
}

export class Lens {
  constructor(env) {
    this.env = env;
    const g = (this.root = new THREE.Group());
    this.parts = {};
    this.order = [];
    const E = { envMap: env };
    const phys = o => new THREE.MeshPhysicalMaterial({ ...E, ...o });
    const std = o => new THREE.MeshStandardMaterial({ ...E, ...o });
    const m = (this.m = {
      body: phys({ color: 0x0a0b0c, metalness: 0.8, roughness: 0.42, clearcoat: 0.2, clearcoatRoughness: 0.45 }),
      ring: phys({ color: 0x060707, metalness: 0.4, roughness: 0.52 }),
      black: std({ color: 0x060606, metalness: 0.1, roughness: 0.72, envMapIntensity: 0.55 }),
      baffle: std({ color: 0x040404, metalness: 0, roughness: 0.85, envMapIntensity: 0.35 }),
      steel: std({ color: 0x9aa0a2, metalness: 1, roughness: 0.28 }),
      dark: std({ color: 0x2b2f31, metalness: 1, roughness: 0.36 }),
      brass: std({ color: 0xb98a4a, metalness: 1, roughness: 0.3 }),
      gold: std({ color: 0xe0ac55, metalness: 1, roughness: 0.22 }),
      rubber: std({ color: 0x0b0b0b, metalness: 0, roughness: 0.82, envMapIntensity: 0.6 }),
      pcb: std({ color: 0x0b2a2c, metalness: 0.1, roughness: 0.48 }),
      blade: std({ color: 0x3a4044, metalness: 1, roughness: 0.34, side: THREE.DoubleSide, envMapIntensity: 1.15 }),
      cell: std({ color: 0xc9d2cf, metalness: 0, roughness: 0.55 }),
      accent: phys({ color: 0x9ad9cf, metalness: 0, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.1 }),
      edge: std({ color: 0x0a0d0e, metalness: 0, roughness: 0.6, transparent: true, opacity: 0.88 }),
    });
    this.coats = [];
    const part = (name, z, ez, build, extra = {}) => {
      const p = new THREE.Group();
      p.name = name;
      p.userData = { z, ez, ex: extra.ex || 0, ey: extra.ey || 0, y: extra.y || 0, spin: extra.spin || 0 };
      build(p);
      g.add(p);
      this.parts[name] = p;
      this.order.push(p);
      return p;
    };
    const mesh = (p, geo, mat, z = 0) => {
      const o = new THREE.Mesh(geo, mat);
      o.position.z = z;
      p.add(o);
      return o;
    };
    m.rimline = std({ color: 0x7fa6a4, metalness: 0.2, roughness: 0.25, transparent: true, opacity: 0.55 });
    const glass = (p, R, sagF, sagB, th, t1, t2, k = 1) => {
      const f = glassMat(t1, t2, k, 0.1, 0.05),
        b = glassMat(t2, t1, k * 0.62, 0.04);
      b.side = THREE.DoubleSide;
      this.coats.push(f, b);
      const zf = th / 2,
        zb = -th / 2;
      const F = mesh(p, revolve(cap(R, sagF, zf), 96), f);
      F.renderOrder = 12;
      const B = mesh(p, revolve(cap(R, sagB, zb), 96), b);
      B.renderOrder = 11;
      mesh(
        p,
        turned(
          [
            [R + 0.05, zb],
            [R + 0.05, zf],
            [R - 0.015, zf],
            [R - 0.015, zb],
          ],
          { c: 0.014, seg: 128 },
        ),
        m.edge,
      ).renderOrder = 10;
      mesh(
        p,
        turned(
          [
            [R + 0.055, zf - 0.035],
            [R + 0.055, zf + 0.006],
            [R - 0.03, zf + 0.012],
            [R - 0.03, zf - 0.02],
          ],
          { c: 0.01, seg: 128 },
        ),
        m.rimline,
      ).renderOrder = 13;
      return { F, B };
    };

    // ---- front ring with the engraving, thread and stepped baffle
    part('bezel', 2.55, 9.4, p => {
      mesh(
        p,
        turned(
          [
            [2.62, -0.55],
            [3.14, -0.55],
            [3.14, 0.72],
            [3.04, 0.98],
            [2.86, 1.02],
            [2.8, 0.9],
            [2.8, 0.6],
            [2.62, 0.52],
          ],
          { c: 0.035, seg: 192 },
        ),
        m.body,
      );
      mesh(
        p,
        turned(
          [
            [3.1, -0.4],
            [3.165, -0.4],
            [3.165, -0.32],
            [3.1, -0.32],
          ],
          { c: 0.015, seg: 192 },
        ),
        m.accent,
      );
      const thread = [];
      for (let i = 0; i < 6; i++) {
        thread.push([2.8, 0.88 - i * 0.05], [2.755, 0.855 - i * 0.05]);
      }
      mesh(p, revolve(thread, 160, true), m.black);
      const tx = (this.engraving = canvas(2048, 2048, x => this.drawEngraving(x)));
      const face = std({ map: tx, color: 0xffffff, roughness: 0.58, metalness: 0.1, envMapIntensity: 0.55 });
      const fg = revolve(
        [
          [2.79, 0.575],
          [2.06, 0.3],
        ],
        192,
        true,
      );
      const pa = fg.attributes.position,
        ua = fg.attributes.uv;
      for (let i = 0; i < pa.count; i++) ua.setXY(i, pa.getX(i) / 5.7 + 0.5, pa.getY(i) / 5.7 + 0.5);
      mesh(p, fg, face);
      this.faceMat = face;
      const b = [[2.06, 0.3]];
      for (let i = 0; i < 6; i++)
        b.push([2.02 - i * 0.012, 0.27 - i * 0.11], [2.02 - i * 0.012, 0.21 - i * 0.11], [1.985 - i * 0.012, 0.2 - i * 0.11]);
      mesh(p, turned(b, { closed: false, c: 0.004, seg: 128 }), m.baffle).material.side = THREE.DoubleSide;
    });
    // ---- first element
    part('front', 2.42, 7.0, p => {
      const q = glass(p, 1.93, 0.6, 0.1, 0.42, VIOLET, CYAN, 1);
      this.frontGlass = q.F;
      q.F.material.uniforms.uMark.value = 1;
    });
    part('retainer', 2.05, 5.55, p => {
      mesh(
        p,
        turned(
          [
            [1.98, -0.1],
            [2.24, -0.1],
            [2.24, 0.1],
            [1.98, 0.1],
          ],
          { c: 0.02 },
        ),
        m.brass,
      );
      for (let i = 0; i < 3; i++) {
        const o = mesh(p, new THREE.BoxGeometry(0.18, 0.32, 0.24), m.black);
        const a = (i * TAU) / 3 + 0.4;
        o.position.set(Math.cos(a) * 2.12, Math.sin(a) * 2.12, 0.02);
        o.rotation.z = a;
      }
    });
    part('second', 1.35, 4.25, p => {
      glass(p, 1.7, 0.34, 0.3, 0.34, GREEN, AMBER, 0.8);
    });
    // ---- iris
    part(
      'iris',
      0.62,
      2.35,
      p => {
        mesh(
          p,
          turned(
            [
              [1.72, -0.16],
              [2.34, -0.16],
              [2.34, 0.13],
              [1.72, 0.13],
            ],
            { c: 0.025, seg: 160 },
          ),
          m.dark,
        );
        mesh(
          p,
          turned(
            [
              [1.8, 0.13],
              [2.04, 0.13],
              [2.04, 0.19],
              [1.8, 0.19],
            ],
            { c: 0.012, seg: 160 },
          ),
          m.dark,
        );
        const n = 11;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU;
          const s = mesh(p, new THREE.CylinderGeometry(0.05, 0.05, 0.05, 16), m.steel, 0.15);
          s.rotation.x = Math.PI / 2;
          s.position.set(Math.cos(a) * 2.19, Math.sin(a) * 2.19, 0.15);
        }
        // eleven blades, solved per pixel so that they always meet
        this.irisMat = new THREE.ShaderMaterial({
          side: THREE.DoubleSide,
          transparent: true,
          toneMapped: false,
          uniforms: { uO: { value: 0.5 }, uT: { value: 0 }, uLit: { value: 1 } },
          vertexShader: `varying vec2 vP; varying vec3 vW; varying mat3 vM; void main(){ vP = position.xy; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vM = mat3(modelMatrix); gl_Position = projectionMatrix*viewMatrix*w; }`,
          fragmentShader: `precision highp float; varying vec2 vP; varying vec3 vW; varying mat3 vM; uniform float uO, uT, uLit; const float C = 1.76, RB = 2.55;
        void main(){ float px = fwidth(vP.x)+fwidth(vP.y); float open = uO*1.70, d = RB-open, mx = -9., eb = 1., A = atan(vP.y,vP.x)+1.9;
          for(int i=0;i<11;i++){ float a = float(i)*.571198664+uT, a2 = a+.571198664; float e = length(vP-d*vec2(cos(a),sin(a)))-RB, e2 = length(vP-d*vec2(cos(a2),sin(a2)))-RB; mx = max(mx,e); if(e>-px*.5&&e2<=0.){ eb = e; A = a; } }
          float cov = smoothstep(-px*.5,px*.5,mx); if(cov<.004) discard;
          vec3 V = normalize(cameraPosition-vW), N = normalize(vM*normalize(vec3(cos(A)*.20,sin(A)*.20,1.))); if(dot(N,V)<0.) N = -N; vec3 R = reflect(-V,N);
          float k1 = smoothstep(.15,1.,dot(R,normalize(vec3(-.62,.62,.52)))), k2 = smoothstep(.45,1.,dot(R,normalize(vec3(.92,.1,.36)))), k3 = smoothstep(.55,1.,dot(R,normalize(vec3(.2,-.85,.5))));
          float br = .56+.018*sin(length(vP)*150.+A*7.); vec3 c = vec3(.030,.036,.040) + vec3(.40,.46,.49)*k1*.62 + vec3(.46,.55,.58)*k2*.5 + vec3(.42,.27,.17)*k3*.45; c *= br;
          c += vec3(.55,.66,.70)*exp(-eb*eb/(px*px*1.6+1e-6))*.42; c *= 1.-.42*exp(-max(eb-px,0.)*13.)*step(uO,.97); c *= smoothstep(1.80,1.62,length(vP))*.55+.45;
          gl_FragColor = vec4(pow(c*uLit,vec3(1./2.0))*cov, cov); }`,
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneMinusSrcAlphaFactor,
        });
        const bl = mesh(p, new THREE.CircleGeometry(1.79, 96), this.irisMat, -0.02);
        bl.renderOrder = 6;
      },
      { spin: 0.6 },
    );
    part('doublet', -0.12, 0.55, p => {
      glass(p, 1.62, 0.42, 0.1, 0.3, AMBER, ROSE, 0.75);
      const q = new THREE.Group();
      q.position.z = -0.34;
      p.add(q);
      glass(q, 1.62, 0.06, -0.34, 0.22, CYAN, VIOLET, 0.6);
      mesh(
        p,
        turned(
          [
            [1.68, -0.5],
            [1.98, -0.5],
            [1.98, 0.12],
            [1.68, 0.12],
          ],
          { c: 0.02 },
        ),
        m.black,
      );
      mesh(
        p,
        turned(
          [
            [1.98, -0.24],
            [2.1, -0.24],
            [2.1, -0.1],
            [1.98, -0.1],
          ],
          { c: 0.015 },
        ),
        m.brass,
      );
    });
    // ---- focus ring: straight knurl, real ridges
    part(
      'focus',
      1.1,
      -1.55,
      p => {
        const N = 88,
          geo = turned(
            [
              [2.72, -0.92],
              [3.2, -0.92],
              [3.2, 0.92],
              [2.72, 0.92],
            ],
            {
              c: 0.06,
              seg: N * 8,
              rmod: (t, r, z) =>
                r > 3.05 ? -0.105 * Math.pow(Math.abs(Math.sin((t * N) / 2)), 5) * (Math.abs(z) > 0.87 ? 0.0 : 1) : 0,
            },
          );
        geo.deleteAttribute('normal');
        geo.computeVertexNormals();
        mesh(p, geo, m.ring);
        for (const z of [-0.96, 0.96])
          mesh(
            p,
            turned(
              [
                [2.72, -0.03],
                [3.1, -0.03],
                [3.1, 0.03],
                [2.72, 0.03],
              ],
              { c: 0.01, seg: 160 },
            ),
            m.dark,
            z,
          );
        const th = [];
        for (let i = 0; i <= 22; i++) th.push([2.7 - (i % 2) * 0.05, 0.8 - i * 0.072]);
        mesh(p, revolve(th, 128, true), m.brass);
      },
      { spin: -0.8 },
    );
    // ---- half mirror, set at 45 degrees
    part('mirror', -1.55, -4.9, p => {
      const f = new THREE.Group();
      f.rotation.x = -Math.PI / 4;
      p.add(f);
      this.mirrorFrame = f;
      const s = new THREE.Shape();
      const rr = (S, w, h, r) => {
        S.moveTo(-w + r, -h);
        S.lineTo(w - r, -h);
        S.quadraticCurveTo(w, -h, w, -h + r);
        S.lineTo(w, h - r);
        S.quadraticCurveTo(w, h, w - r, h);
        S.lineTo(-w + r, h);
        S.quadraticCurveTo(-w, h, -w, h - r);
        S.lineTo(-w, -h + r);
        S.quadraticCurveTo(-w, -h, -w + r, -h);
      };
      rr(s, 1.42, 1.72, 0.22);
      const hole = new THREE.Path();
      rr(hole, 1.24, 1.54, 0.16);
      s.holes.push(hole);
      const fg = new THREE.ExtrudeGeometry(s, {
        depth: 0.07,
        bevelEnabled: true,
        bevelSize: 0.02,
        bevelThickness: 0.02,
        bevelSegments: 2,
        curveSegments: 10,
      });
      fg.translate(0, 0, -0.035);
      mesh(f, fg, m.steel);
      const film = glassMat(ROSE, CYAN, 1.3, 0.22);
      film.side = THREE.DoubleSide;
      const fm = mesh(f, new THREE.PlaneGeometry(2.5, 3.1), film);
      fm.renderOrder = 11;
      this.film = film;
    });
    // ---- sensor: sits above the mirror, a third of the light ends here
    part(
      'sensor',
      -1.55,
      -4.9,
      p => {
        const f = new THREE.Group();
        f.rotation.x = Math.PI / 2;
        p.add(f);
        mesh(f, new THREE.BoxGeometry(2.5, 1.9, 0.07), m.pcb);
        mesh(f, new THREE.BoxGeometry(2.02, 1.46, 0.08), m.black, 0.05);
        this.sensorMat = phys({
          color: 0x10242a,
          metalness: 0.85,
          roughness: 0.16,
          iridescence: 1,
          iridescenceIOR: 2.1,
          iridescenceThicknessMinimum: 420,
          iridescenceThicknessMaximum: 420,
          emissive: 0xffffff,
          emissiveIntensity: 0,
        });
        mesh(f, new THREE.PlaneGeometry(1.8, 1.2), this.sensorMat, 0.092);
        const cg = new THREE.InstancedMesh(new THREE.BoxGeometry(0.045, 0.12, 0.02), m.gold, 60),
          M4 = new THREE.Matrix4();
        for (let i = 0; i < 60; i++) {
          const sd = i < 30 ? 1 : -1,
            k = i % 30;
          M4.makeTranslation(-1.12 + k * 0.0772, sd * 0.86, 0.04);
          cg.setMatrixAt(i, M4);
        }
        f.add(cg);
        const chips = [
          [-1.12, 0.0, 0.16, 0.5],
          [1.13, 0.3, 0.14, 0.34],
          [1.13, -0.3, 0.14, 0.3],
        ];
        for (const [x, y, w, h] of chips) {
          const o = mesh(f, new THREE.BoxGeometry(w, h, 0.06), m.black, 0.06);
          o.position.x = x;
          o.position.y = y;
        }
        const fl = mesh(f, new THREE.BoxGeometry(0.9, 0.7, 0.015), m.brass, -0.03);
        fl.position.y = -1.25;
        fl.material = std({ color: 0xa8692c, metalness: 0.3, roughness: 0.5 });
      },
      { y: 2.0, ey: 3.9 },
    );
    // ---- battery, bent into a C so that light can pass through it
    part(
      'battery',
      -2.55,
      -8.05,
      p => {
        const a = 2.35,
          b = a + TAU - 1.55;
        const tx = canvas(2048, 512, (x, w, h) => {
          x.fillStyle = '#cfd8d5';
          x.fillRect(0, 0, w, h);
          x.fillStyle = '#0c1112';
          x.textAlign = 'center';
          for (const u of [0.16, 0.815]) {
            setFont(x, 600, 190);
            x.fillText('11 days', u * w, 300);
            setFont(x, 500, 48);
            x.fillText('No screen to feed', u * w, 390);
          }
          setFont(x, 500, 44);
          x.fillText('1,840 mAh  3.85 V  7.08 Wh', 0.49 * w, 280);
        });
        this.cellMat = std({ map: tx, roughness: 0.5, metalness: 0.05 });
        mesh(
          p,
          turned(
            [
              [2.18, -0.62],
              [2.72, -0.62],
              [2.72, 0.62],
              [2.18, 0.62],
            ],
            { c: 0.05, seg: 128, a0: a, a1: b },
          ),
          m.cell,
        );
        const lg = new THREE.CylinderGeometry(2.726, 2.726, 1.1, 128, 1, true, 0, b - a - 0.1);
        lg.rotateX(Math.PI / 2);
        const lb = mesh(p, lg, this.cellMat);
        lb.rotation.z = -Math.PI / 2 - ((b - a - 0.1) / 2 - Math.PI / 2);
        for (const t of [a, b]) {
          const o = mesh(p, new THREE.BoxGeometry(0.52, 0.06, 1.2), m.dark);
          o.position.set(Math.cos(t) * 2.45, Math.sin(t) * 2.45, 0);
          o.rotation.z = t;
        }
        for (const s of [-0.18, 0.18]) {
          const o = mesh(p, new THREE.BoxGeometry(0.1, 0.05, 0.22), m.gold, 0.72);
          o.position.x = Math.cos(a) * 2.45 + s;
          o.position.y = Math.sin(a) * 2.45;
        }
      },
      { spin: 0 },
    );
    // ---- shell: aperture scale, button, name
    part('shell', -1.7, -11.6, p => {
      mesh(
        p,
        turned(
          [
            [2.86, -1.72],
            [3.14, -1.72],
            [3.14, 1.78],
            [2.86, 1.78],
          ],
          { c: 0.04, seg: 192 },
        ),
        m.body,
      );
      mesh(
        p,
        turned(
          [
            [2.8, -1.7],
            [2.86, -1.7],
            [2.86, 1.76],
            [2.8, 1.76],
          ],
          { c: 0.005, seg: 128 },
        ),
        m.black,
      );
      const sc = (this.scale = canvas(4096, 512, x => this.drawScale(x, '#f2f4f3', '#9ad9cf')));
      this.scaleMat = std({
        map: sc,
        transparent: true,
        roughness: 0.5,
        metalness: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      const sg = new THREE.CylinderGeometry(3.146, 3.146, 3.2, 192, 1, true);
      sg.rotateX(Math.PI / 2);
      mesh(p, sg, this.scaleMat, 0.03).renderOrder = 3;
      mesh(
        p,
        turned(
          [
            [3.13, -0.02],
            [3.15, -0.02],
            [3.15, 0.02],
            [3.13, 0.02],
          ],
          { c: 0.004, seg: 192 },
        ),
        m.black,
        0.92,
      );
      const bt = new THREE.Group();
      bt.position.set(0, 3.12, -0.62);
      bt.rotation.x = -Math.PI / 2;
      p.add(bt);
      this.button = bt;
      mesh(
        bt,
        turned(
          [
            [0.4, -0.05],
            [0.56, -0.05],
            [0.56, 0.05],
            [0.4, 0.05],
          ],
          { c: 0.02, seg: 64 },
        ),
        m.steel,
      );
      const dish = [
        [0, 0.075],
        [0.12, 0.08],
        [0.24, 0.096],
        [0.33, 0.118],
        [0.375, 0.115],
        [0.392, 0.09],
        [0.395, -0.02],
      ];
      const d = mesh(bt, revolve(dish, 64, true), m.accent);
      this.cap = d;
    });
    // ---- eyepiece
    part('eyepiece', -3.45, -14.9, p => {
      mesh(
        p,
        turned(
          [
            [1.3, -0.42],
            [3.02, -0.42],
            [3.14, -0.3],
            [3.14, 0.1],
            [2.86, 0.16],
            [1.3, 0.16],
          ],
          { c: 0.04, seg: 160 },
        ),
        m.body,
      );
      mesh(
        p,
        turned(
          [
            [1.34, -0.82],
            [1.62, -0.9],
            [1.98, -0.62],
            [2.02, -0.4],
            [1.34, -0.4],
          ],
          { c: 0.07, seg: 128 },
        ),
        m.rubber,
      );
      const q = new THREE.Group();
      q.rotation.x = Math.PI;
      q.position.z = -0.3;
      p.add(q);
      glass(q, 1.28, 0.2, 0.1, 0.2, GREEN, VIOLET, 0.9).F.material.uniforms.uMark.value = 0.8;
    });
    for (const p of this.order) {
      p.position.set(0, p.userData.y, p.userData.z);
    }
    this.floor = null;
    this.explode(0);
    this.aperture(0.5);
    this.finish(0, true);
  }
  drawEngraving(x, ink = '#e9eeec', accent = '#9ad9cf') {
    const S = 2048,
      c = S / 2,
      k = S / 5.7;
    x.fillStyle = '#0a0b0b';
    x.fillRect(0, 0, S, S);
    const ring = (txt, r, a, size, w, col, track = 0) => {
      setFont(x, w, size);
      x.fillStyle = col;
      x.textBaseline = 'alphabetic';
      x.textAlign = 'center';
      const W = [...txt].map(ch => x.measureText(ch).width + track),
        tot = W.reduce((p, q) => p + q, 0);
      let t = a - tot / 2 / (r * k);
      [...txt].forEach((ch, i) => {
        t += W[i] / 2 / (r * k);
        x.save();
        x.translate(c, c);
        x.rotate(t);
        x.translate(0, -r * k);
        x.fillText(ch, 0, 0);
        x.restore();
        t += W[i] / 2 / (r * k);
      });
    };
    ring('ØYE 1', 2.33, 0, 150, 400, ink, 12);
    ring('32 mm  f/0.95', 2.355, 1.38, 108, 400, ink, 10);
    ring('Ø62', 2.355, 2.72, 108, 400, accent, 10);
    ring('No. 0417', 2.355, -2.62, 108, 400, ink, 10);
    ring('Made to look', 2.355, -1.28, 108, 400, ink, 10);
    x.strokeStyle = 'rgba(255,255,255,.10)';
    x.lineWidth = 3;
    x.beginPath();
    x.arc(c, c, 2.72 * k, 0, TAU);
    x.stroke();
  }
  drawScale(x, ink, accent) {
    const W = 4096,
      H = 512;
    x.clearRect(0, 0, W, H);
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    const at = deg => (((((deg + 90) / 360) % 1) + 1) % 1) * W; // degrees around the barrel
    const T = (s, d, y, px, w, col) => {
      setFont(x, w, px);
      x.fillStyle = col;
      x.save();
      x.translate(at(d), y);
      x.scale(1, 1);
      x.fillText(s, 0, 0);
      x.restore();
    };
    this._T = T;
    const F = ['0.95', '1.4', '2', '2.8', '4', '5.6', '8', '11', '16', '22'];
    for (const base of [90, 270])
      F.forEach((f, i) => {
        const d = base - 58 + i * 12.9;
        T(f, d, 80, 78, 400, f === '0.95' ? accent : ink);
        x.fillStyle = ink;
        x.fillRect(at(d) - 3, 128, 6, 26);
        if (i < 9) for (let q = 1; q < 3; q++) x.fillRect(at(d + q * 4.3) - 1.5, 134, 3, 14);
      });
    T('ØYE', 0, 362, 240, 400, ink);
    if (this.owner) T(this.owner, 180, 362, this.ownerFit(x).px, 400, ink);
    else T('ØYE', 180, 362, 240, 400, ink);
    for (const base of [90, 270])
      if (base === 90 || !this.owner || this.ownerFit(x).m < 740) T('32 mm', base - 42, 360, 74, 400, ink); // a long name needs the room
  }
  /** Engrave a name opposite the logo. It is drawn on a canvas, never used as markup. */
  engrave(name) {
    this.owner = name;
    this.etch();
    if (this.hot) this.glow();
  }
  etch() {
    const f = FINISHES[this.fin];
    this.drawScale(this.scale.image.getContext('2d'), f.ink, this.fin === 1 ? '#0f6f6a' : this.ui || '#9ad9cf');
    this.scale.needsUpdate = true;
  }
  /** how big the name can be, and where its last letter sits on the barrel (in radians from the middle of the name) */
  ownerFit(x) {
    const n = this.owner || '';
    setFont(x, 400, 100);
    const m = x.measureText(n).width / 100,
      px = Math.min(236, 980 / Math.max(m, 0.1)),
      one = [...n].pop() || '',
      w = (x.measureText(one).width * px) / 100,
      rtl = /[\u0590-\u08ff]/.test(n);
    return { px, m: m * px, w, rtl, turn: (((rtl ? -1 : 1) * (m * px - w)) / 2 / 4096) * TAU };
  }
  /** Letters glow while they are being cut. Set scaleMat.emissiveIntensity and let it cool. */
  forge() {
    this.hot = canvas(4096, 512, (x, w, h) => {
      x.fillStyle = '#000';
      x.fillRect(0, 0, w, h);
    });
    const m = this.scaleMat;
    m.emissive.set(0xff5a14);
    m.emissiveMap = this.hot;
    m.emissiveIntensity = 0;
    m.needsUpdate = true;
  }
  glow() {
    const x = this.hot.image.getContext('2d'),
      f = this.ownerFit(x),
      c = 4096 * 0.75;
    x.fillStyle = '#000';
    x.fillRect(0, 180, 4096, 332);
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    setFont(x, 400, f.px);
    x.fillStyle = '#2c2c2c';
    x.fillText(this.owner || '', c, 362);
    x.save();
    x.beginPath();
    x.rect(f.rtl ? c - f.m / 2 - 8 : c + f.m / 2 - f.w, 180, f.w + 8, 332);
    x.clip();
    x.fillStyle = '#fff';
    x.fillText(this.owner || '', c, 362);
    x.restore();
    this.hot.needsUpdate = true;
  }
  finish(i, now) {
    const f = FINISHES[i];
    this.fin = i;
    const c = new THREE.Color(f.body),
      r = new THREE.Color(f.ring);
    this.target = { c, r, rough: f.rough, metal: f.metal };
    if (now) {
      this.m.body.color.copy(c);
      this.m.ring.color.copy(r);
      this.m.body.roughness = f.rough;
      this.m.body.metalness = f.metal;
    }
    this.etch();
  }
  accent(hex) {
    this.ui = hex;
    this.m.accent.color.set(hex);
    const x = this.engraving.image.getContext('2d');
    this.drawEngraving(x, '#e9eeec', hex);
    this.engraving.needsUpdate = true;
    this.finish(this.fin, false);
  }
  explode(k, clear = 0, pass = 0, hold = 0) {
    // k: apart, pass: which groups have been left behind, clear: only the sensor stays
    const G = {
      bezel: 1,
      front: 1,
      retainer: 1,
      second: 1,
      iris: 2,
      doublet: 2,
      focus: 2,
      battery: 3,
      shell: 3,
      eyepiece: 3,
      mirror: 4,
    };
    for (const p of this.order) {
      const u = p.userData,
        g = G[p.name];
      let q = 0;
      if (g) {
        q = Math.min(1, Math.max(0, pass - (g - 1)));
        if (g === 4) q = Math.max(q, clear);
        q = q * q * (3 - 2 * q);
      }
      const dir = g === 3 || g === 4 ? -1 : 1;
      const w = hold && (g === undefined || g > 2) ? hold : 0;
      p.position.z = u.z + (u.ez - u.z) * k + dir * q * 30 - w * w * (3 - 2 * w) * 30;
      p.visible = q < 0.995;
      p.position.y = u.y + ((u.ey || u.y) - u.y) * k;
      p.rotation.z = u.spin * k;
    }
    const e = k;
    const w = Math.min(1, e * 2.2);
    this.m.brass.envMapIntensity = w;
    this.m.steel.envMapIntensity = 0.25 + 0.75 * w;
    this.m.dark.envMapIntensity = 0.35 + 0.65 * w;
    this.parts.retainer.scale.setScalar(1.09 - 0.09 * Math.min(1, e * 3));
    this.film.uniforms.uK.value = 1.3 * Math.min(1, e * 2);
    this.parts.sensor.visible = e > 0.02;
    if (e <= 0.02) this.parts.mirror.visible = this.parts.battery.visible = false;
    this.k = k;
  }
  aperture(o) {
    // 0 closed .. 1 wide open
    this.ap = o;
    this.irisMat.uniforms.uO.value = Math.pow(o, 0.92);
    this.irisMat.uniforms.uT.value = (1 - o) * 0.9;
  }
}
