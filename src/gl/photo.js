import * as THREE from 'three';

/* A photograph with its depth kept: one full-screen quad that can be turned,
   zoomed and refocused after the fact. Blur grows with real defocus distance. */
const vert = /* glsl */ `void main(){ gl_Position = vec4(position.xy,0.,1.); }`;
const frag = /* glsl */ `
precision highp float;
uniform sampler2D tP, tD; uniform vec2 uRes, uFrac, uShift, uPar; uniform float uEye, uRot, uFocus, uAper, uAlpha, uGain, uTime, uVig;
out vec4 o;
const int N = TAPS;
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float inv(vec2 uv){ float d = textureLod(tD,uv,0.).r; return d*d; }
void main(){
  vec2 c = gl_FragCoord.xy/uRes - .5; float A = uRes.x/uRes.y;
  // turn in screen space, keep covering the frame while turning
  float cs = cos(uRot), sn = sin(uRot); vec2 q = vec2(c.x*A, c.y); q = vec2(q.x*cs+q.y*sn, -q.x*sn+q.y*cs); q.x /= A;
  vec2 uv = q*uFrac + .5 + uShift; vec2 pxs = uFrac/uRes;
  vec2 bd = smoothstep(vec2(0.),vec2(.0015),uv)*smoothstep(vec2(0.),vec2(.0015),1.-uv); 
  uv = clamp(uv,.001,.999);
  if(uPar!=vec2(0.)){ vec2 u0 = uv; for(int i=0;i<3;i++) uv = clamp(u0 + uPar*(textureLod(tD,uv,1.).r-.30),.001,.999); } // near things move more
  float d0 = inv(uv); float MAXR = min(uRes.x,uRes.y)*.034*uAper;
  float s0 = min(abs(d0-uFocus)*1.75,1.);
  vec3 col = pow(textureLod(tP,uv,0.).rgb,vec3(2.2)); float tot = 1.;
  if(uAper>.01){
    float lod = max(log2(MAXR*length(pxs*vec2(textureSize(tP,0)))/sqrt(float(N))*1.05),0.);
    float a0 = h21(gl_FragCoord.xy)*.9;
    for(int i=0;i<N;i++){
      float f = sqrt((float(i)+.6)/float(N)), a = float(i)*2.39996323 + a0;
      vec2 off = vec2(cos(a),sin(a))*f; float ro = uRot; off = vec2(off.x*cos(ro)-off.y*sin(ro), off.x*sin(ro)+off.y*cos(ro));
      vec2 t = clamp(uv + off*MAXR*pxs, .001, .999);
      float d = inv(t), s = min(abs(d-uFocus)*1.75,1.);
      if(d<d0-.02) s = min(s, s0*1.6);
      float w = smoothstep(f-.16,f+.06,s);
      vec3 k = pow(textureLod(tP,t,lod*min(s*1.6,1.)).rgb,vec3(2.2)); k *= 1.+1.6*pow(max(max(k.r,k.g),k.b),5.);
      col += mix(col/tot, k, w); tot += 1.;
    }
    col /= tot;
  }
  col *= uGain; col *= 1.-uVig*dot(c,c)*1.15;
  col = pow(max(col,0.),vec3(1./2.2)); col += (h21(gl_FragCoord.xy+fract(uTime)*77.)-.5)*.022;
  float er = length(vec2(c.x*A,c.y)*(A<1.?1./A:1.)); col *= 1.-smoothstep(uEye-.075,uEye,er); // the round edge of the eyepiece
  float al = uAlpha*bd.x*bd.y; o = vec4(col*al, al);
}`;
export class Photo {
  constructor(tex, depth, taps) {
    this.u = {
      tP: { value: tex },
      tD: { value: depth },
      uRes: { value: new THREE.Vector2(1, 1) },
      uFrac: { value: new THREE.Vector2(1, 1) },
      uShift: { value: new THREE.Vector2() },
      uPar: { value: new THREE.Vector2() },
      uEye: { value: 9 },
      uRot: { value: 0 },
      uFocus: { value: 0.3 },
      uAper: { value: 0 },
      uAlpha: { value: 0 },
      uGain: { value: 1 },
      uTime: { value: 0 },
      uVig: { value: 0.35 },
    };
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        defines: { TAPS: taps },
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
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 40;
  }
}

/* Eleven blades across the whole screen. Used to cut from one scene to the next. */
const bfrag = /* glsl */ `
precision highp float; uniform vec2 uRes, uC; uniform float uK, uTurn; uniform vec3 uTone; out vec4 o;
void main(){
  float m = min(uRes.x,uRes.y)*.5; vec2 p = (gl_FragCoord.xy-.5*uRes)/m - uC; float px = 1.6/m;
  float cor = length(uRes)/m*.5+.12; float Rb = cor*1.55; float open = (1.-uK)*cor; float d = Rb-open;
  float best = -1., eb = 0.; float bestA = 0.;
  for(int i=0;i<11;i++){ float a = float(i)*.571198664+uTurn; vec2 c = d*vec2(cos(a),sin(a)); float e = length(p-c)-Rb;
    float a2 = float(i+1)*.571198664+uTurn; vec2 c2 = d*vec2(cos(a2),sin(a2)); float e2 = length(p-c2)-Rb;
    if(e>-px && e2<=0.){ best = float(i); eb = e; bestA = a; } }
  float cov = 0.; float mx = -1e3; for(int i=0;i<11;i++){ float a = float(i)*.571198664+uTurn; mx = max(mx, length(p-d*vec2(cos(a),sin(a)))-Rb); }
  cov = smoothstep(-px,px,mx); if(uK>.999) cov = 1.;
  float sh = .5+.5*cos(bestA*1.-2.2); float g = mix(.35,1.,sh);
  vec3 col = uTone*(.55+.75*g) * (.80+.20*smoothstep(0.,.55,eb));
  col += vec3(.75,.86,.88)*exp(-eb*eb/(px*px*3.))*.26*g;      // lit edge of each blade
  col *= 1.-.45*exp(-max(eb-px*2.,0.)*9.)*(1.-g);              // it shades the one beneath
  col *= 1.-.30*smoothstep(0.,2.4,length(p));
  o = vec4(col*cov, cov);
}`;
export class Blades {
  constructor() {
    this.u = {
      uRes: { value: new THREE.Vector2(1, 1) },
      uC: { value: new THREE.Vector2() },
      uK: { value: 0 },
      uTurn: { value: 0 },
      uTone: { value: new THREE.Vector3(0.11, 0.126, 0.131) },
    };
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: vert,
        fragmentShader: bfrag,
        uniforms: this.u,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 90;
  }
}
