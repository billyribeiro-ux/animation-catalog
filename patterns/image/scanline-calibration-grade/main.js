/**
 * Scanline calibration grade.
 * A bright horizontal calibration rule sweeps top-to-bottom on scroll, clipping a richly
 * contrast-graded plate over a flat matte log master with live colorist scope telemetry.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const START_LINE = 0.1; // starting vertical fraction (0..1) so graded preview peeks at top
const END_LINE = 1.0; // ending vertical fraction (0..1) when full plate is graded
const SCRUB = 0.6; // seconds the calibration rule lags behind scroll
const RAW_CONTRAST = 0.46; // flat matte display contrast readout value
const GRADED_CONTRAST = 1.38; // final contrast readout value
const RAW_SAT = 0.18; // flat matte display saturation readout value
const GRADED_SAT = 1.48; // final saturation readout value
// ---------------------------------------------------------------------------------------------

const monitor = document.querySelector('[data-monitor]');
const graded = document.querySelector('[data-graded]');
const scanline = document.querySelector('[data-scanline]');
const pill = document.querySelector('[data-pill]');
const rawBadge = document.querySelector('[data-raw-badge]');
const contrastOut = document.querySelector('[data-contrast]');
const satOut = document.querySelector('[data-sat]');
const pctOut = document.querySelector('[data-pct]');

let monitorH = 500;
const state = { line: START_LINE };

function applyLine(frac) {
  const clamped = Math.max(0, Math.min(1, frac));
  const bottomClip = (1 - clamped) * 100;
  graded.style.clipPath = `inset(0% 0% ${bottomClip.toFixed(3)}% 0%)`;
  scanline.style.transform = `translate3d(0, ${(clamped * monitorH).toFixed(2)}px, 0)`;
  scanline.style.opacity = clamped > 0.992 ? '0' : '1';
  rawBadge.style.opacity = clamped > 0.88 ? '0' : '1';

  const pct = Math.round(clamped * 100);
  pill.textContent = `LINE ${String(pct).padStart(3, '0')}%`;
  pctOut.textContent = `${String(pct).padStart(3, '0')}%`;
  contrastOut.textContent = (RAW_CONTRAST + (GRADED_CONTRAST - RAW_CONTRAST) * clamped).toFixed(2);
  satOut.textContent = (RAW_SAT + (GRADED_SAT - RAW_SAT) * clamped).toFixed(2);
}

function measure() {
  monitorH = Math.max(1, monitor.getBoundingClientRect().height);
  applyLine(state.line);
}

new ResizeObserver(measure).observe(monitor);
measure();

const tl = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(state, {
  line: END_LINE,
  duration: 1,
  ease: 'none',
  onUpdate() {
    applyLine(state.line);
  },
});
