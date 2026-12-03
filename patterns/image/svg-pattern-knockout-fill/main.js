/**
 * SVG pattern knockout fill: a repeating SVG <pattern> inside a <mask> reveals an artwork
 * as each geometric cell expands, squares off, and rotates into seamless full coverage.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TILE_SIZE = 44; // SVG user-unit pitch of the repeating knockout pattern
const MIN_CELL = 19; // initial aperture size at scroll 0 (leaves artwork peeking through)
const MAX_CELL = 46; // final aperture size (> TILE_SIZE so cells fuse seamlessly)
const START_ANGLE = 45; // initial rotation of the pattern lattice in degrees
const SCRUB = 0.8; // seconds the mask lags behind scroll
// ---------------------------------------------------------------------------------------------

const pattern = document.querySelector('[data-pattern]');
const cell = document.querySelector('[data-cell]');
const pctReadout = document.querySelector('[data-fill-pct]');
const angleReadout = document.querySelector('[data-angle]');
const bar = document.querySelector('[data-bar]');

const state = { progress: 0 };

function applyMask(progress) {
  const eased = progress * progress * (3 - 2 * progress);
  const size = MIN_CELL + (MAX_CELL - MIN_CELL) * eased;
  const offset = (TILE_SIZE - size) / 2;
  const radius = Math.max(0, (1 - Math.min(1, progress * 1.15)) * (size * 0.48));
  const angle = START_ANGLE * (1 - eased);

  cell.setAttribute('x', offset.toFixed(2));
  cell.setAttribute('y', offset.toFixed(2));
  cell.setAttribute('width', size.toFixed(2));
  cell.setAttribute('height', size.toFixed(2));
  cell.setAttribute('rx', radius.toFixed(2));
  pattern.setAttribute('patternTransform', `rotate(${angle.toFixed(2)})`);

  const coverage = Math.min(100, Math.round((Math.min(size, TILE_SIZE) / TILE_SIZE) ** 2 * 100));
  pctReadout.textContent = `${String(coverage).padStart(3, '0')}%`;
  angleReadout.textContent = `${angle.toFixed(1)}°`;
  gsap.set(bar, { scaleX: progress });
}

applyMask(0);

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(state, {
  progress: 1,
  onUpdate: () => applyMask(state.progress),
}, 0);
