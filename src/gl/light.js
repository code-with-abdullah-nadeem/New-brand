import * as THREE from 'three';
import { BEAM, LEFT } from './lens.js';

/* The light that goes through the lens.
   Its way is written once, in GLSL, and three things follow it: a soft body (the beam), fine threads inside it,
   and the dust in the air that makes a beam visible in the first place.
   t runs from 0 (the sky) over .34 (front glass), .44 (blades) and .60 (half mirror)
   to .74 (sensor, way 1) or over .80 (eyepiece) to 1 (your eye, way 2). */
const WAY = /* glsl */ `
uniform float uAp, uGap, uSky; uniform vec3 uLeft;
const float M = -4.9;
vec2 axis(float t){                                       // place on the axis, and how far the beam has narrowed
  float z5 = .5 - uGap, k5 = .52 - uGap*.0324;
  vec2 a = vec2(30.,1.), b = vec2(7.25,1.); float q = t/.34;
  if(t>.34){ a = b; b = vec2(6.8,.97); q = (t-.34)/.01; }
  if(t>.35){ a = vec2(6.8,.97); b = vec2(4.25,.74); q = (t-.35)/.05; }
  if(t>.40){ a = vec2(4.25,.74); b = vec2(2.35,.58); q = (t-.40)/.04; }
  if(t>.44){ a = vec2(2.35,.58); b = vec2(z5,k5); q = (t-.44)/.04; }
  if(t>.48){ a = vec2(z5,k5); b = vec2(M,.217); q = (t-.48)/.12; }
  vec2 r = mix(a,b,clamp(q,0.,1.)); r.x = min(r.x,uSky);
  if(r.x>2.35) r.y = mix(r.y, .58+(r.x-2.35)*.0842, uLeft.x); // glass that has been left behind bends nothing
  r.y = mix(r.y, .217+(r.x-M)*.0605, uLeft.y);
  return r;
}
vec3 way(float t, vec2 d, float kind){
  if(t>.4400005) d *= min(1., uAp*${(1 / (BEAM * LEFT.blades)).toFixed(4)});   // the blades take the outside away
  if(t<=.6){ vec2 r = axis(t); vec2 p = d*r.y; return vec3(p, r.x - p.y*clamp((t-.48)/.12,0.,1.)); }
  vec3 m = vec3(d*.217, M-d.y*.217);                      // the mirror stands at 45 degrees
  if(kind<1.5) return mix(m, vec3(0.,3.82,M), clamp((t-.6)/.14,0.,1.));
  vec3 e = vec3(-d*.34,-14.9);
  return t<=.8 ? mix(m,e,(t-.6)/.2) : mix(e, vec3(-d*mix(.34,2.85,uLeft.z),-60.), (t-.8)/.2);
}`;
const LIT = /* glsl */ `
uniform float uP, uTail, uGain, uTime; uniform vec3 uTone;
float lit(float t){ return smoothstep(uP, uP-.02, t)*smoothstep(uTail-.06, uTail+.02, t); }
float front(float t){ float q = (t-uP+.014)/.016; return exp(-q*q)*step(t,uP); }`;

const bodyVert = /* glsl */ `${WAY}
varying vec3 vP, vN; varying float vT, vR, vK, vA;
void main(){ float t = position.x, a = position.y; vA = a; vK = position.z; vT = t; vec2 d = vec2(cos(a),sin(a));
  vP = way(t, d*${BEAM.toFixed(2)}, vK);
  vec3 r = vK>.5 && vK<1.5 ? vec3(vP.x,0.,vP.z-M) : vec3(vP.xy,0.);
  vR = length(r); vN = vR>1e-4 ? r/vR : vec3(d,0.);
  gl_Position = projectionMatrix*modelViewMatrix*vec4(vP,1.); }`;
/* How much lit air you look through: the chord across the beam, times how crowded the light is there.
   The shafts are noise around the beam. Seen from the lens they never change place, so they run as straight as light does. */
