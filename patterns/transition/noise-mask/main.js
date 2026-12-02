/**
 * Noise mask: combines a directional gradient with SVG fractal noise via feComposite, then
 * sweeps a feColorMatrix threshold across the field so the incoming section materializes
 * through organic noise islands.
 */
import gsap from 'gsap';

gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.55; // seconds for the noise threshold to sweep 0 -> 1
const EASE = 'power1.in'; // progression curve of the dissolve
const NOISE_FREQ = 0.011; // fractal noise scale (lower = larger organic islands)
const EDGE_SHARPNESS = 24; // contrast slope of the threshold edge (higher = crisper)
const DIRECTION_WEIGHT = 0.45; // balance between directional wipe and organic noise pockets
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const sections = [...document.querySelectorAll('[data-section]')];
const svg = document.querySelector('[data-svg]');
const filter = document.getElementById('noise-thresh');
const mask = document.getElementById('noise-wipe-mask');
const rect = document.getElementById('noise-mask-rect');
const turb = document.getElementById('noise-turb');
const matrix = document.getElementById('noise-matrix');
const composite = filter.querySelector('feComposite');

let current = 0;
let busy = false;

function resize() {
  const width = Math.max(1, stage.clientWidth);
  const height = Math.max(1, stage.clientHeight);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  filter.setAttribute('x', '0');
  filter.setAttribute('y', '0');
  filter.setAttribute('width', String(width));
  filter.setAttribute('height', String(height));
  mask.setAttribute('x', '0');
  mask.setAttribute('y', '0');
  mask.setAttribute('width', String(width));
  mask.setAttribute('height', String(height));
  rect.setAttribute('x', '0');
  rect.setAttribute('y', '0');
  rect.setAttribute('width', String(width));
  rect.setAttribute('height', String(height));
}

function applyConfig() {
  turb.setAttribute('baseFrequency', String(NOISE_FREQ));
  composite.setAttribute('k2', String(DIRECTION_WEIGHT));
  composite.setAttribute('k3', String(1 - DIRECTION_WEIGHT));
}

function setThreshold(progress) {
  // Map progress [0..1] onto feColorMatrix offset so 0 yields all-black and 1 yields all-white.
  const minOffset = -(EDGE_SHARPNESS * 0.96);
  const maxOffset = 0.6;
  const offset = minOffset + (maxOffset - minOffset) * progress;
  const s = EDGE_SHARPNESS.toFixed(2);
  const o = offset.toFixed(3);
  matrix.setAttribute('values', `${s} 0 0 0 ${o}  ${s} 0 0 0 ${o}  ${s} 0 0 0 ${o}  0 0 0 0 1`);
}

function transitionTo(next) {
  if (busy || next === current) return;
  busy = true;

  const outSec = sections[current];
  const inSec = sections[next];
  const outTheme = current === 0 ? 'section--moss' : 'section--clay';
  const inTheme = next === 0 ? 'section--moss' : 'section--clay';

  outSec.className = `section ${outTheme} is-under`;
  inSec.className = `section ${inTheme} is-masked`;

  const proxy = { p: 0 };
  setThreshold(0);

  gsap.to(proxy, {
    p: 1,
    duration: DURATION,
    ease: EASE,
    onUpdate() {
      setThreshold(proxy.p);
    },
    onComplete() {
      outSec.className = `section ${outTheme} is-hidden`;
      inSec.className = `section ${inTheme} is-active`;
      current = next;
      busy = false;
    },
  });
}

document.querySelectorAll('[data-trigger]').forEach((button) => {
  button.addEventListener('click', () => transitionTo(current === 0 ? 1 : 0));
});

applyConfig();
window.addEventListener('resize', resize);
resize();
