/**
 * Stencil Cutout Spotlight.
 * A moving radial beam sweeps across a background-clipped display headline, illuminating only
 * the glyph regions inside the spotlight cone while the rest remains a dark etched stencil.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BEAM_RADIUS = 270; // radius in pixels of the radial spotlight cone
const SWEEP_PERIOD = 3.8; // seconds for one full left-to-right-to-left spotlight sweep
const SWEEP_SPAN_X = 0.36; // horizontal travel amplitude as a fraction of viewport width
const SWEEP_SPAN_Y = 0.18; // vertical figure-eight amplitude as a fraction of headline height
const POINTER_DAMP = 0.12; // smoothing factor when following a visitor's pointer
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const lit = document.querySelector('[data-lit]');
const coords = document.querySelector('[data-coords]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const TWO_PI = Math.PI * 2;
const startTime = performance.now();

stage.style.setProperty('--radius', `${BEAM_RADIUS}px`);

let pointerActive = false;
let pointerX = 0;
let pointerY = 0;
let currentX = 0;
let currentY = 0;
let initialized = false;

stage.addEventListener('pointermove', (event) => {
  pointerActive = true;
  pointerX = event.clientX;
  pointerY = event.clientY;
});

stage.addEventListener('pointerleave', () => {
  pointerActive = false;
});

function setBeam(clientX, clientY) {
  const stageRect = stage.getBoundingClientRect();
  const litRect = lit.getBoundingClientRect();

  const sx = ((clientX - stageRect.left) / Math.max(1, stageRect.width)) * 100;
  const sy = ((clientY - stageRect.top) / Math.max(1, stageRect.height)) * 100;
  const bx = clientX - litRect.left;
  const by = clientY - litRect.top;

  stage.style.setProperty('--sx', `${sx.toFixed(2)}%`);
  stage.style.setProperty('--sy', `${sy.toFixed(2)}%`);
  lit.style.setProperty('--bx', `${bx.toFixed(1)}px`);
  lit.style.setProperty('--by', `${by.toFixed(1)}px`);

  coords.textContent = `${String(Math.round(sx)).padStart(3, '0')} · ${String(Math.round(sy)).padStart(3, '0')}`;
}

function render(seconds) {
  const litRect = lit.getBoundingClientRect();
  const centerX = litRect.left + litRect.width * 0.5;
  const centerY = litRect.top + litRect.height * 0.5;

  let targetX = centerX;
  let targetY = centerY;

  if (pointerActive) {
    targetX = pointerX;
    targetY = pointerY;
  } else if (!reduced) {
    // Phase offset starts near the left edge so early frames sweep boldly across center to right.
    const angle = (seconds / SWEEP_PERIOD) * TWO_PI + Math.PI * 0.92;
    targetX = centerX + Math.cos(angle) * window.innerWidth * SWEEP_SPAN_X;
    targetY = centerY + Math.sin(angle * 2) * litRect.height * SWEEP_SPAN_Y;
  }

  if (!initialized || !pointerActive) {
    currentX = targetX;
    currentY = targetY;
    initialized = true;
  } else {
    currentX += (targetX - currentX) * POINTER_DAMP;
    currentY += (targetY - currentY) * POINTER_DAMP;
  }

  setBeam(currentX, currentY);
}

function frame(now) {
  render((now - startTime) / 1000);
  if (!reduced) requestAnimationFrame(frame);
}

document.fonts.ready.then(() => {
  render(0);
  if (!reduced) requestAnimationFrame(frame);
});

window.addEventListener('resize', () => {
  render((performance.now() - startTime) / 1000);
});
