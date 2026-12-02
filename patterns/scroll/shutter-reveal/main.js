/**
 * Shutter reveal. Eight triangular blades tile the frame like the leaves of a shutter. Scroll
 * slides each blade outward along its own edge while the whole set turns, opening a swirling
 * octagonal iris over the photograph. The headline sits on the closed shutter and leaves first.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.9; // seconds the blades lag behind the scroll
const COUNT = 8; // number of blades (360 / COUNT degrees each)
const SWIRL = -26; // degrees the blade set turns while opening
const START = 0.18; // scroll progress where the blades begin to part
const SPAN = 0.62; // share of the scroll the iris takes to open
const TRAVEL = 0.8; // blade travel at full open, as a share of the frame diagonal
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const holder = document.querySelector('[data-blades]');
const aperture = document.querySelector('[data-aperture]');
const openReadout = document.querySelector('[data-open]');
const blades = [];

for (let i = 0; i < COUNT; i++) {
  const blade = document.createElement('div');
  blade.className = 'blade';
  blade.dataset.angle = (360 / COUNT) * i;
  holder.appendChild(blade);
  blades.push(blade);
}

// Each blade must reach past the farthest corner of the frame when the iris is closed.
let diagonal = 0;
function measure() {
  diagonal = Math.hypot(frame.clientWidth, frame.clientHeight);
  blades.forEach((blade) => {
    blade.style.width = blade.style.height = `${diagonal * 0.75}px`;
  });
}

const iris = { open: 0 };
function render() {
  blades.forEach((blade) => {
    const angle = Number(blade.dataset.angle) + SWIRL * iris.open;
    blade.style.transform = `rotate(${angle}deg) translateX(${diagonal * TRAVEL * iris.open}px)`;
  });
  const f = 22 * Math.pow(1.4 / 22, iris.open);
  aperture.textContent = `f/${f < 10 ? f.toFixed(1) : Math.round(f)}`;
  openReadout.textContent = String(Math.round(iris.open * 100)).padStart(2, '0');
}

gsap
  .timeline({
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  })
  .to(iris, { open: 1, duration: SPAN, ease: 'power2.inOut', onUpdate: render }, START)
  .to('[data-title]', { autoAlpha: 0, yPercent: -18, scale: 0.92, duration: 0.22, ease: 'power2.in' }, START + 0.04)
  .to({}, { duration: 1 - START - SPAN - 0.02 }, START + SPAN);

window.addEventListener('resize', () => {
  measure();
  render();
});
measure();
render();
