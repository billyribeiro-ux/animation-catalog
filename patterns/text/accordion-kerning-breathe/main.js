/**
 * Accordion Kerning Breathe.
 * A wide sans-serif wordmark rhythmically expands and contracts its letter-spacing and
 * variable width axis while bounding horizontal rules dynamically track its rendered width.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PERIOD = 3.6; // seconds for one full inhale-exhale kerning cycle
const MIN_SPACING = -0.02; // em letter-spacing at peak contraction
const MAX_SPACING = 0.42; // em letter-spacing at peak expansion
const MIN_WIDTH = 92; // Mona Sans variable width (%) when contracted
const MAX_WIDTH = 122; // Mona Sans variable width (%) when expanded
const MIN_WEIGHT = 440; // Mona Sans weight when contracted
const MAX_WEIGHT = 620; // Mona Sans weight when expanded
// ---------------------------------------------------------------------------------------------

const wordmark = document.querySelector('[data-wordmark]');
const topRule = document.querySelector('[data-rule="top"]');
const bottomRule = document.querySelector('[data-rule="bottom"]');
const metaRow = document.querySelector('[data-meta]');
const trackVal = document.querySelector('[data-track-val]');
const phaseVal = document.querySelector('[data-phase-val]');
const widthVal = document.querySelector('[data-width-val]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const TWO_PI = Math.PI * 2;
const startTime = performance.now();

function applyState(seconds) {
  const angle = (seconds / PERIOD) * TWO_PI;
  const wave = reduced ? 0.45 : 0.5 - 0.5 * Math.cos(angle);
  const derivative = Math.sin(angle);

  const spacing = MIN_SPACING + (MAX_SPACING - MIN_SPACING) * wave;
  const widthAxis = MIN_WIDTH + (MAX_WIDTH - MIN_WIDTH) * wave;
  const weightAxis = MIN_WEIGHT + (MAX_WEIGHT - MIN_WEIGHT) * wave;

  // Offset trailing letter-spacing via negative margin-right so visual centering stays true.
  wordmark.style.letterSpacing = `${spacing.toFixed(4)}em`;
  wordmark.style.paddingLeft = `${Math.max(0, spacing).toFixed(4)}em`;
  wordmark.style.fontVariationSettings = `'wght' ${weightAxis.toFixed(1)}, 'wdth' ${widthAxis.toFixed(1)}`;

  const rect = wordmark.getBoundingClientRect();
  const measured = Math.max(220, Math.min(window.innerWidth * 0.9, rect.width));
  const px = `${measured.toFixed(1)}px`;

  topRule.style.width = px;
  bottomRule.style.width = px;
  metaRow.style.width = `${Math.max(320, measured).toFixed(1)}px`;

  const sign = spacing >= 0 ? '+' : '';
  trackVal.textContent = `TRACK ${sign}${spacing.toFixed(2)}EM`;
  phaseVal.textContent = derivative >= 0 ? 'EXPANDING' : 'CONTRACTING';
  widthVal.textContent = `${Math.round(measured)} PX`;
}

function frame(now) {
  applyState((now - startTime) / 1000);
  if (!reduced) requestAnimationFrame(frame);
}

document.fonts.ready.then(() => {
  applyState(0);
  if (!reduced) requestAnimationFrame(frame);
});

window.addEventListener('resize', () => {
  applyState((performance.now() - startTime) / 1000);
});
