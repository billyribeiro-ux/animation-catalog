/**
 * Pinned exploded product view.
 *
 * A hardware hero rendered as a CSS 3D stack: five layers share one rotated, perspective
 * stage. The scrubbed timeline translates each layer along z from a tight assembled stack to
 * a full exploded spread, bottom layer first; each component callout (counter-rotated inside
 * its layer so the text stays upright) fades in with its layer, and the floor shadow widens
 * as the stack opens. Scrolling back reassembles the product.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the stage lags behind the scroll
const BASE_GAP = 13; // z distance between layers while assembled
const SPREAD = 110; // z distance between layers when exploded
const EXPLODE_AT = 0.02; // timeline position the first layer starts moving
const LAYER_STAGGER = 0.03; // offset between layers starting to move
const EXPLODE_DURATION = 0.55; // duration of one layer's travel
const TAG_AT = 0.34; // timeline position the first callout appears
const TAG_STAGGER = 0.07; // offset between callouts
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('.explode-track');
const layers = gsap.utils.toArray('[data-layer]'); // markup order: top -> bottom
const tags = gsap.utils.toArray('[data-tag]');
const shadow = document.querySelector('[data-shadow]');
const footer = document.querySelector('[data-footer]');

// Starting states, set once before the scrubbed timeline exists.
layers.forEach((layer, i) => {
  const fromBottom = layers.length - 1 - i;
  gsap.set(layer, { z: fromBottom * BASE_GAP });
});
gsap.set(tags, { autoAlpha: 0, x: -12 });
gsap.set(footer, { autoAlpha: 0, y: 8 });

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

// The bottom layer leaves first; the stack opens upward.
layers.forEach((layer, i) => {
  const fromBottom = layers.length - 1 - i;
  timeline.to(layer, {
    z: fromBottom * SPREAD,
    duration: EXPLODE_DURATION,
    ease: 'power2.inOut',
  }, EXPLODE_AT + fromBottom * LAYER_STAGGER);
});

tags.forEach((tag, i) => {
  const fromBottom = layers.length - 1 - i;
  timeline.to(tag, { autoAlpha: 1, x: 0, duration: 0.1, ease: 'power2.out' }, TAG_AT + fromBottom * TAG_STAGGER);
});

timeline
  .to(shadow, { scale: 1.3, opacity: 0.3, duration: EXPLODE_DURATION, ease: 'power2.inOut' }, EXPLODE_AT)
  .to(footer, { autoAlpha: 1, y: 0, duration: 0.18, ease: 'power2.out' }, 0.82);
