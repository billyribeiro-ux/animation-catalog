/**
 * Lenis smooth scroll as the page's scroll engine. Lenis eases the window's own scroll position
 * and is stepped by GSAP's ticker, so ScrollTrigger reads the same eased value in the same frame
 * and pins never jitter. On top of the engine: layers with data-speed drift around their layout
 * position and catch up with their own easing, and a badge rotates on a scrubbed timeline.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const LERP = 0.1; // Lenis easing per frame: 0.07 feels heavy, 0.15 feels crisp
const LAYER_EASE = 0.08; // how quickly a data-speed layer catches up with its target offset
const SPIN = 240; // degrees the badge turns across the whole page
const SPIN_SCRUB = 1.4; // seconds the rotation lags behind the scroll
// ---------------------------------------------------------------------------------------------

const scrollReadout = document.querySelector('[data-scroll]');
const velocityReadout = document.querySelector('[data-velocity]');
const progressReadout = document.querySelector('[data-progress]');

// One Lenis instance per document, stepped by the GSAP ticker instead of its own rAF loop.
const lenis = new Lenis({ lerp: LERP, autoRaf: false, respectReducedMotion: true });
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add((time) => lenis.raf(time * 1000));
gsap.ticker.lagSmoothing(0); // scroll must map to real time, never "catch up" after a long frame

lenis.on('scroll', (instance) => {
  const max = instance.limit || 1;
  scrollReadout.textContent = String(Math.round(instance.scroll)).padStart(4, '0');
  velocityReadout.textContent = String(Math.round(Math.abs(instance.velocity) * 60)).padStart(4, '0');
  progressReadout.textContent = String(Math.round((instance.scroll / max) * 100)).padStart(2, '0');
});

// Layers: 1 moves with the page, below 1 lags behind it, above 1 runs ahead of it. The offset is
// zero while the layer's scope sits mid-viewport, so the layout is the resting state.
const layers = gsap.utils.toArray('[data-speed]').map((element) => ({
  element,
  speed: parseFloat(element.dataset.speed) || 1,
  scope: element.closest('[data-speed-scope]') || element.parentElement,
  offset: 0,
  setY: gsap.quickSetter(element, 'y', 'px'),
}));

const renderLayers = () => {
  const height = window.innerHeight;
  for (const layer of layers) {
    const box = layer.scope.getBoundingClientRect();
    const span = box.height + height; // scroll distance while the scope crosses the viewport
    const progress = gsap.utils.clamp(0, 1, (height - box.top) / span);
    const target = (progress - 0.5) * (1 - layer.speed) * span;
    layer.offset += (target - layer.offset) * LAYER_EASE;
    layer.setY(layer.offset);
  }
};

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reduced) {
  gsap.ticker.add(renderLayers);
  gsap.to('[data-spin]', { rotation: SPIN, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: SPIN_SCRUB } });
}
