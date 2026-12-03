/**
 * Zebra stripe clip headline.
 * Alternating black-and-white horizontal bands sweep in counter-phase across a giant wordmark,
 * inverting foreground and background contrast on the fly using synchronized clipped copies.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BAND_COUNT = 7; // number of horizontal zebra strips spanning the viewport
const PERIOD = 4.6; // seconds for a full horizontal sweep cycle
const PHASE_STAGGER = 0.58; // phase offset in radians between adjacent bands
const MIN_WIDTH_PCT = 24; // minimum horizontal coverage of a dark inversion band (%)
const MAX_WIDTH_PCT = 74; // maximum horizontal coverage of a dark inversion band (%)
const BAND_TOP_PCT = 14; // vertical start (%) of the banded region
const BAND_BOTTOM_PCT = 86; // vertical end (%) of the banded region
// ---------------------------------------------------------------------------------------------

const poster = document.querySelector('[data-poster]');
const base = document.querySelector('[data-base]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const TWO_PI = Math.PI * 2;

const spanH = BAND_BOTTOM_PCT - BAND_TOP_PCT;
const stripH = spanH / BAND_COUNT;
const bands = [];

for (let i = 0; i < BAND_COUNT; i++) {
  const clone = base.cloneNode(true);
  clone.classList.remove('base');
  clone.classList.add('invert');
  clone.removeAttribute('data-base');
  clone.setAttribute('aria-hidden', 'true');
  poster.appendChild(clone);

  const top = BAND_TOP_PCT + i * stripH;
  const bottom = 100 - (top + stripH);
  bands.push({
    el: clone,
    index: i,
    top,
    bottom,
    dir: i % 2 === 0 ? 1 : -1,
    cycleLabel: clone.querySelector('[data-cycle]'),
  });
}

const baseCycleLabel = base.querySelector('[data-cycle]');

function render(seconds) {
  const angle = ((seconds % PERIOD) / PERIOD) * TWO_PI;
  const deg = Math.round(((angle / TWO_PI) * 360) % 360);
  const label = `SWEEP ${String(deg).padStart(3, '0')}°`;
  baseCycleLabel.textContent = label;

  for (const band of bands) {
    band.cycleLabel.textContent = label;
    const phase = angle * band.dir + band.index * PHASE_STAGGER;
    const travel = 0.5 + 0.5 * Math.sin(phase);
    const widthPct = MIN_WIDTH_PCT + (MAX_WIDTH_PCT - MIN_WIDTH_PCT) * (0.5 + 0.5 * Math.cos(phase * 0.85 + band.index));
    const leftPct = travel * (100 - widthPct);
    const rightPct = Math.max(0, 100 - leftPct - widthPct);

    band.el.style.clipPath = `inset(${band.top.toFixed(2)}% ${rightPct.toFixed(2)}% ${band.bottom.toFixed(2)}% ${leftPct.toFixed(2)}%)`;
  }
}

render(0.4);

if (!reduced) {
  const start = performance.now();
  gsap.ticker.add(() => {
    const elapsed = (performance.now() - start) / 1000;
    render(elapsed + 0.4);
  });
}