const bodyFrag = /* glsl */ `precision highp float; ${LIT}
uniform vec3 uCam; uniform float uEnd; varying vec3 vP, vN; varying float vT, vR, vK, vA;
float h1(float p){ p = fract(p*.1031); p *= p+33.33; p *= p+p; return fract(p); }
float ring(float n, float move, float seed){ float x = vA*n/6.2831853+move, i = floor(x), f = fract(x); return mix(h1(mod(i,n)+seed), h1(mod(i+1.,n)+seed), f*f*(3.-2.*f)); }
void main(){
  vec3 A = vK>.5 && vK<1.5 ? vec3(0.,1.,0.) : vec3(0.,0.,1.);
  vec3 V = normalize(uCam-vP), X = V - A*dot(V,A); float s = length(X), c = dot(normalize(vN), X/max(s,1e-4));
  if(c<=0.) discard;
  float shaft = .46*ring(22.,uTime*.05,7.) + .34*ring(61.,-uTime*.09,41.) + .20*ring(149.,uTime*.13,97.);
  float I = (.72*c*c + .28*c*c*c*c)*(.42+1.16*shaft)/(max(s,.35)*(vR+.16));
  I *= lit(vT)*(1.+front(vT)*1.4)*smoothstep(uEnd, uEnd-.05, vT);
  if(vK>1.5) I *= .8*smoothstep(1.,.86,vT);
  vec3 col = uTone*I*uGain*.38; gl_FragColor = vec4(col/(1.+max(max(col.r,col.g),col.b)*.5),1.); }`;

const threadVert = /* glsl */ `${WAY}
attribute vec3 aSeg; attribute vec2 aEnd; uniform vec2 uRes; uniform float uWidth; varying vec3 vS; varying vec2 vD;
void main(){ vec2 d = position.xy; float seed = position.z, far = length(d);
  mat4 mvp = projectionMatrix*modelViewMatrix;
  vec4 a = mvp*vec4(way(aSeg.x+1e-5,d,aSeg.z),1.), b = mvp*vec4(way(aSeg.y,d,aSeg.z),1.);
  vec2 n = (b.xy/b.w-a.xy/a.w)*uRes; float l = length(n); n = l>1e-4 ? vec2(-n.y,n.x)/l : vec2(0.,1.);
  gl_Position = aEnd.x<.5 ? a : b;
  gl_Position.xy += n*aEnd.y*uWidth*(.7+.6*seed)/uRes*2.*gl_Position.w;
  vS = vec3(aEnd.y, mix(aSeg.x,aSeg.y,aEnd.x), seed); vD = vec2(far/${BEAM.toFixed(2)}, aSeg.z); }`;
const threadFrag = /* glsl */ `precision highp float; ${LIT}
uniform float uEnd; varying vec3 vS; varying vec2 vD;
void main(){ float s = abs(vS.x), t = vS.y, k = vS.z;
  float line = exp(-s*s*26.) + exp(-s*s*5.)*.16;
  float run = .84 + .16*sin(t*(46.+k*30.) - uTime*(.9+k) + k*50.); // it is never quite still, but a gentle hand: more, and neighbours seem to bend
  vec3 tint = mix(vec3(1.), mix(vec3(.62,.80,1.), vec3(1.,.74,.42), step(.5,fract(k*7.3))), smoothstep(.72,1.,vD.x)*.8*smoothstep(.33,.42,t));
  float on = lit(t)*smoothstep(uEnd, uEnd-.05, t); if(vD.y>1.5) on *= .8*smoothstep(1.,.86,t);
  vec3 c = uTone*tint*line*(run*on*(.12+.88*k*k*k) + front(t)*.5)*uGain*.22*smoothstep(1.,.82,s);
  gl_FragColor = vec4(c,1.); }`;

