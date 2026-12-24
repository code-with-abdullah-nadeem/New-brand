import * as THREE from 'three';

const vert = /* glsl */ `void main(){ gl_Position = vec4(position.xy,0.,1.); }`;
/* Eleven blades across the whole picture, moved by the scroll. The cut between pages has its own copy in scripts/iris.js,
   because it also has to work on pages that do not load Three.js. */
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
