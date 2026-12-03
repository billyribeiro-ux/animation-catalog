/**
 * Isometric extrude layers: five stacked display title planes breathe apart and back together
 * along a fixed isometric projection vector, creating rhythmic architectural depth.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MIN_STEP = 3; // closest per-layer offset in px when compressed
const MAX_STEP = 24; // widest per-layer offset in px at peak breath
const CYCLE = 3.2; // seconds for one full expand-and-contract breath
const ISO_ANGLE_DEG = 32; // isometric extrusion angle in degrees
// ---------------------------------------------------------------------------------------------

const layers = [...document.querySelectorAll('.iso-layer')];
const readout = document.querySelector('[data-readout]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const rad = (ISO_ANGLE_DEG * Math.PI) / 180;
const dirX = -Math.cos(rad);
const dirY = Math.sin(rad);

const state = { step: 7 };

function render(step) {
  // Center the 5-layer stack vertically/horizontally as it expands so framing stays balanced.
  const centerShift = 2 * step;
  layers.forEach((layer) => {
    const depth = Number(layer.dataset.depth);
    const x = (depth * step - centerShift * 0.55) * dirX;
    const y = (depth * step - centerShift * 0.55) * dirY;
    gsap.set(layer, { x, y });
  });
  readout.textContent = `EXTRUSION ${String(Math.round(step * 4)).padStart(2, '0')} PX`;
}

render(reduced ? 14 : state.step);

if (!reduced) {
  const tl = gsap.timeline({
    repeat: -1,
    onUpdate: () => render(state.step),
  });

  tl.to(state, { step: MAX_STEP, duration: CYCLE * 0.5, ease: 'sine.inOut' })
    .to(state, { step: MIN_STEP, duration: CYCLE * 0.5, ease: 'sine.inOut' });
}
