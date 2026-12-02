/**
 * Hover fill from cursor: on pointerenter, a full inverted twin layer reveals through a
 * circular clip-path centered on the exact entry coordinates and expands to the farthest
 * corner; on pointerleave, it collapses smoothly toward the exit point.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const EXPAND_DURATION = 1.05; // seconds for the circular flood fill to reach the farthest corner
const RETRACT_DURATION = 0.72; // seconds to contract back to the exit point
const EXPAND_EASE = 'power2.out';
const RETRACT_EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const rows = [...document.querySelectorAll('[data-row]')];

function farthestCorner(x, y, width, height) {
  return Math.max(
    Math.hypot(x, y),
    Math.hypot(width - x, y),
    Math.hypot(x, height - y),
    Math.hypot(width - x, height - y),
  );
}

rows.forEach((row) => {
  const fill = row.querySelector('[data-fill]');
  const origin = row.querySelector('[data-origin]');
  const state = { r: 0, x: 0, y: 0 };
  let tween = null;

  function apply() {
    fill.style.clipPath = `circle(${state.r.toFixed(1)}px at ${state.x.toFixed(1)}px ${state.y.toFixed(1)}px)`;
    gsap.set(origin, { x: state.x, y: state.y });
  }

  row.addEventListener('pointerenter', (event) => {
    const rect = row.getBoundingClientRect();
    state.x = Math.max(0, Math.min(rect.width, event.clientX - rect.left));
    state.y = Math.max(0, Math.min(rect.height, event.clientY - rect.top));
    const maxR = farthestCorner(state.x, state.y, rect.width, rect.height) + 4;

    tween?.kill();
    apply();
    tween = gsap.to(state, {
      r: maxR,
      duration: EXPAND_DURATION,
      ease: EXPAND_EASE,
      onUpdate: apply,
    });
  });

  row.addEventListener('pointerleave', (event) => {
    const rect = row.getBoundingClientRect();
    state.x = Math.max(0, Math.min(rect.width, event.clientX - rect.left));
    state.y = Math.max(0, Math.min(rect.height, event.clientY - rect.top));

    tween?.kill();
    tween = gsap.to(state, {
      r: 0,
      duration: RETRACT_DURATION,
      ease: RETRACT_EASE,
      onUpdate: apply,
    });
  });
});
