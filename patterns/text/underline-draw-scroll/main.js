/**
 * Underline draw: each inline link carries a faint baseline rule plus a hand-wobbled SVG stroke
 * that inks itself in from left to right when the link scrolls into view.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const DRAW = 0.9; // seconds for one underline to ink in
const EASE = 'power2.inOut'; // inking curve
const START = 'top 88%'; // when a link starts drawing
const ONCE = true; // draw only on first entry
const WOBBLE = 1.4; // how far the hand wobbles, in viewBox units
// ---------------------------------------------------------------------------------------------

// Deterministic pseudo-random so every reload draws the same set of strokes.
const randomFor = (seed) => {
  let s = ((seed * 2654435761) % 2147483647) || 7;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
};

const SVG_NS = 'http://www.w3.org/2000/svg';

document.fonts.ready.then(() => {
  document.querySelectorAll('a.ink').forEach((link, index) => {
    // The underline is a full-width svg stretched over the link; give every link its own.
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 100 6');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('vector-effect', 'non-scaling-stroke');
    svg.appendChild(path);
    link.appendChild(svg);
    const random = randomFor(index + 3);
    const a = 3.4 - random() * WOBBLE;
    const b = 2.2 + random() * WOBBLE;
    const c = 3.8 - random() * WOBBLE;
    const d = 2.4 + random() * WOBBLE;
    path.setAttribute(
      'd',
      `M 1 ${a.toFixed(2)} C ${(14 + random() * 10).toFixed(2)} ${(a - random() * WOBBLE).toFixed(2)}, ` +
        `${(32 + random() * 8).toFixed(2)} ${(b + random() * WOBBLE).toFixed(2)}, ` +
        `${(50 + random() * 6).toFixed(2)} ${c.toFixed(2)} S ` +
        `${(76 + random() * 8).toFixed(2)} ${(d - random() * WOBBLE).toFixed(2)}, ` +
        `99 ${(2.6 + random() * WOBBLE).toFixed(2)}`
    );
    gsap.fromTo(
      path,
      { drawSVG: '0% 0%' },
      {
        drawSVG: '0% 100%',
        duration: DRAW,
        ease: EASE,
        scrollTrigger: { trigger: link, start: START, once: ONCE },
      }
    );
  });
});
