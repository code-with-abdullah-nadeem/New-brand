// Eleven blades over everything. Every cut, between pages or inside one, goes through them.
// Plain WebGL, so that pages without 3D do not have to load a 3D library for it.
const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uK, uTurn, uDim; out vec4 o;
const float STEP = .571198664; // 2 pi / 11
void main(){
  float m = min(uRes.x, uRes.y) * .5; vec2 p = (gl_FragCoord.xy - .5 * uRes) / m; float px = 1.6 / m;
  float cor = length(uRes) / m * .5 + .12, Rb = cor * 1.55, open = (1. - uK) * cor, d = Rb - open;
  float eb = 0., bestA = 0., mx = -1e3;
  for (int i = 0; i < 11; i++) {
    float a = float(i) * STEP + uTurn, a2 = a + STEP;
    float e = length(p - d * vec2(cos(a), sin(a))) - Rb, e2 = length(p - d * vec2(cos(a2), sin(a2))) - Rb;
    if (e > -px && e2 <= 0.) { eb = e; bestA = a; }
    mx = max(mx, e);
  }
  float cov = uK > .999 ? 1. : smoothstep(-px, px, mx);
  float g = mix(.35, 1., .5 + .5 * cos(bestA - 2.2));
  vec3 col = vec3(.110, .126, .131) * (.55 + .75 * g) * (.80 + .20 * smoothstep(0., .55, eb));
  col += vec3(.75, .86, .88) * exp(-eb * eb / (px * px * 3.)) * .26 * g; // lit edge of each blade
  col *= 1. - .45 * exp(-max(eb - px * 2., 0.) * 9.) * (1. - g);          // it shades the one beneath
  col *= (1. - .30 * smoothstep(0., 2.4, length(p))) * uDim;
  o = vec4(col * cov, cov);
}`;

let canvas, gl, u;
function setup() {
  canvas = document.createElement('canvas');
  canvas.className = 'iris';
  canvas.setAttribute('aria-hidden', 'true');
  gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return false;
  const prog = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, VERT],
    [gl.FRAGMENT_SHADER, FRAG],
  ]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(prog, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
  u = Object.fromEntries(['uRes', 'uK', 'uTurn', 'uDim'].map(n => [n, gl.getUniformLocation(prog, n)]));
  document.body.append(canvas);
  return true;
}

/** k: 0 wide open, 1 shut. turn: how far the ring has been turned. dim: 0 black, 1 lit. */
export const iris = {
  k: 0,
  turn: 0,
  dim: 1,
  draw() {
    if (!canvas && !setup()) return;
    const s = iris;
    canvas.style.visibility = s.k > 0.0005 ? 'visible' : 'hidden';
    if (s.k <= 0.0005) return;
    const r = Math.min(devicePixelRatio || 1, 1.5),
      w = Math.round(innerWidth * r),
      h = Math.round(innerHeight * r);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.uniform2f(u.uRes, w, h);
    gl.uniform1f(u.uK, s.k);
    gl.uniform1f(u.uTurn, s.turn);
    gl.uniform1f(u.uDim, s.dim);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  },
};
