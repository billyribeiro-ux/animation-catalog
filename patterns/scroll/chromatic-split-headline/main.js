/**
 * Chromatic Split Headline.
 *
 * A pinned monumental display headline separates into cyan and magenta optical ghost layers
 * peaking at mid-scroll, then snaps back into crisp locked alignment at scroll completion
 * while corner registration brackets tighten around the wordmark.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the optical shift lags behind scroll
const PEAK_OFFSET_X = 24; // horizontal channel split in pixels at mid-scroll
const PEAK_OFFSET_Y = 7; // vertical channel split in pixels at mid-scroll
const PEAK_SKEW = 2.6; // subtle shear in degrees at peak chromatic dispersion
const SCALE_START = 0.88; // starting headline scale at scroll 0
const SCALE_END = 1.05; // locked final headline scale at scroll 1
// ---------------------------------------------------------------------------------------------

const stack = document.querySelector('[data-stack]');
const cyan = document.querySelector('[data-cyan]');
const magenta = document.querySelector('[data-magenta]');
const core = document.querySelector('[data-core]');
const corners = [...document.querySelectorAll('[data-corner]')];
const note = document.querySelector('[data-note]');
const deltaEl = document.querySelector('[data-delta]');
const phaseEl = document.querySelector('[data-phase]');
const specEl = document.querySelector('[data-spec]');
const pctEl = document.querySelector('[data-pct]');
const fill = document.querySelector('[data-fill]');

function renderChromatic(p) {
  // Smooth bell curve peaking cleanly at p = 0.5 and zeroing out at p = 1.
  const bell = Math.pow(Math.sin(p * Math.PI), 1.25);
  // Small initial offset at p = 0 so the final lock at p = 1 is demonstrably crisper.
  const drift = (1 - p) * 2.5;
  const dx = bell * PEAK_OFFSET_X + drift;
  const dy = bell * PEAK_OFFSET_Y + drift * 0.25;
  const skew = bell * PEAK_SKEW;
  const scale = SCALE_START + (SCALE_END - SCALE_START) * p;

  gsap.set(stack, { scale });
  gsap.set(cyan, { x: -dx, y: -dy, skewX: -skew, opacity: 0.2 + bell * 0.78 });
  gsap.set(magenta, { x: dx, y: dy, skewX: skew, opacity: 0.2 + bell * 0.78 });
  gsap.set(core, { opacity: 1 - bell * 0.36 });

  // Corner registration marks expand at peak split and lock crisp at end.
  const insetShift = (1 - p) * 28 + bell * 18;
  corners.forEach((c) => {
    const k = c.dataset.corner;
    const sx = k.includes('l') ? -insetShift : insetShift;
    const sy = k.includes('t') ? -insetShift : insetShift;
    gsap.set(c, {
      x: sx,
      y: sy,
      borderColor: p > 0.88 ? '#ffffff' : bell > 0.45 ? '#00e5ff' : 'rgba(245, 247, 250, 0.35)',
    });
  });

  // Final lock caption settles cleanly in the last quarter of the scroll.
  const lockAlpha = gsap.utils.clamp(0, 1, (p - 0.72) / 0.22);
  gsap.set(note, { opacity: lockAlpha, y: (1 - lockAlpha) * 14 });

  deltaEl.textContent = `${dx.toFixed(1).padStart(4, '0')} PX`;
  pctEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
  gsap.set(fill, { scaleX: p });

  if (p < 0.22) {
    phaseEl.textContent = '01 · Initial Calibration';
    specEl.textContent = `C -${dx.toFixed(0)} · M +${dx.toFixed(0)} · TRACKING`;
  } else if (p < 0.78) {
    phaseEl.textContent = '02 · Peak Dispersion';
    specEl.textContent = `C -${dx.toFixed(0)} · M +${dx.toFixed(0)} · SPLIT ACTIVE`;
  } else {
    phaseEl.textContent = '03 · Optical Lock';
    specEl.textContent = 'C 00 · M 00 · CRISP LOCK';
  }
}

const state = { progress: 0 };
renderChromatic(0);

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, {
  progress: 1,
  duration: 1,
  ease: 'none',
  onUpdate: () => renderChromatic(state.progress),
});
