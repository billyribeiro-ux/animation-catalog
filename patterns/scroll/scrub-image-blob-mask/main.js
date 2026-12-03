/**
 * Blob mask reveal. An SVG clipPath holds a closed organic curve built from wobbling
 * polar samples, smoothed with quadratic midpoints. A scrubbed ScrollTrigger drives a
 * proxy progress value; every update regenerates the path so the blob grows from a
 * seed beside the headline to well past the viewport's far corner while its wobble
 * phase travels — it morphs the whole way out, never a plain circle.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const POINTS = 9; // lobes sampled around the ring
const WOBBLE = 0.2; // how far the edge bulges in and out, as a share of the radius
const MORPH = 2.6; // radians the wobble phase travels across the scroll
const SEED = 0.085; // blob radius at rest, as a share of the viewport half-diagonal
const FINAL = 1.5; // end radius in half-diagonals; > 1 + total wobble so any corner is covered
const SCRUB = 0.7; // seconds the blob lags behind the scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const path = document.querySelector('[data-blob]');
const chip = document.querySelector('[data-chip]');
const readout = document.querySelector('[data-readout]');

const proxy = { p: 0 };
let w = 1;
let h = 1;
let halfDiag = 1;

function measure() {
  w = stage.clientWidth || 1;
  h = stage.clientHeight || 1;
  halfDiag = Math.hypot(w, h) / 2;
}

// Regenerate the clip path for a progress value. Coordinates are viewport pixels;
// clipPathUnits="userSpaceOnUse" makes the SVG read them that way.
function draw(p) {
  const cx = w * (0.36 + 0.14 * p);
  const cy = h * (0.56 - 0.06 * p);
  const radius = halfDiag * (SEED + (FINAL - SEED) * p);
  const phase = p * MORPH;
  const pts = [];
  for (let i = 0; i < POINTS; i++) {
    const a = (i / POINTS) * Math.PI * 2;
    const r = radius * (1 + WOBBLE * Math.sin(3 * a + phase) + WOBBLE * 0.55 * Math.sin(5 * a - phase * 1.6));
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  // Smooth closed curve: quadratic segments whose controls are the sampled points
  // and whose ends are the midpoints between neighbours.
  let d = `M ${(pts[0][0] + pts[1][0]) / 2} ${(pts[0][1] + pts[1][1]) / 2}`;
  for (let i = 1; i <= POINTS; i++) {
    const c = pts[i % POINTS];
    const n = pts[(i + 1) % POINTS];
    d += ` Q ${c[0].toFixed(1)} ${c[1].toFixed(1)} ${(c[0] + n[0]) / 2} ${(c[1] + n[1]) / 2}`;
  }
  path.setAttribute('d', `${d} Z`);
  readout.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
}

measure();
draw(0);

const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
timeline.to(proxy, { p: 1, ease: 'none' }, 0);
timeline.to(chip, { autoAlpha: 1, y: 0, duration: 0.12, ease: 'power2.out' }, 0.88);
timeline.eventCallback('onUpdate', () => draw(proxy.p));

window.addEventListener('resize', () => {
  measure();
  draw(proxy.p);
});
