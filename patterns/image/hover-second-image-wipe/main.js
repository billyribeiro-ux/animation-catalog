/**
 * Second-image hover wipe: hovering the frame sweeps a second photograph cleanly over
 * the first via an animated clip-path, paired with a luminous wipe edge and counter-scale.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WIPE_DURATION = 1.3; // seconds for the second image to wipe fully across on hover
const RETURN_DURATION = 0.85; // seconds for the wipe to retract on pointer leave
const BASE_DRIFT_SCALE = 1.06; // subtle zoom on the outgoing image
const TOP_ENTER_SCALE = 1.1; // starting zoom on the incoming image before settling to 1
const EASE = 'sine.inOut';
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('[data-frame]');
const topLayer = document.querySelector('[data-top]');
const imgA = document.querySelector('[data-img-a]');
const imgB = document.querySelector('[data-img-b]');
const seam = document.querySelector('[data-seam]');
const fill = document.querySelector('[data-fill]');
const badge = document.querySelector('[data-badge]');
const labelA = document.querySelector('[data-label-a]');
const labelB = document.querySelector('[data-label-b]');

const state = { progress: 0 };

function render() {
  const p = state.progress;
  const insetRight = (1 - p) * 100;
  topLayer.style.clipPath = `inset(0 ${insetRight.toFixed(2)}% 0 0)`;

  // Subtle counter-scale gives the wipe physical depth instead of a flat cut.
  const scaleA = 1 + (BASE_DRIFT_SCALE - 1) * p;
  const scaleB = TOP_ENTER_SCALE - (TOP_ENTER_SCALE - 1) * p;
  imgA.style.transform = `scale(${scaleA.toFixed(4)})`;
  imgB.style.transform = `scale(${scaleB.toFixed(4)})`;

  // Show the glowing hairline seam only while the edge is traveling across the frame.
  const edgeGlow = Math.sin(p * Math.PI);
  seam.style.left = `${(p * 100).toFixed(2)}%`;
  seam.style.opacity = edgeGlow.toFixed(3);

  fill.style.transform = `scaleX(${p.toFixed(4)})`;
  const pct = String(Math.round(p * 100)).padStart(3, '0');
  badge.textContent = p < 0.5 ? `01 / Daylight · ${pct}%` : `02 / Afterglow · ${pct}%`;
  labelA.classList.toggle('active', p < 0.5);
  labelB.classList.toggle('active', p >= 0.5);
}

render();

frame.addEventListener('pointerenter', () => {
  gsap.to(state, {
    progress: 1,
    duration: WIPE_DURATION,
    ease: EASE,
    overwrite: true,
    onUpdate: render,
  });
});

frame.addEventListener('pointerleave', () => {
  gsap.to(state, {
    progress: 0,
    duration: RETURN_DURATION,
    ease: 'power2.inOut',
    overwrite: true,
    onUpdate: render,
  });
});
