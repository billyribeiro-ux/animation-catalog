/**
 * Polaroid spring settle with instant-film filter development.
 *
 * Each instant print starts dropped at a distinct skewed angle with a washed, sepia-tinted
 * undeveloped film look. Scrubbing drives a staggered elastic spring settle into each print's
 * organic resting tilt while its tonal filter clears into crisp color.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the spring choreography lags behind scroll
const SPRING_EASE = 'elastic.out(0.85, 0.48)'; // elastic curve for the tilt settle
const STAGGER_STEP = 0.14; // normalized offset between successive polaroids
const START_TILTS = [-21, 18, -16, 22]; // initial random-feel scatter angles (deg)
const REST_TILTS = [-2.6, 1.9, -1.8, 2.4]; // subtle organic resting angles (deg)
const START_OFFSETS = [
  { x: -18, y: -42 },
  { x: 14, y: 48 },
  { x: -12, y: -38 },
  { x: 16, y: 44 },
];
const UNDEVELOPED_FILTER = 'sepia(0.82) contrast(0.76) brightness(1.2) saturate(0.35) blur(2px)';
const DEVELOPED_FILTER = 'sepia(0) contrast(1.03) brightness(1) saturate(1.06) blur(0px)';
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-polaroid]')];
const images = cards.map((card) => card.querySelector('img'));
const fill = document.querySelector('[data-fill]');
const readout = document.querySelector('[data-readout]');
const status = document.querySelector('[data-status]');

// Set initial scattered and undeveloped states outside the scrubbed timeline so scroll 0 is exact.
cards.forEach((card, index) => {
  gsap.set(card, {
    rotation: START_TILTS[index],
    x: START_OFFSETS[index].x,
    y: START_OFFSETS[index].y,
    scale: 1.07,
  });
  gsap.set(images[index], {
    filter: UNDEVELOPED_FILTER,
    scale: 1.08,
  });
});

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const pct = Math.round(self.progress * 100);
      readout.textContent = `${String(pct).padStart(3, '0')}%`;
      gsap.set(fill, { scaleX: self.progress });
      if (pct < 20) status.textContent = 'Undeveloped · Scattered';
      else if (pct < 85) status.textContent = `Developing · ${pct}% settled`;
      else status.textContent = 'Developed · Settled on linen';
    },
  },
});

const span = 1 - STAGGER_STEP * (cards.length - 1);
cards.forEach((card, index) => {
  const startAt = index * STAGGER_STEP;
  timeline.to(
    card,
    {
      rotation: REST_TILTS[index],
      x: 0,
      y: 0,
      scale: 1,
      duration: span,
      ease: SPRING_EASE,
    },
    startAt,
  );
  timeline.to(
    images[index],
    {
      filter: DEVELOPED_FILTER,
      scale: 1,
      duration: span * 0.78,
      ease: 'power2.out',
    },
    startAt,
  );

  // Subtle tactile spring nudge on click for interactive inspection.
  card.addEventListener('click', () => {
    gsap.fromTo(
      card,
      { rotation: REST_TILTS[index] + (index % 2 === 0 ? -9 : 9), scale: 1.04 },
      { rotation: REST_TILTS[index], scale: 1, duration: 1.1, ease: SPRING_EASE, overwrite: 'auto' },
    );
  });
});
