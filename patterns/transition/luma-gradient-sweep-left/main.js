/**
 * Luma gradient sweep left transition.
 * A soft high-contrast linear gradient mask sweeps from right to left across the incoming view,
 * producing a feathered optical crossfade between two editorial spreads.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.9; // seconds for the luminance gradient to sweep right-to-left
const FEATHER = 28; // percentage width of the soft gradient transition band
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const viewB = document.querySelector('[data-view-b]');
const trigger = document.querySelector('[data-trigger]');

let revealed = false;
let busy = false;
const state = { sweep: -FEATHER };

function applyMask() {
  const solid = state.sweep;
  const soft = state.sweep + FEATHER;
  const grad = `linear-gradient(to left, #000 ${solid.toFixed(1)}%, transparent ${soft.toFixed(1)}%)`;
  viewB.style.webkitMaskImage = grad;
  viewB.style.maskImage = grad;
}

applyMask();

function toggle() {
  if (busy) return;
  busy = true;
  revealed = !revealed;

  gsap.to(state, {
    sweep: revealed ? 100 : -FEATHER,
    duration: DURATION,
    ease: EASE,
    onUpdate: applyMask,
    onComplete() {
      trigger.textContent = revealed ? 'Sweep Luma Right' : 'Sweep Luma Left';
      busy = false;
    },
  });
}

trigger.addEventListener('click', toggle);
