/**
 * Kinetic stairstep indent.
 * Five lines of display copy ride a continuous traveling wave that modulates each line's
 * horizontal offset and left-margin guide rule to form a living typographic staircase.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PERIOD = 4.0; // seconds for one full horizontal wave cycle
const PHASE_STEP = 0.68; // radians of phase lag between consecutive lines
const MAX_INDENT_RATIO = 0.78; // share of available row slack used at wave peak
const STAIR_BIAS = 0.28; // baseline stairstep slant blended into the wave
const RULE_GAP = 14; // px gap between the horizontal guide rule and the line text
// ---------------------------------------------------------------------------------------------

const rows = [...document.querySelectorAll('[data-step]')].map((el, index) => ({
  index,
  track: el.querySelector('.step-track'),
  line: el.querySelector('[data-line]'),
  rule: el.querySelector('[data-rule]'),
  px: el.querySelector('[data-px]'),
  slack: 240,
}));
const phaseReadout = document.querySelector('[data-phase]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const TWO_PI = Math.PI * 2;
const COUNT = rows.length;

function measure() {
  for (const row of rows) {
    const trackW = row.track.clientWidth;
    const lineW = row.line.scrollWidth;
    row.slack = Math.max(40, (trackW - lineW - 12) * MAX_INDENT_RATIO);
  }
}

function render(seconds) {
  const angle = ((seconds % PERIOD) / PERIOD) * TWO_PI;
  const deg = Math.round(((angle / TWO_PI) * 360) % 360);
  phaseReadout.textContent = `${String(deg).padStart(3, '0')}°`;

  for (const row of rows) {
    const stair = row.index / (COUNT - 1);
    const wave = 0.5 + 0.5 * Math.sin(angle - row.index * PHASE_STEP);
    const blend = wave * (1 - STAIR_BIAS) + stair * STAIR_BIAS;
    const offset = Math.round(blend * row.slack);
    const ruleW = Math.max(0, offset - RULE_GAP);

    gsap.set(row.line, { x: offset });
    row.rule.style.width = `${ruleW}px`;
    row.px.textContent = `${String(offset).padStart(3, '0')}px`;
  }
}

measure();
render(0);

window.addEventListener('resize', () => {
  measure();
  if (reduced) render(0.6);
});

if (!reduced) {
  const start = performance.now();
  gsap.ticker.add(() => {
    const elapsed = (performance.now() - start) / 1000;
    render(elapsed);
  });
} else {
  render(0.6);
}
