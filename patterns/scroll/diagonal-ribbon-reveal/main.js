/**
 * Diagonal ribbon reveal. Three angled colour bands sit tilted across a pinned stage and
 * sweep outward along their diagonal axis as the user scrolls, alternating directions so
 * the bands shear apart like mechanical shutters to introduce the centered headline.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the ribbon sweep lags behind the scroll
const ANGLE = -12; // tilt angle in degrees shared by all three ribbons
const SWEEP_X = 115; // viewport-width percentage each ribbon travels along its sweep
const STAGGER = 0.08; // timeline offset between the three ribbon departures
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const ribbons = [...document.querySelectorAll('[data-ribbon]')];
const hero = document.querySelector('[data-hero]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const directions = [1, -1, 1];
const rad = (ANGLE * Math.PI) / 180;
const cosA = Math.cos(rad);
const sinA = Math.sin(rad);

// Set initial poses outside the scrubbed timeline so scroll 0 renders immediately.
ribbons.forEach((ribbon, i) => {
  gsap.set(ribbon, {
    rotation: ANGLE,
    xPercent: -directions[i] * 8,
    yPercent: 0,
  });
});
gsap.set(hero, { scale: 0.9, autoAlpha: 0.18, y: 24 });

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'power2.inOut' },
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = `${String(Math.round(self.progress * 100)).padStart(3, '0')}%`;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

ribbons.forEach((ribbon, i) => {
  const dir = directions[i];
  const distX = dir * SWEEP_X * cosA;
  const distY = dir * SWEEP_X * sinA * 2.4;
  timeline.to(
    ribbon,
    {
      xPercent: distX,
      yPercent: distY,
      duration: 1 - STAGGER * 2,
    },
    i * STAGGER,
  );
});

timeline.to(
  hero,
  {
    scale: 1,
    autoAlpha: 1,
    y: 0,
    duration: 0.72,
    ease: 'power3.out',
  },
  0.22,
);
