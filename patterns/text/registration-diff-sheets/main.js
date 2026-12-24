/**
 * Registration Diff Sheets.
 * Three translucent laid-paper printings of a sentence slide into exact optical register on
 * scroll. As the witnesses align, differing words—two swapped verbs and a moved comma—stamp
 * in revision red on the top sheet while the variant counter and bottom apparatus tick in lockstep.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the registration slide lags behind scroll
const FAN_SPREAD_X = 188; // horizontal pixel offset of outer sheets when out of register
const FAN_SPREAD_Y = 42; // vertical pixel offset of outer sheets when out of register
const STAMP_THRESHOLDS = [0.28, 0.44, 0.74]; // scroll progress where each variant stamps
// ---------------------------------------------------------------------------------------------

const stageEl = document.querySelector('[data-stage]');
const sheetEls = [...document.querySelectorAll('[data-sheet]')];
const variantEls = [...document.querySelectorAll('[data-variant]')];
const vboxEls = [...document.querySelectorAll('[data-vbox]')];
const vtagEls = [...document.querySelectorAll('[data-vtag]')];
const appEls = [...document.querySelectorAll('[data-app]')];
const countEl = document.querySelector('[data-count]');
const deltaEl = document.querySelector('[data-delta]');
const pillEl = document.querySelector('[data-pill]');

const SHEET_STARTS = [
  { x: -FAN_SPREAD_X, y: -FAN_SPREAD_Y, rot: -5.2 },
  { x: 14, y: 12, rot: 1.6 },
  { x: FAN_SPREAD_X, y: FAN_SPREAD_Y, rot: 4.8 },
];

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => t * t * (3 - 2 * t);

function render(rawP) {
  const p = clamp01(rawP);
  // Sheets glide into register across 0 -> 0.92 and hold locked from 0.92 -> 1.0
  const alignT = smooth(clamp01(p / 0.92));
  const remaining = 1 - alignT;

  sheetEls.forEach((el, i) => {
    const s = SHEET_STARTS[i];
    // Tiny 2px paper-edge step when fully registered so all three folio layers remain tangible
    const endX = (i - 1) * 2;
    const endY = (i - 1) * 2;
    gsap.set(el, {
      x: endX + (s.x - endX) * remaining,
      y: endY + (s.y - endY) * remaining,
      rotation: s.rot * remaining,
    });
  });

  // Stamp or un-stamp each variant cleanly across a short 0.08 progress window
  let stampedCount = 0;
  STAMP_THRESHOLDS.forEach((threshold, i) => {
    const local = clamp01((p - threshold) / 0.08);
    const stamped = local >= 0.5;
    if (stamped) stampedCount += 1;

    variantEls[i].classList.toggle('is-stamped', stamped);
    appEls[i].classList.toggle('is-stamped', stamped);

    const ease = smooth(local);
    gsap.set(vboxEls[i], {
      opacity: ease,
      scale: 1.16 - 0.16 * ease,
      rotation: -2.4 + 1.2 * ease,
    });
    gsap.set(vtagEls[i], {
      opacity: ease,
      y: 6 * (1 - ease),
    });
  });

  // Update counter & registration gauge
  const deltaPx = Math.round(FAN_SPREAD_X * remaining);
  const locked = deltaPx === 0;
  countEl.textContent = String(stampedCount).padStart(2, '0');
  deltaEl.textContent = locked ? 'Δ 0 px · ALIGNED' : `Δ ${deltaPx} px`;
  pillEl.textContent = locked
    ? 'IN REGISTER'
    : stampedCount > 0
      ? 'ALIGNING'
      : 'OUT OF REGISTER';
  pillEl.classList.toggle('is-locked', locked);
  stageEl.classList.toggle('is-registered', locked);
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = { p: 0 };

render(0);

gsap.to(state, {
  p: 1,
  ease: 'none',
  duration: 1,
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduced ? true : SCRUB,
  },
  onUpdate: () => render(state.p),
});
