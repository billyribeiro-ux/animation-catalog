/**
 * Divider Line Draw: SVG horizontal rules draw across the column in sync with scroll,
 * accompanied by a leading diamond nib and a live completion readout.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the line lags smoothly behind scroll
const START = 'top 86%'; // viewport position where a divider begins drawing
const END = 'top 24%'; // viewport position where a divider finishes drawing
const EASE = 'none'; // linear mapping to scroll progress
// ---------------------------------------------------------------------------------------------

const dividers = gsap.utils.toArray('[data-divider]');

dividers.forEach((block, index) => {
  const line = block.querySelector('[data-line]');
  const nib = block.querySelector('[data-nib]');
  const pct = block.querySelector('[data-pct]');
  const initial = Number(block.dataset.initial || 0);
  const startPct = Math.round(initial * 100);

  // Set starting geometry before attaching ScrollTrigger so scroll 0 renders immediately.
  gsap.set(line, { drawSVG: `0% ${startPct}%` });
  gsap.set(nib, { left: `${startPct}%` });
  pct.textContent = `${String(startPct).padStart(2, '0')}%`;

  const isFirst = index === 0;
  const isLast = index === dividers.length - 1;

  const state = { value: initial };

  gsap.to(state, {
    value: 1,
    ease: EASE,
    scrollTrigger: {
      trigger: block,
      start: isFirst ? 'top 62%' : START,
      end: isLast ? 'bottom bottom' : END,
      scrub: SCRUB,
    },
    onUpdate() {
      const p = state.value * 100;
      gsap.set(line, { drawSVG: `0% ${p.toFixed(2)}%` });
      gsap.set(nib, { left: `${p.toFixed(2)}%` });
      pct.textContent = `${String(Math.round(p)).padStart(2, '0')}%`;
    },
  });
});
