/**
 * Column rise. The image is sliced into full-height masked columns; each column's slice
 * starts pushed below its own window line and scroll scrubs them rising into register one
 * after another, left to right. The classic editorial entrance for large photography.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLUMNS = 8; // masked columns across the picture
const TRAVEL = 104; // percent of its own height a column sits below the line before rising
const RISE = 0.5; // seconds one column takes to rise, on the 0-1 scrub timeline
const SPREAD = 0.5; // seconds from the first column starting to the last one starting
const SCRUB = 0.8; // seconds the rise lags behind the scroll
// -----------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const faces = [];
for (let col = 0; col < COLUMNS; col++) {
  const cell = document.createElement('div');
  cell.className = 'cell';
  cell.style.left = `calc(100% / ${COLUMNS} * ${col})`;
  cell.style.width = `calc(100% / ${COLUMNS} + 1px)`;
  const face = document.createElement('div');
  face.className = 'face';
  // Each face is the whole picture, shifted so this column's slice lines up with its
  // window; the extra 2px overlaps the neighbouring column and hides hairline seams.
  face.style.width = `calc(${COLUMNS * 100}% + 2px)`;
  face.style.left = `calc(${(col * -100) / COLUMNS}% - 1px)`;
  cell.appendChild(face);
  stage.appendChild(cell);
  faces.push(face);
}

// Start every slice below its window line; the scrubbed timeline does the lifting.
gsap.set(faces, { yPercent: TRAVEL });

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = `${String(Math.round(self.progress * 100)).padStart(3, '0')}%`;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

// RISE + SPREAD equals 1, so the ascension spans the scroll range exactly once.
timeline.to(faces, { yPercent: 0, duration: RISE, stagger: { amount: SPREAD }, ease: 'power3.inOut' });
