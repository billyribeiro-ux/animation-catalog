/**
 * Seedling growth timelapse.
 *
 * Scroll scrubs sixty days of growth on a pinned botanical plate: the seed halves crack
 * apart, a root threads down, the stem draws itself upward, four true leaves unfurl from
 * points measured along the drawn stem, a bud forms and the corolla opens petal by petal.
 * A date ruler on the left and a day/phase readout are driven from the same progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the growth lags behind the scroll
const LEAF_POINTS = [0.32, 0.47, 0.63, 0.78]; // where each leaf sits along the stem
const LEAF_TILT = 16; // resting tilt of a leaf, degrees below horizontal
const PHASES = [
  { at: 0.06, text: 'Germination — the root breaks' },
  { at: 0.3, text: 'Seedling — cotyledons open' },
  { at: 0.52, text: 'Vegetative — true leaves' },
  { at: 0.72, text: 'Budding — the stem holds a bud' },
  { at: 0.9, text: 'Bloom — corolla fully open' },
];
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('.track');
const stem = document.querySelector('[data-stem]');
const leaves = [...document.querySelectorAll('[data-leaf]')];
const petals = [...document.querySelectorAll('[data-petal]')];
const ticks = [...document.querySelectorAll('[data-tick]')];
const dayEl = document.querySelector('[data-day]');
const phaseEl = document.querySelector('[data-phase]');
const fill = document.querySelector('[data-fill]');

const stemLen = stem.getTotalLength();

// Leaves start folded at their attach point on the stem.
const leafState = leaves.map((leaf, index) => {
  const side = leaf.dataset.leaf;
  const point = stem.getPointAtLength(stemLen * LEAF_POINTS[index]);
  const base = side === 'left' ? 180 - LEAF_TILT : LEAF_TILT;
  return { leaf, side, x: point.x, y: point.y, base };
});
leafState.forEach(({ leaf, side, x, y }) => {
  gsap.set(leaf, {
    x, y,
    scale: 0.05,
    rotation: side === 'left' ? -52 : 52,
    transformOrigin: side === 'left' ? '100% 50%' : '0% 50%',
  });
});

// Starting states live outside the scrubbed timeline.
gsap.set('[data-seed-half]', { x: 0, y: 0 });
gsap.set('[data-root]', { attr: { 'stroke-dasharray': 60, 'stroke-dashoffset': 60 } });
gsap.set(stem, { attr: { 'stroke-dasharray': stemLen, 'stroke-dashoffset': stemLen, 'stroke-width': 3 } });
gsap.set('[data-bud]', { scale: 0, transformOrigin: '50% 100%' });
gsap.set('[data-flower]', { x: 464, y: 244 });
gsap.set(petals, { scale: 0, transformOrigin: '50% 100%' });
gsap.set('[data-flower] circle, [data-flower] g:not([data-petal])', { autoAlpha: 0 });

const timeline = gsap.timeline({
  defaults: { ease: 'power2.out' },
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      updateHud(self.progress);
    },
  },
});

// Germination: the seed cracks, the root threads down.
timeline
  .to('[data-seed-half]:first-child', { x: -8, rotation: -14, transformOrigin: '50% 100%', duration: 0.05 }, 0.01)
  .to('[data-seed-half]:nth-of-type(2)', { x: 8, rotation: 14, transformOrigin: '50% 100%', duration: 0.05 }, 0.01)
  .to('[data-root]', { attr: { 'stroke-dashoffset': 0 }, duration: 0.06, ease: 'power1.inOut' }, 0.05);

// The stem climbs in two pushes, thickening as it goes.
timeline
  .fromTo(stem, { attr: { 'stroke-dashoffset': stemLen, 'stroke-width': 3 } }, { attr: { 'stroke-dashoffset': stemLen * 0.55, 'stroke-width': 4.5 }, duration: 0.26, ease: 'power1.inOut' }, 0.07)
  .to(stem, { attr: { 'stroke-dashoffset': 0, 'stroke-width': 6 }, duration: 0.3, ease: 'power1.inOut' }, 0.36);

// Leaves unfurl one after another, alternating sides.
leafState.forEach(({ leaf, side }, index) => {
  timeline.to(
    leaf,
    { scale: 1, rotation: side === 'left' ? 180 - LEAF_TILT + 180 : LEAF_TILT, duration: 0.09, ease: 'back.out(1.5)' },
    0.3 + index * 0.1
  );
});

// Bud, then bloom.
timeline
  .to('[data-bud]', { scale: 1, duration: 0.08, ease: 'back.out(1.6)' }, 0.62)
  .to('[data-bud]', { autoAlpha: 0, duration: 0.04 }, 0.78)
  .to('[data-flower] circle, [data-flower] g:not([data-petal])', { autoAlpha: 1, duration: 0.04 }, 0.9);
petals.forEach((petal, index) => {
  timeline.to(
    petal,
    { scale: 1, duration: 0.08, ease: 'back.out(1.7)' },
    0.78 + index * 0.02
  );
});
timeline.to('[data-note]', { autoAlpha: 1, duration: 0.06 }, 0.92);

const ticksTop = [0, 0.2, 0.4, 0.6, 0.8];

function updateHud(progress) {
  ticks.forEach((tick, index) => {
    const on = progress >= ticksTop[index];
    tick.querySelector('line').setAttribute('stroke', on ? '#3e7d44' : '#c9c0a8');
    const label = tick.querySelector('text');
    label.setAttribute('fill', on ? '#22301f' : '#a89f88');
  });

  dayEl.textContent = String(1 + Math.round(progress * 63)).padStart(2, '0');
  let phase = 'Sowing — seed in cold soil';
  for (const entry of PHASES) if (progress >= entry.at) phase = entry.text;
  phaseEl.textContent = phase;
  gsap.set(fill, { scaleX: progress });
}

updateHud(0);
