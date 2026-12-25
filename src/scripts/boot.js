// Runs before the first paint. The page is written as a still version that works on its own;
// this decides whether the moving version may take over.
(function (d, w) {
  var h = d.documentElement,
    asked = null,
    given = false;
  // 'on': drawn by a graphics chip. 'slow': the browser would have to draw 3D without one. 'off': no 3D at all.
  var SOFT = ['swiftshader', 'llvmpipe', 'softpipe', 'software', 'basic render'];
  function probe(strict) {
    try {
      var c = d.createElement('canvas').getContext('webgl2', strict ? { failIfMajorPerformanceCaveat: true } : {});
      if (!c) return false;
      var i = c.getExtension('WEBGL_debug_renderer_info'),
        n = String(c.getParameter(i ? i.UNMASKED_RENDERER_WEBGL : c.RENDERER)).toLowerCase();
      var x = c.getExtension('WEBGL_lose_context');
      if (x) x.loseContext();
      return (
        !strict ||
        !SOFT.some(function (k) {
          return n.indexOf(k) >= 0;
        })
      );
    } catch (e) {
      return false;
    }
  }
  var gl = probe(true) ? 'on' : probe(false) ? (w.__gpu ? 'on' : 'slow') : 'off';
  try {
    given = !!w.sessionStorage.getItem('oye-still');
  } catch (e) {
    /* storage is off */
  }
  try {
    asked = w.localStorage.getItem('oye-motion');
  } catch (e) {
    /* storage is off */
  }
  if (given) gl = 'off';
  h.dataset.gl = gl;
  if (/[?&]still\b/.test(w.location.search)) asked = '0';
  var less = w.matchMedia('(prefers-reduced-motion:reduce)').matches,
    off = asked === '0' && h.dataset.page !== 'try'; // on that page nothing moves unless you move it
  if (gl !== 'off' && !off && (asked === '1' || (gl === 'on' && !less))) {
    h.classList.remove('calm');
    h.classList.add('boot');
    // if the main script never arrives, give the reader the still page instead of a black one
    w.oyeFallback = w.setTimeout(function () {
      if (h.classList.contains('boot')) {
        h.classList.remove('boot');
        h.classList.add('calm');
      }
    }, 15000);
  } else h.dataset.still = gl === 'off' ? 'off' : off ? 'asked' : gl === 'slow' ? 'slow' : 'less'; // why it stands still
})(document, window);
