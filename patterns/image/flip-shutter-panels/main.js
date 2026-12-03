/**
 * Vertical shutter blades. The photograph is sliced into ten full-height panels, each one
 * stands edge-on (rotateY -90deg around its own left edge) under a shared perspective, and
 * scroll scrubs the blades turning over in sequence, left to right, like a focal-plane
 * shutter winding open. Each panel clips its own slice of the whole picture, so the image
 * reads as one piece the moment the last blade settles.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PANELS = 10; // vertical blades across the frame
const FLIP = 0.38; // seconds one blade takes to turn over, on the 0-1 scrub timeline
const SPREAD = 0.62; // seconds from the first blade starting to the last one starting
const SCRUB = 0.8; // seconds the sequence lags behind the scroll
// -----------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const panels = [];
for (let index = 0; index < PANELS; index++) {
  const panel = document.createElement('div');
  panel.className = 'cell';
  panel.style.left = `calc(100% / ${PANELS} * ${index})`;
  panel.style.width = `calc(100% / ${PANELS} + 1px)`;
  const face = document.createElement('div');
  face.className = 'face';
  // Each face is the whole picture, shifted so this blade's slice lines up with its window;
  // the extra 2px bleeds under the neighbouring blade and hides hairline seams.
  face.style.width = `calc(${PANELS * 100}% + 2px)`;
  face.style.left = `calc(${(index * -100) / PANELS}% - 1px)`;
  panel.appendChild(face);
  stage.appendChild(panel);
  panels.push(panel);
}

// Start every blade edge-on around its left edge; the scrubbed timeline does the turning.
gsap.set(panels, { rotationY: -90, transformOrigin: 'left center' });

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const open = Math.min(PANELS, Math.round(self.progress * PANELS));
      readout.textContent = `${String(open).padStart(2, '0')} / ${PANELS}`;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

// FLIP + SPREAD equals 1, so the whole sequence spans the scroll range exactly once.
timeline.to(panels, { rotationY: 0, duration: FLIP, stagger: { amount: SPREAD }, ease: 'power2.inOut' });
