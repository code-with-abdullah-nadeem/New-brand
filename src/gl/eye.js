import * as THREE from 'three';

/* The living eye. One full-screen quad: an iris grown strand by strand
   (polar texture), lit in real time, with a pupil that really dilates. */
export const IRISES = [
  {
    name: 'Fjord',
    deep: [0.01, 0.05, 0.07],
    mid: [0.085, 0.33, 0.37],
    hi: [0.6, 0.86, 0.83],
    alt: [0.06, 0.23, 0.42],
    gold: [0.78, 0.42, 0.105],
    cream: [1, 0.8, 0.44],
    ui: '#9ad9cf',
  },
  {
    name: 'Moss',
    deep: [0.02, 0.045, 0.02],
    mid: [0.2, 0.3, 0.11],
    hi: [0.74, 0.8, 0.48],
    alt: [0.3, 0.28, 0.08],
    gold: [0.76, 0.42, 0.09],
    cream: [1, 0.8, 0.42],
    ui: '#c5d394',
  },
  {
    name: 'Honey',
    deep: [0.05, 0.018, 0.006],
    mid: [0.42, 0.17, 0.04],
    hi: [0.98, 0.7, 0.3],
    alt: [0.52, 0.26, 0.05],
    gold: [0.9, 0.48, 0.1],
    cream: [1, 0.86, 0.56],
    ui: '#f3c27e',
  },
  {
    name: 'Frost',
    deep: [0.016, 0.036, 0.07],
    mid: [0.19, 0.33, 0.5],
    hi: [0.8, 0.9, 0.98],
    alt: [0.28, 0.33, 0.54],
    gold: [0.7, 0.62, 0.44],
    cream: [0.96, 0.93, 0.82],
    ui: '#b9d6f2',
  },
];

