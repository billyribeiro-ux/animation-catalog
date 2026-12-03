/**
 * Pinned 3D typographic cylinder rotated around its horizontal X-axis by scroll.
 *
 * Each headline sits on the circumference of a virtual cylinder using rotateX + translateZ.
 * A single scrubbed ScrollTrigger timeline turns the cylinder while updating front-face emphasis
 * and angular opacity falloff.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the cylinder rotation lags behind the scroll
const RADIUS = 255; // cylinder radius in pixels
const TOTAL_ROTATION = 300; // degrees rotated across the full scroll track (10 faces)
// ---------------------------------------------------------------------------------------------

const cylinder = document.querySelector('[data-cylinder]');
const faces = [...document.querySelectorAll('[data-face]')];
const descEl = document.querySelector('[data-desc]');
const angleEl = document.querySelector('[data-angle]');
const currentEl = document.querySelector('[data-current]');
const yearEl = document.querySelector('[data-year-readout]');

const stepDeg = 360 / faces.length;
const drum = { rotation: 0 };

function layoutCylinder() {
  const responsiveRadius = Math.max(185, Math.min(RADIUS, window.innerHeight * 0.355));
  faces.forEach((face, index) => {
    const faceAngle = -index * stepDeg;
    face.style.transform = `rotateX(${faceAngle}deg) translateZ(${responsiveRadius}px)`;
  });
}

function renderAngle(rotationDeg) {
  gsap.set(cylinder, { rotationX: rotationDeg });
  angleEl.textContent = `${String(Math.round(rotationDeg)).padStart(3, '0')}°`;

  let closestIndex = 0;
  let closestDist = Infinity;

  faces.forEach((face, index) => {
    const rawDiff = rotationDeg - index * stepDeg;
    const wrapped = ((((rawDiff % 360) + 540) % 360) - 180);
    const absDiff = Math.abs(wrapped);

    if (absDiff < closestDist) {
      closestDist = absDiff;
      closestIndex = index;
    }

    const rad = (Math.min(90, absDiff) * Math.PI) / 180;
    const opacity = absDiff >= 88 ? 0 : 0.14 + 0.86 * Math.pow(Math.cos(rad), 1.45);
    face.style.opacity = opacity.toFixed(3);
    face.classList.remove('is-active');
  });

  const activeFace = faces[closestIndex];
  activeFace.classList.add('is-active');

  const idxText = activeFace.querySelector('.face-index').textContent;
  const titleText = activeFace.querySelector('.face-title').textContent;
  currentEl.textContent = `${idxText} · ${titleText}`;
  descEl.textContent = activeFace.dataset.note;
  yearEl.textContent = activeFace.dataset.year;
}

layoutCylinder();
renderAngle(0);

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(
  drum,
  {
    rotation: TOTAL_ROTATION,
    onUpdate: () => renderAngle(drum.rotation),
  },
  0
);

window.addEventListener('resize', () => {
  layoutCylinder();
  renderAngle(drum.rotation);
  ScrollTrigger.refresh();
});
