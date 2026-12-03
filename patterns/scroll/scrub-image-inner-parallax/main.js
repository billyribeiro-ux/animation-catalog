/**
 * Inner parallax. Each figure is a clipping window; the print inside is oversized
 * (140% of the window height) and translates vertically from one edge of its
 * overflow margin to the other as the window crosses the viewport, driven by a
 * scrubbed ScrollTrigger per plate. Alternate plates pan in opposite directions so
 * a long spread never reads as one continuous slide. The layout itself never moves.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PAN = 7; // percent of the print's own height it travels, each way from centre
const OVERSIZE = 140; // print height as percent of the window; the overflow is the pan's fuel
const SCRUB = 0.6; // seconds the pan lags behind the scroll
// ---------------------------------------------------------------------------------------------

document.querySelectorAll('[data-plate]').forEach((plate, index) => {
  const img = plate.querySelector('img');
  const from = index % 2 === 0 ? -PAN : PAN;

  // yPercent is relative to the print's own height, so PAN percent of OVERSIZE stays
  // well inside the (OVERSIZE - 100) / 2 percent of headroom on each side.
  gsap.set(img, {
    top: `${(100 - OVERSIZE) / 2}%`,
    height: `${OVERSIZE}%`,
    yPercent: from,
  });

  gsap.fromTo(
    img,
    { yPercent: from },
    {
      yPercent: -from,
      ease: 'none',
      scrollTrigger: { trigger: plate, start: 'top bottom', end: 'bottom top', scrub: SCRUB },
    }
  );
});
