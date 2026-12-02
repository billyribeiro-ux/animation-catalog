/**
 * Pricing tiers with a sliding highlight. One absolutely positioned card carries the border,
 * tint and glow for whichever tier is current. When the pointer enters a tier the card is
 * measured against it and tweened there (x, y and size), so the highlight travels between
 * tiers instead of popping; the ticks of the arriving tier draw in behind it. Leaving the
 * row returns the highlight to the recommended plan.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE = 0.55; // seconds for the highlight to travel from one tier to the next
const SLIDE_EASE = 'power3.out';
const HOME = 'team'; // tier the highlight rests on when nothing is hovered
// ---------------------------------------------------------------------------------------------

const wrap = document.querySelector('[data-tiers]');
const glow = document.querySelector('[data-highlight]');
const tiers = gsap.utils.toArray('[data-tier]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const home = tiers.find((tier) => tier.dataset.tier === HOME) ?? tiers[0];
let hot = home;

// Measure the tier against the row and move the highlight card onto it.
function moveTo(tier, duration) {
  hot = tier;
  const row = wrap.getBoundingClientRect();
  const box = tier.getBoundingClientRect();
  gsap.to(glow, {
    x: box.left - row.left,
    y: box.top - row.top,
    width: box.width,
    height: box.height,
    duration,
    ease: SLIDE_EASE,
    overwrite: true,
  });
  tiers.forEach((item) => item.classList.toggle('is-hot', item === tier));
}
const slideTo = (tier) => moveTo(tier, reduced ? 0 : SLIDE);

tiers.forEach((tier) => tier.addEventListener('pointerenter', () => slideTo(tier)));
wrap.addEventListener('pointerleave', () => slideTo(home));
window.addEventListener('resize', () => moveTo(hot, 0));
document.fonts.ready.then(() => moveTo(hot, 0)); // line heights settle once fonts load

moveTo(home, 0);
