/**
 * Font custom axis loop.
 *
 * Continuously loops a named OpenType variable axis end to end across stacked display rows
 * using `font-variation-settings`. Configured here for Mona Sans's `wdth` axis (75–125) with
 * paired `wght` contrast; swap `AXIS_TAG`, `AXIS_MIN`, and `AXIS_MAX` for any custom axis
 * (such as `ROND`, `CASL`, or `SOFT`).
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const AXIS_TAG = 'wdth'; // four-character OpenType axis tag (e.g. 'wdth', 'ROND', 'CASL')
const AXIS_MIN = 75; // minimum axis value
const AXIS_MAX = 125; // maximum axis value
const LOOP_SEC = 3.2; // seconds for a full end-to-end ping-pong cycle
const ROW_OFFSET = 1.15; // phase offset in radians between stacked rows
const WEIGHT_MIN = 320; // paired weight at AXIS_MIN
const WEIGHT_MAX = 820; // paired weight at AXIS_MAX
// ---------------------------------------------------------------------------------------------

const words = [...document.querySelectorAll('[data-axis-word]')];
const vals = [...document.querySelectorAll('[data-axis-val]')];
const fill = document.querySelector('[data-fill]');
const leadVal = document.querySelector('[data-lead-val]');
const axisName = document.querySelector('[data-axis-name]');
const tagBadge = document.querySelector('[data-tag]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

axisName.textContent = `'${AXIS_TAG}'`;
tagBadge.textContent = `'${AXIS_TAG}' ${AXIS_MIN}–${AXIS_MAX}`;

const startMs = performance.now();

function render(elapsedSec) {
  const omega = (Math.PI * 2) / LOOP_SEC;

  words.forEach((word, index) => {
    const phase = 0.5 - 0.5 * Math.cos(elapsedSec * omega - index * ROW_OFFSET);
    const axisValue = AXIS_MIN + (AXIS_MAX - AXIS_MIN) * phase;
    const weight = WEIGHT_MIN + (WEIGHT_MAX - WEIGHT_MIN) * phase;

    word.style.fontVariationSettings = `'${AXIS_TAG}' ${axisValue.toFixed(2)}, 'wght' ${weight.toFixed(1)}`;
    vals[index].textContent = axisValue.toFixed(0).padStart(3, '0');

    if (index === 0) {
      leadVal.textContent = axisValue.toFixed(1);
      fill.style.transform = `scaleX(${phase.toFixed(4)})`;
    }
  });
}

render(0.2);

if (!reduced) {
  gsap.ticker.add(() => {
    render((performance.now() - startMs) / 1000 + 0.2);
  });
}
