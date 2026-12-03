/**
 * Grid zoom to detail: a 3x3 exhibition overview scales continuously from its center tile
 * on scroll until that plate fills the viewport edge-to-edge and unveils native-resolution
 * detail copy on top.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the zoom transition lags behind scroll
const MAX_SCALE = 3.38; // scale factor at which the center 3x3 tile fills the viewport cleanly
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const outerTiles = [...document.querySelectorAll('[data-outer]')];
const centerTag = document.querySelector('[data-center-tag]');
const overviewBar = document.querySelector('[data-overview-bar]');
const scrim = document.querySelector('[data-scrim]');
const detail = document.querySelector('[data-detail]');
const zoomReadout = document.querySelector('[data-zoom-readout]');

// Initial states set before building the scrubbed timeline.
gsap.set(grid, { scale: 1 });
gsap.set(scrim, { opacity: 0 });
gsap.set(detail, { autoAlpha: 0, y: 32 });
gsap.set(zoomReadout, { autoAlpha: 0 });

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

tl.to(grid, { scale: MAX_SCALE, ease: 'power1.inOut', duration: 0.9 }, 0.02)
  .to(overviewBar, { autoAlpha: 0, y: -24, duration: 0.24, ease: 'power2.in' }, 0.04)
  .to(centerTag, { autoAlpha: 0, duration: 0.22, ease: 'power2.in' }, 0.06)
  .to(zoomReadout, { autoAlpha: 1, duration: 0.18, ease: 'power2.out' }, 0.16)
  .to(outerTiles, { opacity: 0.22, duration: 0.55, ease: 'power1.in' }, 0.2)
  .to(scrim, { opacity: 1, duration: 0.42, ease: 'power1.out' }, 0.52)
  .to(detail, { autoAlpha: 1, y: 0, duration: 0.36, ease: 'power2.out' }, 0.62);

// Keep the live magnification badge synced on every tick of the scrubbed timeline.
tl.eventCallback('onUpdate', () => {
  const scale = Number(gsap.getProperty(grid, 'scale')) || 1;
  const label = scale < 1.15 ? 'OVERVIEW' : scale > 3.1 ? 'DETAIL VIEW' : 'ZOOMING';
  zoomReadout.textContent = `${scale.toFixed(2)}× ${label}`;
});
