/**
 * Layered Cutout Depth Drift.
 *
 * Three concentric masked planes of one photograph drift in opposing parallax directions
 * across a scrubbed ScrollTrigger arc while their inner image crops counter-pan for crisp
 * optical separation. Subtle pointer movement adds live depth response on hover.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const OUTER_DRIFT = 22; // horizontal parallax travel in px for outer frame
const MID_DRIFT = 42; // opposing horizontal travel in px for middle concentric cutout
const INNER_DRIFT = 64; // opposing travel in px for inner focal core
const VERTICAL_ARC = 24; // vertical arc elevation at mid-scroll
const POINTER_GAIN = 14; // optional extra pixel drift on mouse hover
const SCRUB = 0.55; // seconds the planes lag behind scroll
// ---------------------------------------------------------------------------------------------

const comp = document.querySelector('[data-comp]');
const outerEl = document.querySelector('[data-plane="outer"]');
const midEl = document.querySelector('[data-plane="mid"]');
const innerEl = document.querySelector('[data-plane="inner"]');
const outerImg = outerEl.querySelector('img');
const midImg = midEl.querySelector('img');
const innerImg = innerEl.querySelector('img');

const valOuter = document.querySelector('[data-val="outer"]');
const valMid = document.querySelector('[data-val="mid"]');
const valInner = document.querySelector('[data-val="inner"]');

const state = { progress: 0, px: 0, py: 0 };

function fmt(n) {
  const r = Math.round(n);
  return `${r >= 0 ? '+' : ''}${r}px`;
}

function render() {
  // Map scroll progress 0..1 to bipolar -1..+1 horizontal sweep and 0..1..0 arc
  const t = state.progress * 2 - 1;
  const arc = Math.sin(state.progress * Math.PI);

  const ox = t * OUTER_DRIFT + state.px * POINTER_GAIN * 0.4;
  const oy = -arc * VERTICAL_ARC * 0.45 + state.py * POINTER_GAIN * 0.4;

  const mx = -t * MID_DRIFT - state.px * POINTER_GAIN * 0.8;
  const my = arc * VERTICAL_ARC * 0.85 - state.py * POINTER_GAIN * 0.8;

  const ix = t * INNER_DRIFT + state.px * POINTER_GAIN * 1.25;
  const iy = -arc * VERTICAL_ARC * 1.15 + state.py * POINTER_GAIN * 1.25;

  gsap.set(outerEl, { x: ox, y: oy });
  gsap.set(midEl, { x: mx, y: my, scale: 1 + arc * 0.05 });
  gsap.set(innerEl, { x: ix, y: iy, scale: 1 + arc * 0.1 });

  // Counter-pan inner crops subtly so each cutout frames a distinct focal depth
  gsap.set(outerImg, { xPercent: -50 - t * 3.5, yPercent: -50, scale: 1.02 });
  gsap.set(midImg, { xPercent: -50 + t * 5.5, yPercent: -50 - arc * 3, scale: 1.14 });
  gsap.set(innerImg, { xPercent: -50 - t * 8, yPercent: -50 + arc * 4, scale: 1.3 });

  valOuter.textContent = fmt(ox);
  valMid.textContent = fmt(mx);
  valInner.textContent = fmt(ix);
}

render();

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(
  state,
  {
    progress: 1,
    onUpdate: render,
  },
  0,
);

comp.addEventListener('pointermove', (e) => {
  const rect = comp.getBoundingClientRect();
  const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
  const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
  gsap.to(state, { px: nx, py: ny, duration: 0.6, ease: 'power2.out', onUpdate: render });
});

comp.addEventListener('pointerleave', () => {
  gsap.to(state, { px: 0, py: 0, duration: 0.8, ease: 'power2.out', onUpdate: render });
});
