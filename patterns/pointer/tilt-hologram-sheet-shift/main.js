/**
 * Holographic sheet shift: CSS 3D perspective tilt paired with opposing diffraction rainbow
 * gradient layers and a moving specular highlight. Tilting the collector sheet toward the
 * pointer sweeps the spectral bands, counter-grating phase, and specular glare smoothly.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_TILT_DEG = 26; // maximum sheet rotation on X and Y axes in degrees
const REST_ROT_Y = 16; // resting showcase Y angle in degrees
const REST_ROT_X = 9; // resting showcase X angle in degrees
const BAND_TRAVEL = 92; // percentage travel of the primary rainbow bands across the foil
const HUE_SWEEP = 300; // degrees of spectral hue rotation across the tilt range
const DAMP_RATE = 8.5; // framerate-independent exponential follow rate (per second)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-foil-stage]');
const sheet = document.querySelector('[data-foil-sheet]');
const tiltOut = document.querySelector('[data-tilt-out]');
const bandOut = document.querySelector('[data-band-out]');

const state = {
  hovered: false,
  targetRotX: REST_ROT_X,
  targetRotY: REST_ROT_Y,
  targetX: 0.72,
  targetY: 0.26,
  curRotX: REST_ROT_X,
  curRotY: REST_ROT_Y,
  curX: 0.72,
  curY: 0.26,
  hoverMix: 0,
};

function updatePointer(event) {
  const rect = stage.getBoundingClientRect();
  const nx = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  const ny = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
  state.hovered = true;
  state.targetX = nx;
  state.targetY = ny;
  // Sheet leans toward the pointer: left pointer dips left edge (-rotateY), bottom dips bottom (-rotateX)
  state.targetRotY = (nx - 0.5) * 2 * MAX_TILT_DEG;
  state.targetRotX = -(ny - 0.5) * 2 * MAX_TILT_DEG;
}

stage.addEventListener('pointerenter', updatePointer);
stage.addEventListener('pointermove', updatePointer);
stage.addEventListener('pointerleave', () => {
  state.hovered = false;
  state.targetRotX = REST_ROT_X;
  state.targetRotY = REST_ROT_Y;
  state.targetX = 0.72;
  state.targetY = 0.26;
});

function applySheet() {
  const scale = 1 + state.hoverMix * 0.055;
  gsap.set(sheet, {
    rotationX: state.curRotX,
    rotationY: state.curRotY,
    scale,
    transformPerspective: 1100,
  });

  // Add horizontal and vertical tilt components so diagonal tilts reinforce band travel
  const tiltPhase = (state.curRotY + state.curRotX * 0.9) / (MAX_TILT_DEG * 1.45);
  const normalized = Math.max(0, Math.min(1, 0.5 - tiltPhase * 0.58));
  const bandPos = 4 + normalized * BAND_TRAVEL;
  const counterPos = 96 - normalized * BAND_TRAVEL;
  const hueDeg = normalized * HUE_SWEEP;

  sheet.style.setProperty('--band-pos', `${bandPos.toFixed(2)}%`);
  sheet.style.setProperty('--band-pos-2', `${counterPos.toFixed(2)}%`);
  sheet.style.setProperty('--hue', `${hueDeg.toFixed(1)}deg`);
  sheet.style.setProperty('--glare-x', `${(state.curX * 100).toFixed(1)}%`);
  sheet.style.setProperty('--glare-y', `${(state.curY * 100).toFixed(1)}%`);
  sheet.style.setProperty('--glare-opacity', (0.32 + state.hoverMix * 0.62).toFixed(2));

  const fmt = (n) => `${n >= 0 ? '+' : '-'}${String(Math.abs(Math.round(n))).padStart(2, '0')}°`;
  tiltOut.textContent = `${fmt(state.curRotY)} · ${fmt(state.curRotX)}`;
  const wavelength = Math.round(420 + normalized * 240);
  bandOut.textContent = `${wavelength} nm`;
}

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.4, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const alpha = 1 - Math.exp(-DAMP_RATE * dt);

  state.curRotX += (state.targetRotX - state.curRotX) * alpha;
  state.curRotY += (state.targetRotY - state.curRotY) * alpha;
  state.curX += (state.targetX - state.curX) * alpha;
  state.curY += (state.targetY - state.curY) * alpha;
  const targetMix = state.hovered ? 1 : 0;
  state.hoverMix += (targetMix - state.hoverMix) * alpha;

  applySheet();
  requestAnimationFrame(frame);
}

applySheet();
requestAnimationFrame(frame);
