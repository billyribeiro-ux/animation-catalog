/**
 * Duotone split band title.
 * A horizontal color-inversion bar glides vertically across a stacked display headline on scroll,
 * splitting every glyph cleanly into two contrasting tones via a synchronized clip-path overlay.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the inversion band lags behind scroll
const BAND_HEIGHT_PCT = 16; // vertical height of the horizontal inversion bar (% of viewport)
const START_TOP_PCT = 25; // top position (%) of the bar at scroll 0 so top-row glyphs split
const END_TOP_PCT = 48; // top position (%) of the bar at scroll 100% so bottom-row glyphs split
// ---------------------------------------------------------------------------------------------

const invertPlane = document.querySelector('[data-invert]');
const edges = document.querySelector('[data-edges]');
const tag = document.querySelector('[data-tag]');
const readoutBase = document.querySelector('[data-readout-base]');
const readoutInv = document.querySelector('[data-readout-inv]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const state = { progress: 0 };

function render(progress) {
  const p = Math.max(0, Math.min(1, progress));
  const topPct = START_TOP_PCT + (END_TOP_PCT - START_TOP_PCT) * p;
  const bottomPct = Math.max(0, 100 - (topPct + BAND_HEIGHT_PCT));
  const centerPct = Math.round(topPct + BAND_HEIGHT_PCT * 0.5);

  invertPlane.style.clipPath = `inset(${topPct.toFixed(2)}% 0% ${bottomPct.toFixed(2)}% 0%)`;
  edges.style.top = `${topPct.toFixed(2)}%`;
  edges.style.height = `${BAND_HEIGHT_PCT}%`;

  const label = `AXIS Y ${String(centerPct).padStart(2, '0')}%`;
  readoutBase.textContent = label;
  readoutInv.textContent = label;
  tag.textContent = `SPLIT ${String(centerPct).padStart(2, '0')}%`;
}

render(reduced ? 0.5 : 0);

if (!reduced) {
  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
  tl.to(state, {
    progress: 1,
    duration: 1,
    ease: 'none',
    onUpdate: () => render(state.progress),
  });
}
