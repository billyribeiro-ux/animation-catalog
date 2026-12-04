/**
 * Mask iris shutter blades. Six oversized steel blades each pivot on an arm at
 * the lens centre and cover one half-plane, so together they hide the
 * headline completely. Scroll progress spins the arms and slides each blade
 * outward along its own rotated axis, opening a polygonal aperture from the
 * centre while an f-stop readout counts the lens open and the tick ring turns.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SPIN = 55; // degrees the whole blade set rotates while opening
const TRAVEL_SHARE = 1.15; // blade travel as a share of the lens radius
const FSTOPS = [16, 11, 8, 5.6, 4, 2.8, 2, 1.8]; // readout stops across the scroll
// ---------------------------------------------------------------------------------------------

const lens = document.querySelector('.lens');
const arms = [...document.querySelectorAll('.arm')];
const blades = [...document.querySelectorAll('.blade')];
const ticks = document.querySelector('[data-ticks]');
const fstopEl = document.querySelector('[data-fstop]');
const headline = document.querySelector('.lens h1');
const readout = document.querySelector('[data-readout]');

let travel = 0;

function render(p) {
  arms.forEach((arm, i) => gsap.set(arm, { rotation: (360 / arms.length) * i + SPIN * p }));
  blades.forEach((blade) => gsap.set(blade, { x: travel * p }));
  gsap.set(ticks, { rotation: p * 40 });
  gsap.set(headline, { scale: 1.06 - 0.06 * p, transformOrigin: '50% 50%' });
  const idx = Math.min(FSTOPS.length - 1, Math.round(p * (FSTOPS.length - 1)));
  fstopEl.textContent = p < 0.02 ? 'ƒ/16 · closed' : `ƒ/${FSTOPS[idx]}`;
  readout.textContent = `OPEN ${String(Math.round(p * 100)).padStart(3, '0')}%`;
}

function build() {
  travel = (lens.offsetWidth / 2) * TRAVEL_SHARE;
  render(0);
  ScrollTrigger.create({
    trigger: '.hero',
    start: 'top top',
    end: 'bottom bottom',
    scrub: 1,
    onUpdate(self) {
      render(self.progress);
    },
  });
}

document.fonts.ready.then(build);

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    travel = (lens.offsetWidth / 2) * TRAVEL_SHARE;
    ScrollTrigger.refresh();
  }, 220);
});
