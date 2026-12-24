// The privacy page reads your own browser back to you, and can empty it.
import { gsap, $, $$, html, LIVE, EYES, store, sound, smooth, enter } from './core.js';
const rows = $$('#kept li');
const show = () =>
  rows.forEach(r => {
    const v = store.get(r.dataset.key),
      on = v !== null && v !== '[]' && v !== '';
    $('.v', r).textContent = on ? 'Kept' : 'Empty';
    r.classList.toggle('on', on);
  });
function wipe() {
  try {
    for (const s of [localStorage, sessionStorage]) for (const k of Object.keys(s)) if (k.startsWith('oye-')) s.removeItem(k);
  } catch {
    /* storage is off, so there is nothing to wipe */
  }
  sound.play('shut');
  const say = () => {
    show();
    html.style.setProperty('--iris', EYES[0]);
    $('#pH').textContent = 'We never met.';
    $('#wipeP').textContent = 'Done. All of it is gone.';
  };
  if (!LIVE) {
    say();
    return;
  }
  gsap
    .timeline()
    .to('#pH,#kept .v', { opacity: 0, filter: 'blur(18px)', duration: 0.4, stagger: 0.02, ease: 'power2.in' })
    .add(say)
    .to('#pH,#kept .v', { opacity: 1, filter: 'blur(0px)', duration: 0.9, stagger: 0.02 });
  gsap.fromTo('#flash', { opacity: 0.7 }, { opacity: 0, duration: 0.8 });
}
show();
$('#wipe').addEventListener('click', wipe);
if (LIVE) {
  smooth();
  window.oye = { gsap };
  enter(null, t => t.from('.plain > *', { y: 40, opacity: 0, duration: 0.9, stagger: 0.07, clearProps: 'transform,opacity' }, 0));
}
