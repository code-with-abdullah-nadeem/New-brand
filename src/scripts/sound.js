/* Small mechanical sounds, made on the spot. Off until somebody asks for them. */
let ac = null,
  out = null,
  on = false,
  nz = null;
const init = () => {
  if (ac) return;
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return;
  ac = new C();
  out = ac.createGain();
  out.gain.value = 0.5;
  const c = ac.createDynamicsCompressor();
  out.connect(c);
  c.connect(ac.destination);
  nz = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
  const d = nz.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
};
const burst = (t, f, q, g, dur, type = 'bandpass') => {
  const s = ac.createBufferSource();
  s.buffer = nz;
  s.loop = true;
  const b = ac.createBiquadFilter();
  b.type = type;
  b.frequency.value = f;
  b.Q.value = q;
  const a = ac.createGain();
  a.gain.setValueAtTime(0, t);
  a.gain.linearRampToValueAtTime(g, t + 0.002);
  a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(b);
  b.connect(a);
  a.connect(out);
  s.start(t, Math.random() * 0.3);
  s.stop(t + dur + 0.02);
};
const tone = (t, f0, f1, g, dur, type = 'sine') => {
  const o = ac.createOscillator(),
    a = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  a.gain.setValueAtTime(0, t);
  a.gain.linearRampToValueAtTime(g, t + 0.004);
  a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(a);
  a.connect(out);
  o.start(t);
  o.stop(t + dur + 0.02);
};
const kit = {
  tick(t) {
    burst(t, 5200, 9, 0.35, 0.018);
    tone(t, 1900, 900, 0.06, 0.02, 'triangle');
  },
  shut(t) {
    burst(t, 2600, 1.6, 0.9, 0.035);
    tone(t, 210, 70, 0.5, 0.07);
    burst(t + 0.062, 3400, 2, 0.7, 0.03);
    burst(t + 0.07, 900, 1, 0.5, 0.06);
    tone(t + 0.064, 160, 60, 0.35, 0.08);
  },
  focus(t) {
    tone(t, 2350, 2350, 0.09, 0.06);
    tone(t + 0.1, 2350, 2350, 0.09, 0.08);
    burst(t, 700, 3, 0.12, 0.22);
  },
  tap(t, k = 1) {
    tone(t, 300 * k, 120 * k, 0.42, 0.12);
    burst(t, 1500, 1, 0.16, 0.02);
  },
  ring(t) {
    for (let i = 0; i < 9; i++) burst(t + i * 0.034 + i * i * 0.0016, 3600 + i * 160, 8, 0.2, 0.016);
    burst(t, 420, 0.8, 0.16, 0.42, 'lowpass');
  },
};
export const sound = {
  start() {
    init();
    if (!ac) return false;
    on = true;
    ac.resume();
    return true;
  },
  toggle() {
    if (!on) return this.start();
    on = false;
    return false;
  },
  play(n, k) {
    if (!on || !ac || ac.state !== 'running') return;
    try {
      kit[n](ac.currentTime + 0.005, k);
    } catch {
      /* sound is a bonus */
    }
  },
  hush() {
    if (ac && on) ac.suspend();
  },
};
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && ac && on) ac.resume();
});