const dustVert = /* glsl */ `${WAY}
attribute vec2 aAt; uniform float uTime, uSize; varying float vT, vB;
void main(){ float k = position.z, w = uTime*(.10+.12*k)+k*40.;
  float t = aAt.x + .006*sin(w*.7); vec2 d = position.xy + .10*vec2(sin(w),cos(w*1.3));
  float gate = min(1., uAp*${(1 / (BEAM * LEFT.blades)).toFixed(4)}), in_ = t>.44 ? step(length(d), gate*${BEAM.toFixed(2)}) : 1.;
  vT = t; vB = pow(.5+.5*sin(w*5.+k*90.),3.)*in_; vec4 p = modelViewMatrix*vec4(way(t, t>.44 ? d/max(gate,.01) : d, aAt.y),1.);
  gl_Position = projectionMatrix*p; gl_PointSize = in_*uSize*(.45+.75*k*k)*min(1.6,24./-p.z); }`;
const dustFrag = /* glsl */ `precision highp float; ${LIT}
uniform float uEnd; varying float vT, vB; void main(){ vec2 q = gl_PointCoord*2.-1.; float r = dot(q,q); if(r>1.) discard;
  gl_FragColor = vec4(uTone*exp(-r*4.5)*vB*lit(vT)*smoothstep(uEnd,uEnd-.05,vT)*min(uGain,1.2)*.85,1.); }`;

const SUN = [1, 0.965, 0.88],
  DUSK = [0.5, 0.68, 1];
