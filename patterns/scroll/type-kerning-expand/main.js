/**
 * Type kerning expand: scrubs letter-spacing, variable width axis, and scale on a pinned display
 * headline while widening matching typographic calipers and background grid columns.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MIN_TRACKING_EM = -0.04; // starting letter-spacing in em
const MAX_TRACKING_EM = 0.34; // expanded letter-spacing in em at scroll 100%
const MIN_SCALE = 0.94; // starting headline scale
const MAX_SCALE = 1.16; // final headline scale
const MIN_WIDTH_PCT = 92; // Mona Sans variable width at scroll 0
const MAX_WIDTH_PCT = 122; // Mona Sans variable width at scroll 100%
const SCRUB = 0.85; // seconds the motion lags behind scroll
// ---------------------------------------------------------------------------------------------

const wrap = document.querySelector('[data-wrap]');
const lines = gsap.utils.toArray('[data-line]');
const grid = document.querySelector('[data-grid]');
const caliperTop = document.querySelector('[data-caliper]');
const caliperBottom = document.querySelector('[data-caliper-bottom]');
const trackingOut = document.querySelector('[data-tracking]');
const spanOut = document.querySelector('[data-span-readout]');
const scaleOut = document.querySelector('[data-scale-readout]');
const pctOut = document.querySelector('[data-pct]');

const state = { progress: 0 };

function apply(p) {
  const ls = MIN_TRACKING_EM + (MAX_TRACKING_EM - MIN_TRACKING_EM) * p;
  const sc = MIN_SCALE + (MAX_SCALE - MIN_SCALE) * p;
  const wdth = MIN_WIDTH_PCT + (MAX_WIDTH_PCT - MIN_WIDTH_PCT) * p;

  // Adding matching paddingLeft compensates for CSS trailing letter-spacing on the last glyph.
  lines.forEach((line, idx) => {
    const lineLs = idx === 0 ? ls : ls * 0.88;
    line.style.letterSpacing = `${lineLs.toFixed(4)}em`;
    line.style.paddingLeft = `${Math.max(0, lineLs).toFixed(4)}em`;
    if (idx === 0) {
      line.style.fontStretch = `${wdth.toFixed(1)}%`;
    }
  });

  gsap.set(wrap, { scale: sc });
  gsap.set(grid, { scaleX: 0.85 + 0.5 * p });

  const measuredW = Math.round(lines[0].getBoundingClientRect().width);
  const clampedW = Math.max(260, Math.min(window.innerWidth * 0.88, measuredW));
  caliperTop.style.width = `${clampedW}px`;
  caliperBottom.style.width = `${clampedW}px`;

  const sign = ls >= 0 ? '+' : '';
  trackingOut.textContent = `${sign}${ls.toFixed(2)}em`;
  spanOut.textContent = `WIDTH ${measuredW} PX`;
  scaleOut.textContent = `SCALE ${sc.toFixed(2)}× · WDTH ${Math.round(wdth)}%`;
  pctOut.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
}

document.fonts.ready.then(() => apply(state.progress));
apply(0);

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(state, {
  progress: 1,
  onUpdate: () => apply(state.progress),
});

window.addEventListener('resize', () => apply(state.progress));
