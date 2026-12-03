/**
 * Sliced image separation. A photograph is cut into horizontal strips that tile it seamlessly
 * (each strip shows its own band via background-size and position). A scrubbed ScrollTrigger
 * timeline slides the strips sideways in alternating directions, opens vertical gaps between
 * them and brings up a drop shadow, deconstructing the print; scrolling back reassembles it.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SLICES = 7; // horizontal strips the plate is cut into
const GAP = 26; // px of open air between strips when fully separated
const SPREAD = 34; // px the centre pair slides sideways
const SPREAD_STEP = 30; // extra sideways px per strip of distance from centre
const SHADOW = '0 26px 44px -16px rgba(36, 24, 10, 0.5)'; // shadow each strip throws when apart
const SCRUB = 0.9; // seconds the separation lags behind the scroll
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('[data-plate]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const slices = [];
for (let index = 0; index < SLICES; index++) {
  const slice = document.createElement('div');
  slice.className = 'slice';
  plate.appendChild(slice);
  slices.push(slice);
}

// Tile the strips so the plate reads as one seamless photograph before it separates.
const tile = () => {
  const height = plate.clientHeight;
  const band = height / SLICES;
  slices.forEach((slice, index) => {
    slice.style.backgroundSize = `100% ${height}px`;
    slice.style.backgroundPosition = `0px ${-index * band}px`;
  });
};
tile();
window.addEventListener('resize', tile);

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

const mid = (SLICES - 1) / 2;
slices.forEach((slice, index) => {
  const direction = index % 2 === 0 ? 1 : -1;
  const distance = Math.abs(index - mid);
  timeline.to(
    slice,
    {
      x: direction * (SPREAD + distance * SPREAD_STEP),
      y: (index - mid) * GAP,
      boxShadow: SHADOW,
    },
    0
  );
});
