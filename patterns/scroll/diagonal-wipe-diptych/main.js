/**
 * Diagonal wipe diptych: vertical scroll sweeps a true 45-degree pixel-exact diagonal mask
 * and synchronized SVG hairline across a pinned frame, swapping wireframe and finished art.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the diagonal divider lags behind scroll
const START_FRACTION = 0.16; // initial diagonal offset along (width + height)
const END_FRACTION = 0.88; // final diagonal offset along (width + height)
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const artLayer = document.querySelector('[data-art-layer]');
const dividerSvg = document.querySelector('[data-divider-svg]');
const glowLine = document.querySelector('[data-glow]');
const crispLine = document.querySelector('[data-line]');
const handle = document.querySelector('[data-handle]');
const ratioEl = document.querySelector('[data-ratio]');
const sweepEl = document.querySelector('[data-sweep]');

let width = 1;
let height = 1;
const state = { progress: 0 };

function measure() {
  width = Math.max(1, frame.clientWidth);
  height = Math.max(1, frame.clientHeight);
  dividerSvg.setAttribute('viewBox', `0 0 ${width} ${height}`);
}

function apply(p) {
  const frac = START_FRACTION + (END_FRACTION - START_FRACTION) * p;
  const d = frac * (width + height);

  // Exact polygon intersection of half-plane (x + y <= d) with rectangle [0, width] x [0, height].
  const pts = [[0, 0]];
  let p1;
  if (d <= width) {
    p1 = [d, 0];
    pts.push(p1);
  } else {
    pts.push([width, 0]);
    p1 = [width, d - width];
    pts.push(p1);
  }

  let p2;
  if (d <= height) {
    p2 = [0, d];
    pts.push(p2);
  } else {
    p2 = [d - height, height];
    pts.push(p2);
    pts.push([0, height]);
  }

  const poly = pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(', ');
  artLayer.style.clipPath = `polygon(${poly})`;

  for (const el of [glowLine, crispLine]) {
    el.setAttribute('x1', p1[0].toFixed(1));
    el.setAttribute('y1', p1[1].toFixed(1));
    el.setAttribute('x2', p2[0].toFixed(1));
    el.setAttribute('y2', p2[1].toFixed(1));
  }

  const mx = (p1[0] + p2[0]) * 0.5;
  const my = (p1[1] + p2[1]) * 0.5;
  handle.style.left = `${mx.toFixed(1)}px`;
  handle.style.top = `${my.toFixed(1)}px`;

  const artPct = Math.round(frac * 100);
  ratioEl.textContent = `${artPct}% ARTWORK / ${100 - artPct}% WIREFRAME`;
  sweepEl.textContent = `SWEEP ${String(Math.round(p * 100)).padStart(3, '0')}%`;
}

measure();
apply(0);

window.addEventListener('resize', () => {
  measure();
  apply(state.progress);
});

gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: () => apply(state.progress),
});
