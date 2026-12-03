/**
 * Blueprint layer explode: four stacked isometric architectural schematics separate
 * vertically along a datum axis as the user scrolls, revealing structural callouts.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the exploded stack lags behind scroll
const COMPACT_GAP = 14; // vertical px between nested plates at scroll 0
const EXPLODE_GAP = 122; // vertical px between separated plates at scroll 1
const MAX_ELEVATION = 12.4; // total building height shown in the telemetry readout (meters)
// ---------------------------------------------------------------------------------------------

const layers = [...document.querySelectorAll('[data-layer]')];
const callouts = [...document.querySelectorAll('[data-callout]')];
const guides = [...document.querySelectorAll('[data-guide]')];
const legendItems = [...document.querySelectorAll('[data-legend-item]')];
const readout = document.querySelector('[data-readout]');

const count = layers.length;
const offsetFor = (index, gap) => (1.5 - index) * gap;

// Establish starting nested positions before building the scrubbed timeline.
layers.forEach((layer, index) => {
  gsap.set(layer, { y: offsetFor(index, COMPACT_GAP) });
});
gsap.set(callouts, { autoAlpha: 0, x: -18 });
gsap.set(guides, { autoAlpha: 0.12 });

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      const pct = String(Math.round(p * 100)).padStart(3, '0');
      const meters = (p * MAX_ELEVATION).toFixed(1);
      readout.textContent = `${pct}% · +${meters}m`;
      const activeIdx = Math.min(count - 1, Math.floor(p * count));
      legendItems.forEach((item) => {
        item.classList.toggle('active', Number(item.dataset.legendItem) === activeIdx);
      });
    },
  },
});

layers.forEach((layer, index) => {
  tl.to(layer, { y: offsetFor(index, EXPLODE_GAP), ease: 'power1.inOut', duration: 0.92 }, 0.04);
});

callouts.forEach((callout, index) => {
  const start = 0.14 + index * 0.14;
  tl.to(callout, { autoAlpha: 1, x: 0, duration: 0.24, ease: 'power2.out' }, start);
});

tl.to(guides, { autoAlpha: 0.9, duration: 0.7 }, 0.1);
