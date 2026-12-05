/**
 * Scroll-scrubbed geological dig. Each chapter is a full-viewport sediment stratum; as the
 * scroll passes it, the stratum folds up and away around its top edge (a perspective
 * rotateX) and fades, exposing the chapter beneath. A survey HUD reads out depth in metres
 * and moves a marker down a stratigraphic column of the four layers.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the folds lag behind the scroll
const PEEL_ANGLE = -72; // degrees each stratum folds away around its top edge
const MAX_DEPTH = 48.4; // metres the depth readout reaches at the bottom of the page
const COLUMN_TRAVEL = 218; // px the HUD marker travels down the core column
// ---------------------------------------------------------------------------------------------

const strata = gsap.utils.toArray('[data-stratum]');
const depth = document.querySelector('[data-depth]');
const marker = document.querySelector('[data-marker]');

strata.forEach((el) => gsap.set(el, { transformOrigin: '50% 0%' }));

const tl = gsap.timeline({
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      depth.textContent = `${(self.progress * MAX_DEPTH).toFixed(1).padStart(4, '0')} m`;
      gsap.set(marker, { y: self.progress * COLUMN_TRAVEL });
    },
  },
});

// Three fold windows across the one timeline; the bedrock chapter stays put.
strata.slice(0, -1).forEach((el, index) => {
  const at = 0.02 + index * 0.28;
  tl.to(el, { rotationX: PEEL_ANGLE, ease: 'power2.out', duration: 0.24 }, at)
    .to(el, { autoAlpha: 0, ease: 'power1.out', duration: 0.1 }, at + 0.15);
});
