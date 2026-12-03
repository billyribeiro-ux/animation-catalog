/**
 * Prism spectrum shadow type: five chromatic planes stacked beneath a crisp white display title
 * fan outward along coupled X and Y breathing oscillations, with subtle pointer bias.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_OFFSET_X = 54; // maximum horizontal dispersion in pixels for the outermost band
const MAX_OFFSET_Y = 36; // maximum vertical dispersion in pixels for the outermost band
const FREQ_X = 1.45; // radians per second along the horizontal breathing axis
const FREQ_Y = 1.05; // radians per second along the vertical breathing axis
const BAND_OPACITIES = [0.92, 0.84, 0.76, 0.68, 0.6]; // near-to-far band opacity steps
const POINTER_PULL = 22; // extra dispersion shift in pixels when the pointer moves across stage
const WARMUP_SEC = 0.4; // starting phase so the initial frame opens with a visible fan
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const bands = [...document.querySelectorAll('[data-band]')].sort(
  (a, b) => Number(a.dataset.band) - Number(b.dataset.band)
);
const readout = document.querySelector('[data-readout]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const startAt = performance.now();
const pointer = { targetX: 0, targetY: 0, x: 0, y: 0 };

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.targetX = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
  pointer.targetY = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
});
stage.addEventListener('pointerleave', () => {
  pointer.targetX = 0;
  pointer.targetY = 0;
});

function render(nowSec) {
  const t = nowSec + WARMUP_SEC;
  pointer.x += (pointer.targetX - pointer.x) * 0.08;
  pointer.y += (pointer.targetY - pointer.y) * 0.08;

  const breath = 0.72 + 0.28 * Math.sin(t * 0.85);
  const dx = Math.cos(t * FREQ_X) * MAX_OFFSET_X * breath + pointer.x * POINTER_PULL;
  const dy = Math.sin(t * FREQ_Y) * MAX_OFFSET_Y * breath + pointer.y * POINTER_PULL * 0.7;

  const total = bands.length;
  for (let i = 0; i < total; i++) {
    const weight = (i + 1) / total;
    const x = dx * weight;
    const y = dy * weight;
    const band = bands[i];
    band.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
    band.style.opacity = String(BAND_OPACITIES[i]);
  }

  const signX = dx >= 0 ? '+' : '-';
  const signY = dy >= 0 ? '+' : '-';
  readout.textContent = `ΔX ${signX}${Math.abs(dx).toFixed(1).padStart(4, '0')}PX · ΔY ${signY}${Math.abs(dy).toFixed(1).padStart(4, '0')}PX`;
}

if (reduced) {
  render(0);
} else {
  render(0);
  gsap.ticker.add(() => {
    render((performance.now() - startAt) / 1000);
  });
}