const vert = /* glsl */ `void main(){ gl_Position = vec4(position.xy, 0., 1.); }`;
const frag = /* glsl */ `
precision highp float;
uniform sampler2D tA, tB;
uniform vec2 uRes, uC, uGaze, uLight;
uniform float uR, uPupil, uLid, uTime, uSoft, uAlpha, uGain, uHole, uCatch;
uniform vec3 cDeep, cMid, cHi, cAlt, cGold, cCream;
out vec4 o;
float h11(float p){ p = fract(p*.1031); p *= p+33.33; p *= p+p; return fract(p); }
float n1(float x, float per){ float i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(h11(mod(i,per)+7.), h11(mod(i+1.,per)+7.), f); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){
  float m = min(uRes.x, uRes.y)*.5;
  vec2 p = (gl_FragCoord.xy - .5*uRes)/m;
  float px = 1./m;
  // the ball turns: the iris slides and narrows, the reflections stay with the light
  vec2 g = uGaze*.30*uR;
  vec2 q = p - uC - g;
  float gl = length(uGaze); vec2 gd = gl>1e-4 ? uGaze/gl : vec2(1.,0.);
  float cs = cos(min(gl,1.)*.42);
  q += gd*dot(q,gd)*(1./cs-1.);
  float r = length(q)/uR;
  vec2 rad = q/max(length(q),1e-5), tan_ = vec2(-rad.y, rad.x);
  float a = atan(q.y,q.x)/6.2831853;
  // pupil: never a perfect circle
  float pr = uPupil*(1. + .010*(n1(a*9.+20.,9.)-.5) + .006*(n1(a*31.+60.,31.)-.5));
  float v = (r-pr)/max(1.-pr,.02);
  vec2 uv = vec2(a, clamp(v,.002,.998));
  vec2 dx = dFdx(uv), dy = dFdy(uv); dx.x -= floor(dx.x+.5); dy.x -= floor(dy.x+.5);
  float soft = 1. + uSoft*26.;
  dx *= soft; dy *= soft;
  float ton = textureGrad(tA, uv, dx, dy).r;
  vec2 hb = vec2(1.,.5), e = vec2(1.1/1536., 1.1/336.);
  float yv = clamp(uv.y, .012, .988);
  #define HGT(u,w) textureGrad(tB, vec2(u,(w)*.5), dx*hb, dy*hb).r
  float hA = HGT(a+e.x,yv)-HGT(a-e.x,yv), hV = HGT(a,min(yv+e.y,.99))-HGT(a,max(yv-e.y,.01));
  float pig = textureGrad(tB, vec2(a, yv*.5+.5), dx*hb, dy*hb).r;
  float ht = hA/(2.*e.x)/(6.2831853*max(r,.05)), hr = hV/(2.*e.y)/max(1.-pr,.2);
  vec3 N = normalize(vec3(-(rad*hr*.055 + tan_*ht*.030)/(1.+uSoft*3.), 1.));
  vec2 ld2 = uLight - p; vec3 L = normalize(vec3(ld2, .62));
  float dif = max(dot(N,L),0.);
  float bak = max(dot(N,normalize(vec3(-ld2,.9))),0.);
  // light that enters the cornea lands on the far side of the iris
  vec2 ln = normalize(uLight-uC-g+1e-4);
  float caus = pow(max(dot(rad,-ln)*.5+.5,0.),3.2)*smoothstep(pr,pr+.55*(1.-pr),r);
  float hue = n1(a*7.+35.,7.)*.6 + n1(a*17.+51.,17.)*.4;
  vec3 mid = mix(cMid, cAlt, smoothstep(.35,.8,hue)*.75);
  float k = pow(ton,1.12);
  vec3 col = k<.45 ? mix(cDeep, mid, k/.45) : mix(mid, cHi, (k-.45)/.55);
  vec3 brn = cGold*vec3(.20,.13,.08);
  float kg = pow(ton,1.65)*(.72+.50*n1(a*23.+77.,23.))*(.80+.35*smoothstep(0.,.30,v));
  vec3 gol = kg<.46 ? mix(brn, cGold, kg/.46) : mix(cGold, cCream, (kg-.46)/.54);
  float pg = smoothstep(.02,.95,pig)*(.80+.20*n1(a*13.+18.,13.));
  col = mix(col, gol, clamp(pg,0.,1.));
  float fall = mix(1.12,.62,smoothstep(.2,1.9,length(ld2)));
  col *= (.09 + 1.22*dif + .20*bak)*fall + 1.25*caus*(.30+.70*ton);
  col = mix(col, col*col*1.9, .34);
  // limbal ring, then the white of the eye falling into the dark
  float limb = smoothstep(1.015,.80,r); col *= mix(.03,1.,limb);
  float scl = smoothstep(.955,1.045,r);
  float ball = length(p-uC)/uR;
  vec3 white = vec3(.50,.60,.66)*(.015+.40*pow(max(1.-(ball-.93)*.78,0.),3.2));
  white *= .55+.45*dot(normalize(vec3((p-uC)/(uR*2.2),1.)), normalize(vec3(uLight-uC,.9)));
  white *= mix(1., .30, exp(-max(r-1.,0.)*7.));
  float vein = n1(a*83.+3.*r,83.)*n1(a*37.+9.,37.); white = mix(white, white*vec3(1.05,.70,.66), smoothstep(.45,.8,vein)*.35*smoothstep(1.05,1.5,r));
  col = mix(col, white, scl);
  // pupil edge
  float pe = smoothstep(pr-px/uR*1.5-.004-uSoft*.05, pr+px/uR*1.5+.004+uSoft*.05, r);
  vec3 inside = cDeep*.05*(1.-uHole);
  col = mix(inside, col, pe);
  float alpha = mix(1., pe, uHole);
  // wet surface: ring light with a bar across it (our mark), one tall window
  vec2 rp = (p-uC-g*.42 - ln*vec2(.36,.36)*uR - vec2(0.,.05)*uR)/uR;
  float bl = .010+uSoft*.05;
  float ringd = abs(length(rp)-.108)-.0145;
  vec2 rs = vec2(rp.x*.7071+rp.y*.7071, -rp.x*.7071+rp.y*.7071);
  float bar = max(abs(rs.y)-.0125, abs(rs.x)-.172);
  float mk = smoothstep(bl,-bl*.4,min(ringd,bar));
  float cre = smoothstep(.04,.0,abs(length((p-uC-g*.42)/uR+ln*vec2(.05,.06))-.80)-.03)*smoothstep(.25,.95,dot(rad,-ln));
  float cor = smoothstep(1.35,1.0,ball);
  col += uCatch*cor*(vec3(.93,.98,1.)*mk*1.15 + vec3(.60,.80,.86)*cre*.10);
  col += cor*vec3(.35,.55,.62)*.05*smoothstep(.55,1.05,r)*(1.-scl);
  alpha = max(alpha, clamp(uCatch*cor*mk,0.,1.));
  // lids: two soft curves meeting
  vec2 lp = (p-uC)/uR; float w = 1.- pow(abs(lp.x)/2.55, 2.); w = max(w,0.);
  float up = mix(-.30, 1.02, uLid)*pow(w,.62), lo = mix(-.30, -1.10, uLid)*pow(w,.80);
  float lb = .012+.10*(1.-uLid)+uSoft*.10;
  float open = smoothstep(-lb,lb*.8,up-lp.y)*smoothstep(-lb,lb*.8,lp.y-lo)*smoothstep(0.,.06,uLid);
  col *= mix(.10,1.,smoothstep(.0,.46,up-lp.y)) * mix(.45,1.,smoothstep(0.,.20,lp.y-lo));
  col *= open; alpha = mix(1., alpha, open);
  // dark-room falloff
  col *= smoothstep(2.35,.55,ball);
  col *= uGain;
  col = col/(1.+max(max(col.r,col.g),col.b)*.28)*1.18;
  col = pow(max(col,0.), vec3(1./2.05));
  col += (h21(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.030*(.4+col.g);
  col *= uAlpha; alpha *= uAlpha;
  o = vec4(max(col,0.), alpha);
}`;

