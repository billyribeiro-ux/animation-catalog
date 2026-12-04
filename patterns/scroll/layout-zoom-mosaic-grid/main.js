/**
 * Zoom mosaic grid. A tight 3x3 mosaic sits centred on a fixed stage; scroll scrubs a scale
 * transform whose origin is the centre tile's own centre, so the mosaic grows smoothly into
 * that one tile until it is full-bleed. The gallery captions burn off early and the final
 * plate's title arrives as the tile fills the room.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the zoom lags behind the scroll
const TILE_VMIN = 30; // tile edge length from the CSS grid (30vmin)
const OVERSHOOT = 1.03; // scale a little past full bleed so no neighbouring tile peeks in
// ---------------------------------------------------------------------------------------------

const mosaic = document.querySelector('.mosaic');

// The scale that makes the centre tile cover the whole viewport, recomputed on resize.
const zoomTarget = () =>
  (Math.max(window.innerWidth, window.innerHeight) / ((TILE_VMIN / 100) * Math.min(window.innerWidth, window.innerHeight))) *
  OVERSHOOT;

gsap.set('.final', { autoAlpha: 0, y: 26 });

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    invalidateOnRefresh: true,
  },
});

timeline.to(mosaic, { scale: zoomTarget, ease: 'power2.inOut', duration: 1 }, 0);
timeline.to('.tile figcaption', { autoAlpha: 0, duration: 0.18, ease: 'none' }, 0.1);
timeline.to('.intro', { autoAlpha: 0, duration: 0.14, ease: 'none' }, 0.06);
timeline.to('.final', { autoAlpha: 1, y: 0, duration: 0.16, ease: 'power2.out' }, 0.84);
