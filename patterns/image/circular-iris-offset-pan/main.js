/**
 * Circular iris offset pan.
 *
 * A soft radial-gradient spotlight mask and matching optical reticle glide smoothly across
 * four quadrants of a dim darkroom photograph as scroll scrubs a single 0-1 timeline.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the iris spotlight lags behind scroll
const IRIS_RADIUS = 205; // px outer radius of the soft circular spotlight mask
const QUADRANTS = [
  { x: 24, y: 28, label: 'Q1 · UPPER LEFT APERTURE' },
  { x: 76, y: 29, label: 'Q2 · UPPER RIGHT APERTURE' },
  { x: 75, y: 72, label: 'Q3 · LOWER RIGHT APERTURE' },
  { x: 25, y: 71, label: 'Q4 · LOWER LEFT APERTURE' },
];
// ---------------------------------------------------------------------------------------------

const lit = document.querySelector('[data-lit]');
const reticle = document.querySelector('[data-reticle]');
const noteEl = document.querySelector('[data-note]');
const coordsEl = document.querySelector('[data-coords]');

lit.style.setProperty('--ir', `${IRIS_RADIUS}px`);
reticle.style.width = `${Math.round(IRIS_RADIUS * 1.48)}px`;
reticle.style.height = `${Math.round(IRIS_RADIUS * 1.48)}px`;

const state = { progress: 0 };

function updateIris() {
  const p = Math.max(0, Math.min(1, state.progress));
  const scaled = p * (QUADRANTS.length - 1);
  const seg = Math.min(QUADRANTS.length - 2, Math.floor(scaled));
  const local = scaled - seg;
  const smooth = local * local * (3 - 2 * local);

  const a = QUADRANTS[seg];
  const b = QUADRANTS[seg + 1];
  const x = a.x + (b.x - a.x) * smooth;
  const y = a.y + (b.y - a.y) * smooth;

  lit.style.setProperty('--ix', `${x.toFixed(2)}%`);
  lit.style.setProperty('--iy', `${y.toFixed(2)}%`);
  reticle.style.left = `${x.toFixed(2)}%`;
  reticle.style.top = `${y.toFixed(2)}%`;

  const nearest = Math.round(scaled);
  noteEl.textContent = QUADRANTS[nearest].label;
  coordsEl.textContent = `X ${String(Math.round(x)).padStart(2, '0')}% · Y ${String(Math.round(y)).padStart(2, '0')}%`;
}

updateIris();

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, { progress: 1, onUpdate: updateIris }, 0);
