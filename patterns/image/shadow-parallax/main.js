/**
 * Parallax shadows. A pinned stage holds an outlined word and three prints at increasing
 * depth. Scroll slides each layer by its depth, and every drop shadow lags behind its layer,
 * so the shadows swing from short and high to long and low across the scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PIN = 1.7; // viewports of scroll the still life stays pinned for
const SCRUB = 0.9; // seconds the layers lag behind the scroll
const SLIDE = [60, 110]; // px a depth-1 layer travels on x and y across the whole scroll
const SHADOW_FROM = [-20, -30]; // x, y offset of a depth-1 shadow at the top of the scroll
const SHADOW_TO = [56, 92]; // ...and at the bottom
// ---------------------------------------------------------------------------------------------

const offset = document.querySelector('[data-offset]');
const bar = document.querySelector('[data-bar]');

const setReadout = (progress) => {
  const travel = Math.round(SHADOW_FROM[1] + (SHADOW_TO[1] - SHADOW_FROM[1]) * progress);
  offset.textContent = `${travel < 0 ? '−' : '+'}${String(Math.abs(travel)).padStart(3, '0')}`;
  bar.style.transform = `scaleX(${progress})`;
};

if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const depthOf = (layer) => parseFloat(layer.dataset.depth);
  const slide = gsap.timeline({
    defaults: { ease: 'none', duration: 1 },
    scrollTrigger: {
      trigger: '[data-hero]',
      start: 'top top',
      end: () => `+=${window.innerHeight * PIN}`,
      pin: true,
      scrub: SCRUB,
      invalidateOnRefresh: true,
      onUpdate: (self) => setReadout(self.progress),
    },
  });
  gsap.utils.toArray('[data-depth]').forEach((layer) => {
    const depth = depthOf(layer);
    slide.fromTo(
      layer,
      { x: (SLIDE[0] * depth) / 2, y: (SLIDE[1] * depth) / 2 },
      { x: (-SLIDE[0] * depth) / 2, y: (-SLIDE[1] * depth) / 2 },
      0,
    );
    // The shadow is a blurred silhouette behind the picture; only its offset is animated,
    // so the blur is rasterised once and the layer stays cheap to move.
    const shadow = layer.querySelector('i');
    if (shadow) {
      slide.fromTo(
        shadow,
        { x: SHADOW_FROM[0] * depth, y: SHADOW_FROM[1] * depth },
        { x: SHADOW_TO[0] * depth, y: SHADOW_TO[1] * depth },
        0,
      );
    }
  });
  setReadout(0);
}
