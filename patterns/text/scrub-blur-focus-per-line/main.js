/**
 * Blur focus per line. Each line measures its own distance to the vertical centre of the
 * viewport every frame: the closest line is sharp and fully lit, neighbours fall away into
 * blur and dimness. A per-line lerp keeps the focus moving smoothly through scroll jumps.
 */
// --- Tunables ---------------------------------------------------------------------------------
const RANGE = 0.42; // fraction of viewport height that counts as the focus zone
const BLUR = 7; // maximum blur in px for a line far from centre
const MIN_OPACITY = 0.16; // opacity of the most distant line
const LERP = 0.14; // per-frame easing toward the target focus
const FOCUS_COLOR = '#d08b5b'; // index colour of the line that is in focus
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const lines = [...document.querySelectorAll('[data-lines] .line')].map((el) => ({
  el,
  no: el.querySelector('.no'),
  cur: reduced ? 1 : 0,
}));

const tick = () => {
  const vh = window.innerHeight;
  for (const l of lines) {
    if (!reduced) {
      const r = l.el.getBoundingClientRect();
      const d = Math.abs(r.top + r.height / 2 - vh / 2) / (vh * RANGE);
      const t = Math.max(0, 1 - d);
      l.cur += (t - l.cur) * LERP;
    }
    const c = l.cur;
    l.el.style.filter = c > 0.999 ? 'none' : `blur(${((1 - c) * BLUR).toFixed(2)}px)`;
    l.el.style.opacity = (MIN_OPACITY + (1 - MIN_OPACITY) * c).toFixed(3);
    l.no.style.color = c > 0.78 ? FOCUS_COLOR : '';
  }
  requestAnimationFrame(tick);
};
requestAnimationFrame(tick);
