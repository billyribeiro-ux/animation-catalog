/**
 * Zigzag rows. The image is split into full-width masked bands; even bands start pushed off
 * to the right and odd bands to the left, and scroll scrubs them sliding into register one
 * after another down the frame, so the reveal zigzags as it assembles.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const ROWS = 7; // masked bands down the picture
const TRAVEL = 104; // percent of its own width a band starts outside its row
const SLIDE = 0.38; // seconds one band takes to dock, on the 0-1 scrub timeline
const SPREAD = 0.62; // seconds from the first band starting to the last one starting
const SCRUB = 0.8; // seconds the zigzag lags behind the scroll
// -----------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const faces = [];
for (let row = 0; row < ROWS; row++) {
  const cell = document.createElement('div');
  cell.className = 'cell';
  cell.style.top = `calc(100% / ${ROWS} * ${row})`;
  cell.style.height = `calc(100% / ${ROWS} + 1px)`;
  const face = document.createElement('div');
  face.className = 'face';
  // Each face is the whole picture, shifted so this band's slice lines up with its row;
  // the extra 2px overlaps the neighbouring band and hides hairline seams.
  face.style.height = `calc(${ROWS * 100}% + 2px)`;
  face.style.top = `calc(${(row * -100) / ROWS}% - 1px)`;
  cell.appendChild(face);
  stage.appendChild(cell);
  faces.push(face);
}

// Even bands wait off the right edge, odd bands off the left; the scrub zigzags them home.
faces.forEach((face, index) => {
  gsap.set(face, { xPercent: index % 2 === 0 ? TRAVEL : -TRAVEL });
});

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const docked = Math.min(ROWS, Math.round(self.progress * ROWS));
      readout.textContent = `${String(docked).padStart(2, '0')} / ${ROWS}`;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

// SLIDE + SPREAD equals 1, so the run spans the scroll range exactly once.
timeline.to(faces, { xPercent: 0, duration: SLIDE, stagger: { amount: SPREAD }, ease: 'power2.inOut' });
