/**
 * Pulsing Kerning Monolith.
 *
 * A tall centered column of single letters breathes smoothly in both vertical line-height and
 * horizontal tracking. Mona Sans's variable width and weight axes expand each glyph while
 * vertical row height, echo outlines and flanking calibration rails pulse in harmonious phase.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BREATH_PERIOD = 4.4; // seconds for a full vertical leading breath cycle
const MIN_LEADING = 0.86; // tightest vertical line-height multiplier
const MAX_LEADING = 1.48; // widest vertical line-height multiplier
const MIN_WIDTH = 78; // Mona Sans narrowest variable width (%)
const MAX_WIDTH = 125; // Mona Sans widest variable width (%)
const MIN_WEIGHT = 280; // variable weight at exhale
const MAX_WEIGHT = 820; // variable weight at peak inhale
const MAX_ECHO_SPREAD = 46; // horizontal px spread of the ghost tracking outlines
const PHASE_STEP = 0.22; // radians of wave delay per letter down the monolith
// ---------------------------------------------------------------------------------------------

const rows = [...document.querySelectorAll('[data-glyph]')];
const railLeft = document.querySelector('[data-rail-left]');
const railRight = document.querySelector('[data-rail-right]');
const subWord = document.querySelector('[data-subword]');
const leadingOut = document.querySelector('[data-leading]');
const widthOut = document.querySelector('[data-width]');
const trackingOut = document.querySelector('[data-tracking]');

const items = rows.map((row) => ({
  row,
  left: row.querySelector('[data-echo-l]'),
  right: row.querySelector('[data-echo-r]'),
}));

const lerp = (a, b, t) => a + (b - a) * t;
const startAt = performance.now() / 1000 - 0.5;

function render(nowSec) {
  const elapsed = nowSec - startAt;
  const omega = (Math.PI * 2) / BREATH_PERIOD;

  // Global breath drives the rails and readout; per-row wave ripples through the monolith.
  const globalV = 0.5 - 0.5 * Math.cos(elapsed * omega);
  const globalH = 0.5 - 0.5 * Math.cos(elapsed * omega - 0.65);

  const railHalf = lerp(56, 132, globalH);
  railLeft.style.transform = `translateX(${-railHalf.toFixed(1)}px)`;
  railRight.style.transform = `translateX(${railHalf.toFixed(1)}px)`;

  const subTracking = lerp(0.12, 0.68, globalH);
  subWord.style.letterSpacing = `${subTracking.toFixed(3)}em`;

  leadingOut.textContent = `${lerp(MIN_LEADING, MAX_LEADING, globalV).toFixed(2)} EM`;
  widthOut.textContent = `${Math.round(lerp(MIN_WIDTH, MAX_WIDTH, globalH))}%`;
  trackingOut.textContent = `+${subTracking.toFixed(2)} EM`;

  const mid = (items.length - 1) / 2;
  for (let i = 0; i < items.length; i++) {
    const waveV = 0.5 - 0.5 * Math.cos(elapsed * omega - i * PHASE_STEP);
    const waveH = 0.5 - 0.5 * Math.cos(elapsed * omega - 0.65 - Math.abs(i - mid) * 0.25);

    const lh = lerp(MIN_LEADING, MAX_LEADING, waveV);
    const wdth = lerp(MIN_WIDTH, MAX_WIDTH, waveH);
    const wght = lerp(MIN_WEIGHT, MAX_WEIGHT, waveH);
    const spread = lerp(6, MAX_ECHO_SPREAD, waveH);
    const echoAlpha = lerp(0.08, 0.52, waveH);

    const { row, left, right } = items[i];
    row.style.lineHeight = lh.toFixed(3);
    row.style.fontVariationSettings = `'wght' ${wght.toFixed(0)}, 'wdth' ${wdth.toFixed(1)}`;
    left.style.transform = `translateX(${-spread.toFixed(1)}px)`;
    right.style.transform = `translateX(${spread.toFixed(1)}px)`;
    left.style.opacity = echoAlpha.toFixed(2);
    right.style.opacity = echoAlpha.toFixed(2);
  }
}

document.fonts.ready.then(() => {
  render(performance.now() / 1000);
  const frame = (ms) => {
    render(ms / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
});
