/**
 * Filter shift. Three plates sit in a pinned study. Scroll drives two CSS filters on all of
 * them at once: saturation rises from none and eases back, while hue turns almost once
 * around the wheel, each plate a step ahead of the one before it.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const HUE_RANGE = 320; // degrees the plates turn over the full scroll
const SPREAD = 40; // degrees by which each next plate is ahead of the previous one
const SATURATE = [0, 1.75, 1.15]; // saturation at the start, middle and end of the scroll
const SCRUB = 1; // seconds the filters lag behind the scroll
// ---------------------------------------------------------------------------------------------

const plates = [...document.querySelectorAll('.plate')];
const outHue = document.querySelector('[data-hue]');
const outSat = document.querySelector('[data-sat]');
const marker = document.querySelector('[data-marker]');

const shift = { progress: 0 };
const draw = () => {
  const p = shift.progress;
  const hue = p * HUE_RANGE;
  // Saturation peaks half way through the scroll and settles a little above normal.
  const sat = p < 0.5 ? gsap.utils.interpolate(SATURATE[0], SATURATE[1], p / 0.5) : gsap.utils.interpolate(SATURATE[1], SATURATE[2], (p - 0.5) / 0.5);
  plates.forEach((plate, at) => {
    plate.style.filter = `saturate(${sat.toFixed(3)}) hue-rotate(${(hue + at * SPREAD).toFixed(1)}deg)`;
  });
  outHue.textContent = String(Math.round(hue)).padStart(3, '0');
  outSat.textContent = sat.toFixed(2);
  marker.style.left = `${p * 100}%`;
};

gsap.to(shift, {
  progress: 1,
  ease: 'none',
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});

// Redraw only while the scrubbed progress is moving.
let drawn = -1;
gsap.ticker.add(() => {
  if (shift.progress === drawn) return;
  drawn = shift.progress;
  draw();
});
