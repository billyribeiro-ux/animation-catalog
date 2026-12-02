/**
 * Liquid distort: an SVG turbulence filter displaces a headline so it swims as if seen
 * through water. The noise is a single low-frequency octave, so the letterforms bend in
 * smooth waves rather than tearing. The field never stops changing: its frequency morphs
 * slowly in both axes and the displacement strength surges and relaxes on a second clock,
 * so the two loops drift in and out of phase and the motion never visibly repeats.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FREQUENCY_TO = '0.009 0.022'; // base frequency the noise morphs to and from (x y)
const MORPH_TIME = 3.4; // seconds for the noise field to morph one way
const SCALE_TO = 46; // displacement strength at the peak of each surge (px)
const SURGE_TIME = 2.1; // seconds for each surge or relax
// ---------------------------------------------------------------------------------------------

const turbulence = document.querySelector('[data-turbulence]');
const map = document.querySelector('[data-map]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!reduced) {
  gsap.to(turbulence, {
    attr: { baseFrequency: FREQUENCY_TO },
    duration: MORPH_TIME,
    yoyo: true,
    repeat: -1,
    ease: 'sine.inOut',
  });
  gsap.to(map, {
    attr: { scale: SCALE_TO },
    duration: SURGE_TIME,
    yoyo: true,
    repeat: -1,
    ease: 'sine.inOut',
  });
}
