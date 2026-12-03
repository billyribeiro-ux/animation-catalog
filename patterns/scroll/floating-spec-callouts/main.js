/**
 * Floating spec callouts: a centered industrial hardware silhouette tilts subtly in 3D on
 * scroll while four SVG leader lines draw outward sequentially to reveal engineering specs.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the rotation and line draws lag behind scroll
const ROT_Z_START = -7.5; // initial hardware z-rotation in degrees
const ROT_Z_END = 5.5; // final hardware z-rotation in degrees
const ROT_Y_SPAN = 14; // subtle 3D yaw sweep across the scroll range in degrees
const CALLOUT_WINDOWS = [
  [0.05, 0.27],
  [0.25, 0.49],
  [0.48, 0.72],
  [0.7, 0.94],
]; // [start, end] scroll windows for each leader line and card
// ---------------------------------------------------------------------------------------------

const hardware = document.querySelector('[data-hardware]');
const leaders = [...document.querySelectorAll('[data-leader]')];
const dots = [...document.querySelectorAll('[data-dot]')];
const rings = [...document.querySelectorAll('[data-ring]')];
const callouts = [...document.querySelectorAll('[data-callout]')];
const counter = document.querySelector('[data-counter]');

const lengths = leaders.map((path) => {
  const len = path.getTotalLength();
  path.setAttribute('stroke-dasharray', `${len.toFixed(2)} ${len.toFixed(2)}`);
  path.setAttribute('stroke-dashoffset', len.toFixed(2));
  return len;
});

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

const state = { progress: 0 };

function renderSpecs(p) {
  const rotZ = ROT_Z_START + (ROT_Z_END - ROT_Z_START) * p;
  const rotY = -ROT_Y_SPAN * 0.5 + ROT_Y_SPAN * p;
  const floatY = Math.sin(p * Math.PI * 2) * 8;
  gsap.set(hardware, { rotateZ: rotZ, rotateY: rotY, y: floatY });

  let revealed = 0;
  CALLOUT_WINDOWS.forEach(([start, end], index) => {
    const local = clamp01((p - start) / (end - start));
    const lineT = easeOutCubic(clamp01(local / 0.65));
    const cardT = easeOutCubic(clamp01((local - 0.35) / 0.65));
    if (local >= 0.7) revealed++;

    const len = lengths[index];
    leaders[index].setAttribute('stroke-dashoffset', (len * (1 - lineT)).toFixed(2));
    dots[index].setAttribute('opacity', (0.28 + 0.72 * clamp01(local * 4)).toFixed(2));
    rings[index].setAttribute('opacity', (0.15 + 0.5 * lineT).toFixed(2));
    rings[index].setAttribute('r', (7 + 5 * lineT).toFixed(2));

    const isRight = index === 1 || index === 3;
    gsap.set(callouts[index], {
      opacity: cardT,
      x: (isRight ? 18 : -18) * (1 - cardT),
      y: 8 * (1 - cardT),
    });
  });

  const sign = rotZ >= 0 ? '+' : '-';
  const deg = String(Math.abs(Math.round(rotZ))).padStart(2, '0');
  counter.textContent = `CALLOUTS ${revealed} / 4 · ROT ${sign}${deg}°`;
}

renderSpecs(0);

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate() {
      renderSpecs(state.progress);
    },
  },
});

timeline.to(state, {
  progress: 1,
  onUpdate: () => renderSpecs(state.progress),
}, 0);
