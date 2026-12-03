/**
 * Circle bloom. The headline block is masked by a union of nine radial-gradient circles,
 * each with its own origin and its own window of the scroll progress. As the page scrubs
 * through a sticky stage, the circles grow from one-pixel points until their union covers
 * the block and the type reads whole.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SMOOTH = 0.16; // lerp factor that eases the bloom toward the scroll position
const MARGIN = 40; // px added past a cell's farthest corner so each circle fully covers its cell
const SUB_FROM = 0.7; // progress where the sub copy starts fading in
const SUB_TO = 0.9; // progress where the sub copy is fully visible
const COLS = 3; // circle grid over the headline
const ROWS = 3;
// Start and span of each circle's growth, sweeping left to right, top to bottom.
const WINDOWS = [
  [0.04, 0.3], [0.2, 0.3], [0.36, 0.3],
  [0.1, 0.3], [0.26, 0.3], [0.42, 0.3],
  [0.16, 0.3], [0.32, 0.3], [0.48, 0.3],
];
// Small deterministic offsets so the cluster does not read as a perfect grid.
const JITTER = [
  [-0.04, 0.05], [0.05, -0.04], [-0.05, -0.06],
  [0.06, 0.04], [-0.04, -0.05], [0.04, 0.06],
  [-0.06, 0.03], [0.05, 0.05], [-0.03, -0.04],
];
// ---------------------------------------------------------------------------------------------

const CIRCLES = WINDOWS.map(([at, span], i) => {
  const col = i % COLS;
  const row = Math.floor(i / COLS);
  return {
    x: (col + 0.5 + JITTER[i][0]) / COLS,
    y: (row + 0.5 + JITTER[i][1]) / ROWS,
    at,
    span,
    col,
    row,
  };
});

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// The mask lives on the h1 itself, so the circles' gaps land on the letters rather than in
// the empty space the hidden sub copy adds below it.
const reveal = document.querySelector('[data-reveal] h1');
const sub = document.querySelector('[data-sub]');
const value = document.querySelector('[data-value]');
const fill = document.querySelector('[data-fill]');

// One mask layer per circle; the layers add together, so a point is visible as soon as any
// circle covers it. Radii live in CSS custom properties that apply() rewrites every frame.
reveal.style.webkitMaskImage = CIRCLES.map(
  (c, i) =>
    `radial-gradient(circle var(--r${i}) at ${(c.x * 100).toFixed(1)}% ${(c.y * 100).toFixed(1)}%, #000 99%, transparent 100%)`
).join(', ');
reveal.style.maskImage = reveal.style.webkitMaskImage;
CIRCLES.forEach((c, i) => reveal.style.setProperty(`--r${i}`, '1px'));

let covers = [];
const measure = () => {
  const w = reveal.clientWidth;
  const h = reveal.clientHeight;
  // Each circle owns the grid cell it sits in: its final radius just reaches the farthest
  // corner of that cell, so the union always covers the headline while no single circle can.
  covers = CIRCLES.map((c) => {
    const cx = c.x * w;
    const cy = c.y * h;
    const x0 = (c.col / COLS) * w;
    const x1 = ((c.col + 1) / COLS) * w;
    const y0 = (c.row / ROWS) * h;
    const y1 = ((c.row + 1) / ROWS) * h;
    return Math.max(
      Math.hypot(cx - x0, cy - y0),
      Math.hypot(cx - x1, cy - y0),
      Math.hypot(cx - x0, cy - y1),
      Math.hypot(cx - x1, cy - y1)
    ) + MARGIN;
  });
};
measure();
window.addEventListener('resize', measure);

const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

const apply = (p) => {
  CIRCLES.forEach((c, i) => {
    const r = covers[i] * smooth(clamp01((p - c.at) / c.span));
    reveal.style.setProperty(`--r${i}`, r.toFixed(1) + 'px');
  });
  sub.style.opacity = clamp01((p - SUB_FROM) / (SUB_TO - SUB_FROM)).toFixed(3);
  value.textContent = String(Math.round(p * 100)).padStart(3, '0');
  gsap.set(fill, { scaleX: p });
};

if (reduced) {
  apply(1);
} else {
  // Scroll writes the target; a ticker lerp keeps the bloom from snapping between stops.
  const state = { p: 0, shown: 0 };
  ScrollTrigger.create({
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate(self) {
      state.p = self.progress;
    },
  });
  gsap.ticker.add(() => {
    state.shown += (state.p - state.shown) * SMOOTH;
    if (Math.abs(state.p - state.shown) < 0.0004) state.shown = state.p;
    apply(state.shown);
  });
  apply(0);
}
