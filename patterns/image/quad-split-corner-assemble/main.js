/**
 * Quad split corner assemble.
 *
 * Four quadrant crops of a single photograph start displaced toward the four viewport
 * corners and glide into seamless registration as the page scrolls.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SPREAD_X = 18; // initial horizontal corner offset in vw
const SPREAD_Y = 12; // initial vertical corner offset in vh
const START_ROTATION = 5; // degrees of outward corner tilt
const START_SCALE = 0.86; // initial scale of each quadrant crop
const SCRUB = 0.7; // seconds the assembly lags behind scroll
// ---------------------------------------------------------------------------------------------

const quads = {
  nw: document.querySelector('[data-q="nw"]'),
  ne: document.querySelector('[data-q="ne"]'),
  sw: document.querySelector('[data-q="sw"]'),
  se: document.querySelector('[data-q="se"]'),
};
const labels = document.querySelectorAll('.quad span');
const crosshair = document.querySelector('[data-crosshair]');
const offsetOut = document.querySelector('[data-offset]');
const statusOut = document.querySelector('[data-status]');

const vectors = {
  nw: { x: -SPREAD_X, y: -SPREAD_Y, r: -START_ROTATION },
  ne: { x: SPREAD_X, y: -SPREAD_Y, r: START_ROTATION },
  sw: { x: -SPREAD_X, y: SPREAD_Y, r: START_ROTATION },
  se: { x: SPREAD_X, y: SPREAD_Y, r: -START_ROTATION },
};

Object.entries(vectors).forEach(([key, v]) => {
  gsap.set(quads[key], {
    x: `${v.x}vw`,
    y: `${v.y}vh`,
    rotation: v.r,
    scale: START_SCALE,
  });
});

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'power2.inOut' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const rem = Math.round((1 - self.progress) * 100);
      offsetOut.textContent = `OFFSET ${String(rem).padStart(3, '0')}%`;
      statusOut.textContent = self.progress > 0.92 ? 'LOCKED · SEAMLESS' : 'CONVERGING';
    },
  },
});

Object.keys(vectors).forEach((key) => {
  tl.to(quads[key], { x: 0, y: 0, rotation: 0, scale: 1 }, 0);
});
tl.to(labels, { autoAlpha: 0, duration: 0.35 }, 0.65);
tl.to(crosshair, { autoAlpha: 0, scale: 0.96, duration: 0.4 }, 0.6);