export class Eye {
  constructor(texA, texB) {
    for (const t of [texA, texB]) {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.ClampToEdgeWrapping;
      t.colorSpace = THREE.NoColorSpace;
      t.flipY = false;
      t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.anisotropy = 4;
      t.needsUpdate = true;
    }
    const p = IRISES[0];
    this.u = {
      tA: { value: texA },
      tB: { value: texB },
      uRes: { value: new THREE.Vector2(1, 1) },
      uC: { value: new THREE.Vector2(0, 0) },
      uGaze: { value: new THREE.Vector2() },
      uLight: { value: new THREE.Vector2(-0.5, 0.7) },
      uR: { value: 0.86 },
      uPupil: { value: 0.3 },
      uLid: { value: 1 },
      uTime: { value: 0 },
      uSoft: { value: 0 },
      uAlpha: { value: 1 },
      uGain: { value: 1 },
      uHole: { value: 0 },
      uCatch: { value: 1 },
      cDeep: { value: new THREE.Vector3(...p.deep) },
      cMid: { value: new THREE.Vector3(...p.mid) },
      cHi: { value: new THREE.Vector3(...p.hi) },
      cAlt: { value: new THREE.Vector3(...p.alt) },
      cGold: { value: new THREE.Vector3(...p.gold) },
      cCream: { value: new THREE.Vector3(...p.cream) },
    };
    this.mat = new THREE.ShaderMaterial({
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
      blendEquation: THREE.AddEquation,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 50;
  }
  palette(i) {
    const p = IRISES[i % IRISES.length];
    this.u.cDeep.value.set(...p.deep);
    this.u.cMid.value.set(...p.mid);
    this.u.cHi.value.set(...p.hi);
    this.u.cAlt.value.set(...p.alt);
    this.u.cGold.value.set(...p.gold);
    this.u.cCream.value.set(...p.cream);
    return p;
  }
}
