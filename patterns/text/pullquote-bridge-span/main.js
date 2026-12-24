/**
 * Pullquote bridge span — scroll grows a spanning pull quote across a two-column spread.
 *
 * The article is a real CSS multicol spread. The quote starts docked inside its column; a
 * scrubbed timeline switches it to column-span: all, then grows its width from the column
 * measure to the full spread. Because it is a spanning block, the vermilion rule at its top
 * draws column to column, the quote's own lines re-set across both measures, and the
 * interrupted columns re-flow above and below it on every frame of the growth.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SPAN_AT = 0.3;  // progress where the quote leaves its column and starts spanning
const GROW_END = 0.72; // progress where it reaches the full spread measure
const GAP_PX = 56;     // the gutter the rule bridges (keep equal to the CSS column-gap)
// ---------------------------------------------------------------------------------------------

const spread = document.querySelector('[data-spread]');
const quote = document.querySelector('[data-quote]');
const tick = document.querySelector('[data-tick]');

const columnMeasure = () => (spread.clientWidth - GAP_PX) / 2;

const tl = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    invalidateOnRefresh: true,
  },
});

tl.set(quote, { columnSpan: 'all' }, SPAN_AT)
  .fromTo(quote, { width: columnMeasure }, { width: () => spread.clientWidth, duration: GROW_END - SPAN_AT }, SPAN_AT)
  .fromTo(tick, { scale: 0 }, { scale: 1, duration: 0.08, ease: 'power2.out' }, GROW_END + 0.05);

document.fonts.ready.then(() => ScrollTrigger.refresh());
