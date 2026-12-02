/**
 * Depth parallax with translateZ. Every layer is a full-stage plane placed at a different depth in
 * one perspective and pre-scaled by (perspective - z) / perspective, so all of them register 1:1
 * at rest. Scroll then moves their shared parent once, and the projection turns that single
 * translation into a different on-screen speed for each depth: the nearer the plane, the further
 * it travels. No layer is measured or tweened on its own.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PERSPECTIVE = 1000; // px; distance from the viewer to the z = 0 plane
const TRAVEL = 0.56; // fraction of the stage height the parent moves over the run
const RUN = 220; // scroll distance, in % of the viewport, of the whole move
const SCRUB = 1; // seconds the layers lag behind the scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const world = document.querySelector('[data-world]');
const readout = document.querySelector('[data-readout]');
const legend = document.querySelector('[data-legend]');

stage.style.perspective = `${PERSPECTIVE}px`;

// Place each layer at its depth and compensate its scale; the legend lists the resulting speeds.
document.querySelectorAll('[data-depth]').forEach((layer) => {
  const z = Number(layer.dataset.depth);
  const speed = PERSPECTIVE / (PERSPECTIVE - z); // on-screen travel relative to the parent's move
  layer.style.transform = `translateZ(${z}px) scale(${((PERSPECTIVE - z) / PERSPECTIVE).toFixed(4)})`;
  const row = document.createElement('p');
  row.innerHTML = `<b>${z > 0 ? '+' : ''}${z}</b><i style="width:${Math.round(speed * 64)}px"></i><span>${speed.toFixed(2)}×</span>`;
  legend.append(row);
});

const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: stage,
    start: 'top top',
    end: () => `+=${(window.innerHeight * RUN) / 100}`,
    pin: true,
    scrub: SCRUB,
    invalidateOnRefresh: true,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * stage.clientHeight * TRAVEL)).padStart(3, '0');
    },
  },
});
timeline.fromTo(world, { y: 0 }, { y: () => -stage.clientHeight * TRAVEL }, 0);
