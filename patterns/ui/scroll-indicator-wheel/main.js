/**
 * Scroll indicator. One looping timeline drives a whole gesture: the wheel of an outlined mouse
 * travels down and dissolves, with a few fainter dots trailing it, the mouse pauses, then dips
 * as if nudged and rises again. Everything reads as a single "scroll down" cue.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PERIOD = 2.2; // seconds of one loop
const TRAVEL = 0.4; // share of PERIOD the wheel takes to reach the bottom
const FALL = 66; // pixels the wheel travels
const FADE = 0.3; // share of the travel spent fading out at the bottom
const TRAIL = 0.07; // seconds between the trailing dots
const REST = 0.14; // share of PERIOD the mouse holds still before dipping
const DIP = 0.26; // share of PERIOD for the dip down and back up
const DIP_DISTANCE = 12; // pixels of the dip
const DRIFT = 16; // seconds for the backdrop to swell by DRIFT_SCALE and back; 0 keeps it still
const DRIFT_SCALE = 1.07; // how far the backdrop swells
// ---------------------------------------------------------------------------------------------

// Under reduced motion the indicator is a still mouse; nothing loops.
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const mouse = document.querySelector('[data-mouse]');
const dots = gsap.utils.toArray('[data-wheel]');
const backdrop = document.querySelector('.hero__bg img');

if (!reduced) {
  const travelTime = PERIOD * TRAVEL;
  const dipTime = (PERIOD * DIP) / 2;
  const loop = gsap.timeline({ repeat: -1 });
  loop
    // The wheel, then its trail, fall from the top and dissolve before the bottom edge.
    .fromTo(dots, { y: 0, opacity: (index) => 1 - index * 0.26 }, { y: FALL, duration: travelTime, ease: 'power1.in', stagger: TRAIL }, 0)
    .to(dots, { opacity: 0, duration: travelTime * FADE, ease: 'power1.in', stagger: TRAIL }, travelTime * (1 - FADE))
    // A beat later the mouse itself dips and settles back.
    .to(mouse, { y: DIP_DISTANCE, duration: dipTime, ease: 'power2.inOut' }, travelTime + PERIOD * REST)
    .to(mouse, { y: 0, duration: dipTime, ease: 'power2.out' }, '>')
    .set({}, {}, PERIOD);

  if (DRIFT) {
    gsap.fromTo(backdrop, { scale: 1 }, { scale: DRIFT_SCALE, duration: DRIFT, ease: 'sine.inOut', repeat: -1, yoyo: true });
  }
}
