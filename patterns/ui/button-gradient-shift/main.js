/**
 * Shifting gradient button: hovering sweeps an oversized multi-stop gradient smoothly from
 * cool indigo through magenta to warm solar amber, while pointer movement tilts the gradient
 * angle and shifts the matching diffused under-glow.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SHIFT_DURATION = 1.6; // seconds for the gradient to sweep across its spectrum
const ANGLE_BASE = 115; // resting gradient angle in degrees
const ANGLE_SWING = 48; // maximum degrees the pointer tilts the gradient flow
const LIFT_PX = 4; // subtle upward lift in pixels while hovered
// ---------------------------------------------------------------------------------------------

const btn = document.querySelector('[data-gradient-btn]');
const aura = document.querySelector('[data-aura]');
const arrow = document.querySelector('[data-arrow]');
const swatch = document.querySelector('[data-swatch]');
const phaseEl = document.querySelector('[data-phase]');
const offsetEl = document.querySelector('[data-offset]');
const angleEl = document.querySelector('[data-angle]');
const scaleEl = document.querySelector('[data-scale]');

const state = { pos: 0, angle: ANGLE_BASE, lift: 0, auraOpacity: 0.34, arrowX: 0 };
let sweepTween = null;

function applyGradient() {
  const grad = `linear-gradient(${state.angle.toFixed(1)}deg, #3b47e6 0%, #9333ea 28%, #ec4899 55%, #f97316 80%, #eab308 100%)`;
  const bgPos = `${state.pos.toFixed(1)}% 50%`;

  btn.style.backgroundImage = grad;
  btn.style.backgroundPosition = bgPos;
  aura.style.backgroundImage = grad;
  aura.style.backgroundPosition = bgPos;
  swatch.style.backgroundImage = grad;
  swatch.style.backgroundPosition = bgPos;

  const scale = 1 + (state.lift / LIFT_PX) * 0.025;
  gsap.set(btn, { y: -state.lift, scale });
  gsap.set(aura, { opacity: state.auraOpacity, y: state.lift * 0.6, scale: 0.96 + (state.lift / LIFT_PX) * 0.1 });
  gsap.set(arrow, { x: state.arrowX });

  offsetEl.textContent = `${Math.round(state.pos)}%`;
  angleEl.textContent = `${Math.round(state.angle)}°`;
  scaleEl.textContent = `${scale.toFixed(2)}×`;
  if (state.pos < 5) {
    phaseEl.textContent = 'Idle · 00%';
  } else if (state.pos < 62) {
    phaseEl.textContent = `Mid Sweep · ${String(Math.round(state.pos)).padStart(2, '0')}%`;
  } else {
    phaseEl.textContent = `Solar Peak · ${Math.round(state.pos)}%`;
  }
}

function handlePointer(event) {
  const rect = btn.getBoundingClientRect();
  const nx = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  const ny = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
  const targetAngle = ANGLE_BASE + (0.5 - nx) * ANGLE_SWING + (ny - 0.5) * 26;
  gsap.to(state, {
    angle: targetAngle,
    duration: 0.6,
    ease: 'power2.out',
    overwrite: 'auto',
    onUpdate: applyGradient,
  });
}

btn.addEventListener('pointerenter', (event) => {
  if (sweepTween) sweepTween.kill();
  handlePointer(event);
  sweepTween = gsap.to(state, {
    pos: 100,
    lift: LIFT_PX,
    auraOpacity: 0.68,
    arrowX: 6,
    duration: SHIFT_DURATION,
    ease: 'sine.inOut',
    onUpdate: applyGradient,
  });
});

btn.addEventListener('pointermove', handlePointer);

btn.addEventListener('pointerleave', () => {
  if (sweepTween) sweepTween.kill();
  sweepTween = gsap.to(state, {
    pos: 0,
    angle: ANGLE_BASE,
    lift: 0,
    auraOpacity: 0.34,
    arrowX: 0,
    duration: 0.9,
    ease: 'power2.out',
    onUpdate: applyGradient,
  });
});

applyGradient();
