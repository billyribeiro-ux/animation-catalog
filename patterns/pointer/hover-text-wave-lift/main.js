/**
 * Gaussian wave lift. The headline is split into per-character spans and a smoothed pointer
 * drives a one-dimensional Gaussian window across it: a character's lift, variable weight and
 * colour are read from exp(-(dx/sigma)^2), so letters swell and rise in a soft travelling
 * crest directly beneath the hand and settle as it leaves. Character centers are read live
 * each frame because the weight changes reflow the line.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 9;          // per-second lerp rate of the pointer the wave follows
const SIGMA_SHARE = 0.115; // wave width as a share of the viewport width
const LIFT1 = 0.5;         // crest lift of the wide line, as a share of its font size
const LIFT2 = 0.28;        // crest lift of the serif line, as a share of its font size
const W1 = [300, 900];     // variable weight range of the wide line
const W2 = [400, 700];     // variable weight range of the serif line
const INK = [26, 22, 16];  // resting colour
const ACCENT = [191, 70, 29]; // crest colour
// ---------------------------------------------------------------------------------------------

const line1 = document.querySelector('[data-wave="1"]');
const line2 = document.querySelector('[data-wave="2"]');
const readout = document.querySelector('[data-readout]');

const chars = [];
for (const [el, line] of [[line1, 1], [line2, 2]]) {
  const text = el.textContent;
  el.textContent = '';
  for (const glyph of text) {
    const span = document.createElement('span');
    span.className = 'ch';
    span.textContent = glyph === ' ' ? '\u00A0' : glyph;
    el.appendChild(span);
    if (glyph !== ' ') chars.push({ el: span, line });
  }
}

let lift1 = 40;
let lift2 = 22;
function measure() {
  lift1 = parseFloat(getComputedStyle(line1).fontSize) * LIFT1;
  lift2 = parseFloat(getComputedStyle(line2).fontSize) * LIFT2;
}
measure();
window.addEventListener('resize', measure);

let tx = -4000;
let ty = -4000;
let px = tx;
let py = ty;
window.addEventListener('pointermove', (event) => {
  tx = event.clientX;
  ty = event.clientY;
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const k = 1 - Math.exp(-FOLLOW * dt);
  px += (tx - px) * k;
  py += (ty - py) * k;

  const sigma = Math.max(90, window.innerWidth * SIGMA_SHARE);
  for (const c of chars) {
    const r = c.el.getBoundingClientRect();
    const t = (r.left + r.width / 2 - px) / sigma;
    const g = Math.exp(-(t * t));
    const lift = (c.line === 1 ? lift1 : lift2) * g;
    const range = c.line === 1 ? W1 : W2;
    const weight = Math.round(range[0] + (range[1] - range[0]) * g);
    const cr = (INK[0] + (ACCENT[0] - INK[0]) * g) | 0;
    const cg = (INK[1] + (ACCENT[1] - INK[1]) * g) | 0;
    const cb = (INK[2] + (ACCENT[2] - INK[2]) * g) | 0;
    c.el.style.transform = `translateY(${(-lift).toFixed(2)}px)`;
    c.el.style.fontWeight = String(weight);
    c.el.style.color = `rgb(${cr}, ${cg}, ${cb})`;
  }

  readout.textContent = `crest x ${String(Math.max(0, Math.round(px))).padStart(4, '0')} · lift ${String(Math.round(lift1)).padStart(2, '0')} px`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
