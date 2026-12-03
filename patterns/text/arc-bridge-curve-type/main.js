/**
 * Arc bridge curve type.
 * Display lettering follows a live quadratic SVG Bezier arch whose control point breathes
 * smoothly up and down, continuously modulating span curvature and apex telemetry.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PERIOD = 3.2; // seconds for one full arch breathing cycle
const BASELINE_Y = 278; // vertical anchor coordinate of the two bridge piers in viewBox units
const MIN_ARCH_LIFT = 22; // gentle minimum control-point lift above the baseline (low arch)
const MAX_ARCH_LIFT = 250; // tall peak control-point lift above the baseline (high arch)
const SUB_OFFSET = 58; // vertical spacing between the primary headline arch and caption arch
// ---------------------------------------------------------------------------------------------

const curvePath = document.querySelector('[data-curve]');
const subPath = document.querySelector('[data-subcurve]');
const guidePath = document.querySelector('[data-guide]');
const sagitta = document.querySelector('[data-sagitta]');
const apexDot = document.querySelector('[data-apex]');
const angleEl = document.querySelector('[data-angle]');
const riseEl = document.querySelector('[data-rise]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const TWO_PI = Math.PI * 2;

function render(seconds) {
  const phase = ((seconds % PERIOD) / PERIOD) * TWO_PI;
  const breath = 0.5 + 0.5 * Math.sin(phase);
  const lift = MIN_ARCH_LIFT + (MAX_ARCH_LIFT - MIN_ARCH_LIFT) * breath;
  const cy = BASELINE_Y - lift;
  const midY = 0.5 * BASELINE_Y + 0.5 * cy; // quadratic Bezier apex at t = 0.5
  const risePx = Math.round(BASELINE_Y - midY);
  const slopeDeg = (Math.atan2(lift, 490) * 180) / Math.PI;

  const mainD = `M 110 ${BASELINE_Y} Q 600 ${cy.toFixed(1)} 1090 ${BASELINE_Y}`;
  const subY = BASELINE_Y + SUB_OFFSET;
  const subCy = subY - lift * 0.72;
  const subD = `M 150 ${subY} Q 600 ${subCy.toFixed(1)} 1050 ${subY}`;

  curvePath.setAttribute('d', mainD);
  guidePath.setAttribute('d', mainD);
  subPath.setAttribute('d', subD);
  sagitta.setAttribute('y1', String(BASELINE_Y));
  sagitta.setAttribute('y2', midY.toFixed(1));
  apexDot.setAttribute('cy', midY.toFixed(1));

  riseEl.textContent = `+${String(risePx).padStart(3, '0')} PX`;
  angleEl.textContent = `+${slopeDeg.toFixed(1).padStart(4, '0')}°`;
}

render(0.2);

if (!reduced) {
  const start = performance.now();
  gsap.ticker.add(() => {
    const elapsed = (performance.now() - start) / 1000;
    render(elapsed + 0.2);
  });
}
