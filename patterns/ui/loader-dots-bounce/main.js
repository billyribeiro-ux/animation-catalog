/**
 * Bouncing dots loader. One repeating timeline drives every dot group on the page in the same
 * rhythm: a dot leaps, falls, squashes against the floor and springs back to round, each a beat
 * after the one before it. The group rests, then leaps again.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STAGGER = 0.11; // seconds between the leaps of successive dots
const RISE = 0.32; // seconds a dot takes to reach the top of its leap
const FALL = 0.26; // seconds it takes to come back down
const HOP = 130; // percent of its own height a dot leaps
const LAND = 0.09; // seconds the squash takes on landing
const SQUASH = 1.28; // how wide (and short) a dot goes when it lands
const RECOVER = 0.45; // seconds a dot takes to spring back to round
const REST = 0.28; // seconds of stillness before the group leaps again
const CALM = 0.5; // timeScale used when the reader prefers less motion
// ---------------------------------------------------------------------------------------------

const loop = gsap.timeline({ repeat: -1, repeatDelay: REST });
if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) loop.timeScale(CALM);

document.querySelectorAll('[data-dots]').forEach((group) => {
  group.querySelectorAll('i').forEach((dot, index) => {
    const at = index * STAGGER;
    const down = at + RISE + FALL; // the moment the dot touches the floor
    loop
      .to(dot, { yPercent: -HOP, duration: RISE, ease: 'power2.out' }, at)
      .to(dot, { yPercent: 0, duration: FALL, ease: 'power2.in' }, at + RISE)
      .to(dot, { scaleX: SQUASH, scaleY: 1 / SQUASH, duration: LAND, ease: 'power2.out' }, down)
      .to(dot, { scaleX: 1, scaleY: 1, duration: RECOVER, ease: 'elastic.out(1, 0.5)' }, down + LAND);
  });
});
