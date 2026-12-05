/**
 * Stagger skew glide. On each beat the display lines shear forward and glide sideways with a
 * small stagger, hold for a moment, and glide home on a softer ease; the travel direction
 * alternates every beat so the composition keeps trading sides. Like a velocity skew frozen
 * into the type, driven by a clock instead of the scroll.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SKEW = -10; // degrees of forward shear at the height of a beat
const GLIDE = [80, 80, 78, 76]; // px each line travels, in the beat direction — kept under the
// 7vw side padding so a full beat never pushes a line past the viewport edge
const STAGGER = 0.09; // seconds between lines starting a move
const OUT = 0.85; // seconds to shear and glide out
const BACK = 1.0; // seconds to glide home again
const BEAT = 2.6; // seconds per beat
// ---------------------------------------------------------------------------------------------

const lines = gsap.utils.toArray('.beat');
const tl = gsap.timeline({ repeat: -1 });
[1, -1, 1, -1].forEach((dir, beat) => {
  const at = beat * BEAT;
  tl.to(lines, { x: (i) => dir * GLIDE[i], skewX: dir * SKEW, duration: OUT, ease: 'power2.inOut', stagger: STAGGER }, at)
    .to(lines, { x: 0, skewX: 0, duration: BACK, ease: 'power3.inOut', stagger: STAGGER }, at + OUT + 0.3);
});
