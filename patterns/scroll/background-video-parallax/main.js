/**
 * Fixed background video with parallax overlays. The film sits in a fixed layer behind the page
 * and keeps playing whatever the scroll does. Each overlay layer gets a speed: on one trip
 * through the viewport it drifts by (speed - 1) x DRIFT relative to the page, from trailing when
 * it enters to leading when it leaves, so slow layers hang back and fast layers run ahead. The
 * video itself eases from a tight crop to its resting scale.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the parallax lags behind the scroll
const DRIFT = 180; // px a layer leads or trails per unit of speed difference, from entering to the viewport centre
const ZOOM_FROM = 1.16; // scale of the fixed video at the top of the page
const ZOOM_TO = 1; // scale of the fixed video at the end of the page
const SPEEDS = [
  ['.ghost', 0.45], // far: trails the page
  ['.card', 0.75], // mid: a touch slower than the page
  ['.float', 1.35], // near: runs ahead of the page
];
// ---------------------------------------------------------------------------------------------

const video = document.querySelector('[data-video]');
if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) video.pause();

// The film moves slower than the page: it starts cropped in and settles to 1:1 by the end.
gsap.fromTo(
  video,
  { scale: ZOOM_FROM },
  { scale: ZOOM_TO, ease: 'none', scrollTrigger: { trigger: '.content', start: 'top top', end: 'bottom bottom', scrub: SCRUB } }
);

SPEEDS.forEach(([selector, speed]) => {
  const shift = DRIFT * (speed - 1);
  gsap.utils.toArray(selector).forEach((layer) => {
    gsap.fromTo(
      layer,
      { y: shift },
      { y: -shift, ease: 'none', scrollTrigger: { trigger: layer, start: 'top bottom', end: 'bottom top', scrub: SCRUB } }
    );
  });
});
