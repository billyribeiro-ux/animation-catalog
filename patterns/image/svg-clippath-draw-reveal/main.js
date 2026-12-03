/**
 * SVG ClipPath Draw Reveal.
 * Interpolates a six-vertex SVG <clipPath> polygon across three geometric keyframes as the
 * page scrolls, updating the clipped artwork, its vermilion drafting outline, vertex pins,
 * and live polygon area percentage.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the polygon lags behind scroll
const VIEW_W = 840;
const VIEW_H = 520;
const KEYFRAMES = [
  // Stage 0: initial drafted geometric shard (~24% area)
  [
    [140, 120],
    [420, 64],
    [468, 224],
    [336, 444],
    [112, 396],
    [76, 250],
  ],
  // Stage 1: wide diagonal architectural facet (~66% area)
  [
    [54, 42],
    [590, 18],
    [796, 206],
    [684, 484],
    [184, 496],
    [32, 290],
  ],
  // Stage 2: locked full-bleed 6-vertex perimeter (100% area)
  [
    [0, 0],
    [420, 0],
    [840, 0],
    [840, 520],
    [420, 520],
    [0, 520],
  ],
];
// ---------------------------------------------------------------------------------------------

const clipPoly = document.querySelector('#clip-poly');
const outlinePoly = document.querySelector('#outline-poly');
const handles = [...document.querySelectorAll('#handles circle')];
const coordLabels = [...document.querySelectorAll('[data-v]')];
const areaOut = document.querySelector('[data-area]');
const fillBar = document.querySelector('[data-fill]');

function polygonArea(pts) {
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    sum += x1 * y2 - x2 * y1;
  }
  return Math.abs(sum) * 0.5;
}

function samplePolygon(progress) {
  const clamped = Math.max(0, Math.min(1, progress));
  const scaled = clamped * (KEYFRAMES.length - 1);
  const seg = Math.min(KEYFRAMES.length - 2, Math.floor(scaled));
  const local = scaled - seg;
  // Smooth cubic ease per segment so intermediate stops look architectural and crisp.
  const t = local * local * (3 - 2 * local);
  const from = KEYFRAMES[seg];
  const to = KEYFRAMES[seg + 1];
  return from.map(([x0, y0], index) => {
    const [x1, y1] = to[index];
    return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
  });
}

function applyProgress(progress) {
  const pts = samplePolygon(progress);
  const attr = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  clipPoly.setAttribute('points', attr);
  outlinePoly.setAttribute('points', attr);

  pts.forEach(([x, y], index) => {
    handles[index].setAttribute('cx', x.toFixed(1));
    handles[index].setAttribute('cy', y.toFixed(1));
    coordLabels[index].textContent = `${Math.round(x)}, ${Math.round(y)}`;
  });

  const pct = Math.min(100, Math.round((polygonArea(pts) / (VIEW_W * VIEW_H)) * 100));
  areaOut.textContent = `${pct}%`;
  gsap.set(fillBar, { scaleX: progress });
}

const state = { progress: 0 };
applyProgress(0);

gsap.to(state, {
  progress: 1,
  ease: 'none',
  duration: 1,
  onUpdate: () => applyProgress(state.progress),
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
