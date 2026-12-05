/**
 * Press roller print. Scroll rolls a printing drum down the sheet: the photograph is
 * clipped in row by row behind it (a clip-path inset tracking the drum line), a wet-ink
 * band darkens the paper just above the contact line, the drum's surface texture scrolls
 * with the distance travelled, and the four CMYK plate chips light as each quarter of the
 * pass lands. Everything is set directly from scroll progress, so the pass settles instantly.
 */
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import gsap from 'gsap';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const DRUM_RADIUS = 29; // half the drum height; sizes the texture travel per pixel
const WET_AHEAD = 92; // height in px of the wet-ink band above the drum line
const SURFACE_LAG = 1.35; // how far the drum surface slips per pixel of travel
// ---------------------------------------------------------------------------------------------

const sheet = document.querySelector('[data-sheet]');
const print = document.querySelector('[data-print]');
const wet = document.querySelector('[data-wet]');
const drum = document.querySelector('[data-drum]');
const roll = document.querySelector('[data-roll]');
const chips = [...document.querySelectorAll('[data-chip]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

function apply(p) {
  const travel = p * sheet.clientHeight;
  print.style.clipPath = `inset(0% 0% ${((1 - p) * 100).toFixed(2)}% 0%)`;
  drum.style.transform = `translate3d(0, ${(travel - DRUM_RADIUS).toFixed(1)}px, 0)`;
  wet.style.transform = `translate3d(0, ${(travel - WET_AHEAD).toFixed(1)}px, 0)`;
  roll.style.backgroundPositionY = `${(travel * SURFACE_LAG).toFixed(1)}px`;
  chips.forEach((chip, index) => {
    chip.style.opacity = p * 4 > index + 0.5 ? 1 : 0.22;
  });
  readout.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
  fill.style.transform = `scaleX(${p})`;
}

let lastP = 0;

apply(0);

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    lastP = self.progress;
    apply(lastP);
  },
});

window.addEventListener('resize', () => apply(lastP));
