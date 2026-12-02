/**
 * Neon glow button: entering the target ignites multi-layered tube shadows, an ambient floor
 * reflection and a pointer-tracking plasma hotspot whose hue shifts between cyan and magenta
 * as the pointer crosses the button.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const IGNITE_DURATION = 1.15; // seconds for the neon tube to reach peak luminance
const TRACK_SMOOTH = 0.55; // seconds the plasma hotspot and floor spill lag behind the pointer
const PULSE_PERIOD = 1.6; // seconds per subtle high-voltage breathing cycle while hovered
const MAX_GLOW_PX = 54; // outer blur radius of the primary neon bloom
// ---------------------------------------------------------------------------------------------

const btn = document.querySelector('[data-neon-btn]');
const halo = document.querySelector('[data-halo]');
const plasma = document.querySelector('[data-plasma]');
const spill = document.querySelector('[data-spill]');
const dot = document.querySelector('[data-dot]');
const tubeEl = document.querySelector('[data-tube]');
const outputEl = document.querySelector('[data-output]');
const beamEl = document.querySelector('[data-beam]');

const state = { power: 0, px: 50, py: 50, pulse: 0 };
let hovered = false;
let igniteTween = null;
let pulseTween = null;

function renderGlow() {
  const intensity = Math.max(0, Math.min(1.25, state.power * (1 + state.pulse * 0.22)));
  const bias = (50 - state.px) / 50; // > 0 when pointer is left of center
  const cyanAlpha = 0.28 + intensity * 0.65;
  const magentaAlpha = Math.max(0.08, intensity * (0.42 + Math.max(0, bias) * 0.45));
  const offsetX = ((state.px - 50) / 50) * 18;
  const offsetY = ((state.py - 50) / 50) * 12;

  btn.style.setProperty('--px', `${state.px.toFixed(1)}%`);
  btn.style.setProperty('--py', `${state.py.toFixed(1)}%`);

  btn.style.borderColor =
    intensity > 0.05
      ? `rgba(${Math.round(0 + Math.max(0, bias) * 185)}, 244, 255, ${Math.min(1, 0.35 + intensity * 0.65).toFixed(2)})`
      : 'rgba(0, 240, 255, 0.34)';

  btn.style.color = intensity > 0.05 ? '#ffffff' : '#a8f6ff';
  btn.style.textShadow =
    intensity > 0.05
      ? `0 0 ${Math.round(10 * intensity)}px rgba(0, 240, 255, 0.95), 0 0 ${Math.round(24 * intensity)}px rgba(255, 43, 214, ${magentaAlpha.toFixed(2)})`
      : 'none';

  btn.style.boxShadow = [
    `0 0 ${Math.round(14 + 14 * intensity)}px rgba(0, 240, 255, ${cyanAlpha.toFixed(2)})`,
    `${offsetX.toFixed(1)}px ${offsetY.toFixed(1)}px ${Math.round(MAX_GLOW_PX * intensity)}px rgba(255, 43, 214, ${magentaAlpha.toFixed(2)})`,
    `0 0 ${Math.round(74 * intensity)}px rgba(0, 240, 255, ${(intensity * 0.42).toFixed(2)})`,
    `inset 0 0 ${Math.round(14 + 22 * intensity)}px rgba(0, 240, 255, ${(0.08 + intensity * 0.46).toFixed(2)})`,
  ].join(', ');

  gsap.set(halo, { opacity: Math.min(1, intensity * 0.95) });
  gsap.set(plasma, { opacity: Math.min(1, intensity) });
  gsap.set(spill, {
    opacity: 0.08 + intensity * 0.85,
    x: offsetX * 2.4,
    scaleX: 1 + intensity * 0.18,
  });
  gsap.set(dot, {
    opacity: 0.45 + intensity * 0.55,
    boxShadow: `0 0 ${Math.round(16 * intensity)}px #00f0ff, 0 0 ${Math.round(28 * intensity)}px #ff2bd6`,
    scale: 1 + intensity * 0.3,
  });

  outputEl.textContent = `${Math.round(14 + intensity * 86)}%`;
  if (!hovered && intensity < 0.08) {
    tubeEl.textContent = 'Standby';
  } else if (intensity < 0.72) {
    tubeEl.textContent = 'Igniting';
  } else {
    tubeEl.textContent = 'Peak Voltage';
  }
  beamEl.textContent = `${Math.round(state.px)}%, ${Math.round(state.py)}%`;
}

function updatePointer(event) {
  const rect = btn.getBoundingClientRect();
  const nx = Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100));
  const ny = Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100));
  gsap.to(state, {
    px: nx,
    py: ny,
    duration: TRACK_SMOOTH,
    ease: 'power2.out',
    overwrite: 'auto',
    onUpdate: renderGlow,
  });
}

btn.addEventListener('pointerenter', (event) => {
  hovered = true;
  if (igniteTween) igniteTween.kill();
  if (pulseTween) pulseTween.kill();
  updatePointer(event);
  igniteTween = gsap.to(state, {
    power: 1,
    duration: IGNITE_DURATION,
    ease: 'power2.out',
    onUpdate: renderGlow,
  });
  pulseTween = gsap.to(state, {
    pulse: 1,
    duration: PULSE_PERIOD / 2,
    repeat: -1,
    yoyo: true,
    ease: 'sine.inOut',
    onUpdate: renderGlow,
  });
});

btn.addEventListener('pointermove', updatePointer);

btn.addEventListener('pointerleave', () => {
  hovered = false;
  if (igniteTween) igniteTween.kill();
  if (pulseTween) pulseTween.kill();
  igniteTween = gsap.to(state, {
    power: 0,
    pulse: 0,
    px: 50,
    py: 50,
    duration: 0.7,
    ease: 'power2.out',
    onUpdate: renderGlow,
  });
});

renderGlow();
