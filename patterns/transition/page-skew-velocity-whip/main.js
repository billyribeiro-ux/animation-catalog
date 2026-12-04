/**
 * Whip-pan page transition. Both views travel horizontally together like one long strip
 * in front of a panning camera; mid-flight each view shears sharply on its skewX and then
 * snaps flat as the pan settles. A bar of horizontal streaks flashes across the seam to
 * sell the velocity. Works in both directions.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PAN = 1.55; // seconds for the whole whip-pan
const SKEW = 26; // peak shear in degrees at mid-flight
const PEAK = 0.42; // fraction of the pan at which the shear peaks
const STREAK_OPACITY = 0.85; // peak opacity of the velocity streaks
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('[data-view-a]');
const viewB = document.querySelector('[data-view-b]');
const streaks = document.querySelector('[data-streaks]');
const nextBtn = document.querySelector('[data-next]');
const backBtn = document.querySelector('[data-back]');

// Park the incoming view just off the right edge. This is set here rather than in CSS so
// GSAP's xPercent is the only translation on the element and the pan lands exactly flat.
gsap.set(viewB, { xPercent: 100, visibility: 'visible' });

let busy = false;

function go(dir) {
  if (busy) return;
  busy = true;
  const exit = dir > 0 ? viewA : viewB; // the view leaving the frame
  const enter = dir > 0 ? viewB : viewA; // the view sliding in
  const lean = SKEW * dir; // shear sign follows the pan direction

  gsap
    .timeline({
      onComplete: () => {
        busy = false;
      },
    })
    .to(exit, { xPercent: -100 * dir, duration: PAN, ease: 'power1.inOut' }, 0)
    .fromTo(
      enter,
      { xPercent: 100 * dir, skewX: 0 },
      { xPercent: 0, duration: PAN, ease: 'power1.inOut', immediateRender: false },
      0
    )
    // Shear builds into the pan, peaks mid-flight, snaps flat on arrival.
    .to(
      exit,
      {
        keyframes: [
          { skewX: lean, duration: PAN * PEAK, ease: 'power2.out' },
          { skewX: 0, duration: PAN * (1 - PEAK), ease: 'power2.in' },
        ],
      },
      0
    )
    .to(
      enter,
      {
        keyframes: [
          { skewX: lean, duration: PAN * PEAK, ease: 'power2.out' },
          { skewX: 0, duration: PAN * (1 - PEAK), ease: 'power2.in' },
        ],
      },
      0
    )
    .to(streaks, { opacity: STREAK_OPACITY, duration: PAN * 0.35, ease: 'power2.in' }, 0)
    .to(streaks, { opacity: 0, duration: PAN * 0.65, ease: 'power2.out' }, PAN * 0.35);
}

nextBtn.addEventListener('click', () => go(1));
backBtn.addEventListener('click', () => go(-1));
