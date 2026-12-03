/**
 * Venetian slat zoom. Nine vertical slices of one wide landscape photograph start fanned
 * apart horizontally, staggered vertically and scaled down like louvred blinds. A single
 * scrubbed timeline brings every slat to x: 0, y: 0 and scale: 1 while dissolving the seam
 * borders, locking the nine slices into one seamless wide panorama at 100% scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the slat alignment lags behind the scroll
const SLAT_COUNT = 9; // number of vertical slices forming the panorama
const SPREAD_X = 28; // horizontal pixel separation per slat step from centre at scroll 0
const STAGGER_Y = 54; // peak vertical wave offset in pixels at scroll 0
const START_SCALE = 0.68; // initial vertical/uniform scale of outer slats at scroll 0
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const panorama = document.querySelector('[data-panorama]');
const readout = document.querySelector('[data-readout]');
const stateEl = document.querySelector('[data-state]');
const fill = document.querySelector('[data-fill]');

const mid = (SLAT_COUNT - 1) / 2;
const slats = [];

for (let i = 0; i < SLAT_COUNT; i++) {
  const slat = document.createElement('div');
  slat.className = 'slat';
  slat.style.backgroundPosition = `${(i / (SLAT_COUNT - 1)) * 100}% 50%`;
  panorama.appendChild(slat);
  slats.push(slat);
}

// Set initial separated blind pose outside the timeline so scroll 0 renders immediately.
slats.forEach((slat, i) => {
  const offset = i - mid;
  const dist = Math.abs(offset) / mid;
  const wave = Math.sin(offset * 1.15) * STAGGER_Y;
  gsap.set(slat, {
    x: offset * SPREAD_X,
    y: wave,
    scaleY: START_SCALE + (1 - dist) * 0.16,
    scaleX: 0.84,
    '--seam': 0.24,
    '--shadow': 0.55,
  });
});

const timeline = gsap.timeline({
  defaults: { ease: 'power2.inOut', duration: 1 },
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const pct = Math.round(self.progress * 100);
      readout.textContent = `${String(pct).padStart(3, '0')}%`;
      stateEl.textContent = pct >= 96 ? 'LOCKED' : pct >= 40 ? 'CONVERGING' : 'SEPARATED';
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

slats.forEach((slat, i) => {
  const dist = Math.abs(i - mid) / mid;
  timeline.to(
    slat,
    {
      x: 0,
      y: 0,
      scaleX: 1,
      scaleY: 1,
      '--seam': 0,
      '--shadow': 0,
      duration: 0.82,
    },
    dist * 0.18,
  );
});
