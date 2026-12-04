/**
 * Shrinking nav: a full-width, transparent top bar condenses over the first three quarters of
 * a viewport of scroll into a centered frosted-glass pill. Height, width, radius, tint, blur,
 * shadow and inner spacing are all keyed to one eased progress value, then hold for the rest
 * of the page.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BAR_HEIGHT = 76; // px height of the full-width bar
const PILL_HEIGHT = 58; // px height of the condensed pill
const PILL_FLOAT = 14; // px the pill floats below the top edge
const PILL_WIDTH = 780; // px width of the pill, capped at 92% of the viewport
const CONDENSE_END = '+=75%'; // scroll distance over which the bar condenses
const SCRUB = 0.5; // seconds the morph lags behind the scroll
const GLASS_BLUR = 14; // px backdrop blur of the finished pill
const GLASS_TINT = 0.66; // opacity of the pill's dark tint
// ---------------------------------------------------------------------------------------------

const bar = document.querySelector('[data-bar]');
const inner = bar.querySelector('.inner');
const brand = bar.querySelector('.brand');
const links = bar.querySelector('.links');
const cta = bar.querySelector('.cta');

// Slow-in, slow-out so the morph reads as a deliberate gesture, not a linear scrape.
const easeInOut = (p) => (p < 0.5 ? 2 * p * p : 1 - ((2 - 2 * p) ** 2) / 2);

function apply(p) {
  const e = easeInOut(p);
  const vw = window.innerWidth;
  const width = vw + (Math.min(PILL_WIDTH, vw * 0.92) - vw) * e;
  const height = BAR_HEIGHT + (PILL_HEIGHT - BAR_HEIGHT) * e;
  bar.style.width = `${width}px`;
  bar.style.height = `${height}px`;
  bar.style.left = `${(vw - width) / 2}px`;
  bar.style.top = `${PILL_FLOAT * e}px`;
  bar.style.borderRadius = `${(height / 2) * e}px`;
  bar.style.backgroundColor = `rgba(15, 16, 20, ${(GLASS_TINT * e).toFixed(3)})`;
  bar.style.borderColor = `rgba(255, 255, 255, ${(0.14 * e).toFixed(3)})`;
  bar.style.boxShadow = `0 ${Math.round(20 * e)}px ${Math.round(44 * e)}px rgba(0, 0, 0, ${(
    0.45 * e
  ).toFixed(3)})`;
  const blur = GLASS_BLUR * e;
  const filter =
    blur > 0.4 ? `blur(${blur.toFixed(1)}px) saturate(${(1 + 0.5 * e).toFixed(2)})` : 'none';
  bar.style.backdropFilter = filter;
  bar.style.webkitBackdropFilter = filter;
  inner.style.padding = `0 ${Math.round(46 - 22 * e)}px`;
  brand.style.fontSize = `${(19 - 4 * e).toFixed(1)}px`;
  links.style.gap = `${Math.round(42 - 16 * e)}px`;
  cta.style.padding = `${Math.round(13 - 4 * e)}px ${Math.round(22 - 6 * e)}px`;
  cta.style.fontSize = `${Math.round(13 - e)}px`;
}

apply(0);

const state = { p: 0 };
gsap.timeline({
  scrollTrigger: { trigger: '.hero', start: 'top top', end: CONDENSE_END, scrub: SCRUB },
}).to(state, { p: 1, ease: 'none', duration: 1, onUpdate: () => apply(state.p) });

window.addEventListener('resize', () => apply(state.p));
