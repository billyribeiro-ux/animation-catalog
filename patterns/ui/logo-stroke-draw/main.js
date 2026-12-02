/**
 * Stroke-drawn logotype. Every letter of the mark is a monoline SVG path; DrawSVG animates
 * each path's dash from nothing to its full length so the logo inks itself in stroke by
 * stroke, ending on the underline. A button restarts the draw for a second look.
 */
import gsap from 'gsap';
import DrawSVGPlugin from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const DRAW = 1.35; // seconds each stroke takes to draw
const STAGGER = 0.16; // seconds between stroke starts
const EASE = 'power2.inOut'; // draw curve per stroke
const TAGLINE_AT = 1.55; // timeline second the tagline fades in
// ---------------------------------------------------------------------------------------------

const strokes = gsap.utils.toArray('[data-stroke]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced) {
  gsap.set(strokes, { drawSVG: '100%' });
} else {
  const draw = gsap.timeline({ defaults: { ease: EASE } });
  draw
    .from(strokes, { drawSVG: '0%', duration: DRAW, stagger: STAGGER })
    .from('.tagline', { autoAlpha: 0, y: 16, duration: 0.7, ease: 'power2.out' }, TAGLINE_AT);

  document.querySelector('.replay').addEventListener('click', () => draw.restart());
}