const attr = (g, name, data, size) => g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
/** the same little spread every time, so that a still picture of it can be repeated */
const seeded = n => {
  let s = n;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

export class Light {
  constructor(lite) {
    this.u = {
      uRes: { value: new THREE.Vector2(1, 1) },
      uCam: { value: new THREE.Vector3() },
      uTone: { value: new THREE.Vector3(...SUN) },
      uLeft: { value: new THREE.Vector3() },
      uP: { value: 0 },
      uTail: { value: -0.12 },
      uEnd: { value: 2 },
      uGain: { value: 1 },
      uTime: { value: 0 },
      uAp: { value: 1 },
      uGap: { value: 0 },
      uSky: { value: 30 },
      uWidth: { value: 5 },
      uSize: { value: 3 },
    };
    this.group = new THREE.Group();
    this.group.visible = false;
    const add = (Type, geometry, vertexShader, fragmentShader, order) => {
      const o = new Type(
        geometry,
        new THREE.ShaderMaterial({
          vertexShader,
          fragmentShader,
          uniforms: this.u,
          transparent: true,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      o.frustumCulled = false;
      o.renderOrder = order;
      this.group.add(o);
      return o;
    };
    add(THREE.Mesh, this.body(lite ? 36 : 56), bodyVert, bodyFrag, 20);
    add(THREE.Mesh, this.threads(lite ? 30 : 44), threadVert, threadFrag, 21);
    add(THREE.Points, this.dust(lite ? 90 : 170), dustVert, dustFrag, 22);
    this.v = new THREE.Vector3();
  }
  body(seg) {
    const p = [],
      ix = [];
    const strip = (stops, kind) => {
      stops.forEach((t, i) => {
        for (let s = 0; s <= seg; s++) p.push(t, (s / seg) * Math.PI * 2, kind);
        if (i)
          for (let s = 0, b = p.length / 3 - 2 * (seg + 1), n = seg + 1; s < seg; s++)
            ix.push(b + s, b + s + 1, b + n + s, b + n + s, b + s + 1, b + n + s + 1);
      });
    };
    const run = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
    strip([...run(0, 0.34, 10), 0.35, 0.4, 0.44], 0);
    strip([0.440001, 0.48, ...run(0.5, 0.6, 5)], 0);
    strip(run(0.600001, 0.74, 8), 1);
    strip([...run(0.600001, 0.8, 16), ...run(0.82, 1, 5)], 2);
    const g = new THREE.BufferGeometry();
    attr(g, 'position', p, 3);
    g.setIndex(ix);
    return g;
  }
  threads(n) {
    const p = [],
      seg = [],
      end = [],
      ix = [],
      rnd = seeded(417);
    const cuts = [
      [0, 0.17, 0],
      [0.17, 0.34, 0],
      [0.34, 0.35, 0],
      [0.35, 0.4, 0],
      [0.4, 0.44, 0],
      [0.44, 0.48, 0],
      [0.48, 0.6, 0],
      [0.6, 0.74, 1],
      [0.6, 0.8, 2],
      [0.8, 1, 2],
    ];
    for (let i = 0; i < n; i++) {
      const r = BEAM * 0.985 * Math.sqrt((i + 0.5) / n),
        a = i * 2.399963,
        k = rnd();
      for (const c of cuts) {
        const b = p.length / 3;
        for (const e of [0, 1])
          for (const s of [-1, 1]) {
            p.push(r * Math.cos(a), r * Math.sin(a), k);
            seg.push(...c);
            end.push(e, s);
          }
        ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
      }
    }
    const g = new THREE.BufferGeometry();
    attr(g, 'position', p, 3);
    attr(g, 'aSeg', seg, 3);
    attr(g, 'aEnd', end, 2);
    g.setIndex(ix);
    return g;
  }
  dust(n) {
    const p = [],
      at = [],
      rnd = seeded(1021);
    for (let i = 0; i < n; i++) {
      const r = BEAM * 0.94 * Math.sqrt(rnd()),
        a = rnd() * 6.283,
        way2 = i % 5 === 0;
      p.push(r * Math.cos(a), r * Math.sin(a), rnd());
      at.push(way2 ? 0.62 + rnd() * 0.3 : 0.2 + rnd() * 0.4, way2 ? 2 : 0);
    }
    const g = new THREE.BufferGeometry();
    attr(g, 'position', p, 3);
    attr(g, 'aAt', at, 2);
    return g;
  }
  /** ray: what the scroll says about the light. pose: how the lens stands in its way. */
  set(ray, pose, { t, cam, lens, dpr }) {
    const u = this.u,
      root = lens.root,
      on = ray.p > 0 && ray.g > 0.01,
      ease = q => {
        q = Math.min(1, Math.max(0, q));
        return q * q * (3 - 2 * q);
      };
    this.group.visible = on;
    const tone = SUN.map((s, i) => DUSK[i] + (s - DUSK[i]) * ray.sun),
      gain = ray.g * (0.52 + 0.48 * ray.sun);
    u.uTone.value.set(...tone);
    u.uGain.value = gain;
    u.uP.value = ray.p;
    u.uTail.value = ray.tail;
    u.uEnd.value = ray.end;
    u.uTime.value = t;
    u.uAp.value = Math.pow(pose.ap, 0.92) * 1.7;
    u.uGap.value = pose.gap;
    u.uLeft.value.set(ease(pose.pass), ease(pose.pass - 1), ease(pose.pass - 2));
    // the sky is far away, but never behind the camera
    const depth = z => -this.v.set(0, 0, z).applyMatrix4(root.matrixWorld).applyMatrix4(cam.matrixWorldInverse).z,
      d0 = depth(0),
      slope = depth(1) - d0;
    u.uSky.value = slope < -1e-3 ? Math.min(30, (d0 - 5) / -slope) : 30;
    u.uCam.value.setFromMatrixPosition(cam.matrixWorld);
    root.worldToLocal(u.uCam.value);
    const near = 30 / d0;
    u.uWidth.value = 4.4 * dpr * Math.min(1.5, Math.max(0.7, near));
    u.uSize.value = 4.4 * dpr;
    lens.shine(on ? ray.p : 0, gain, tone, Math.min(1, u.uAp.value / (BEAM * LEFT.blades)));
  }
}
