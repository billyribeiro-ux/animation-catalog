/**
 * Parallax depth card: foreground, midground, and background cut layers translate at
 * distinct depth multipliers along a smooth Lissajous figure-eight camera drift while
 * the framing card tilts gently in 3D perspective.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DRIFT_PERIOD = 4.2; // seconds for one full figure-eight camera orbit
const BG_SHIFT = 14; // background layer translation amplitude in pixels
const MID_SHIFT = 36; // midground cutout translation amplitude in pixels
const FG_SHIFT = 66; // foreground archway translation amplitude in pixels
const TILT_DEG = 8.5; // max 3D card perspective tilt in degrees
const PHASE_OFFSET = 0.4; // initial radian offset so frame 0 opens off-center
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const card = document.querySelector('[data-card]');
const bgLayer = document.querySelector('[data-layer="bg"]');
const midLayer = document.querySelector('[data-layer="mid"]');
const fgLayer = document.querySelector('[data-layer="fg"]');
const glare = document.querySelector('[data-glare]');
const camEl = document.querySelector('[data-cam]');

let pointerMix = 0;
let ptrX = 0;
let ptrY = 0;

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  ptrX = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
  ptrY = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
  pointerMix = 0.45;
});

stage.addEventListener('pointerleave', () => {
  pointerMix = 0;
});

const startMs = performance.now();

function render(nowMs) {
  const t = (nowMs - startMs) / 1000;
  const omega = (t / DRIFT_PERIOD) * Math.PI * 2 + PHASE_OFFSET;

  // Lissajous figure-eight camera orbit: x = sin(w), y = sin(2w) * 0.65.
  let cx = Math.sin(omega);
  let cy = Math.sin(omega * 2) * 0.68;

  if (pointerMix > 0) {
    cx = cx * (1 - pointerMix) + ptrX * pointerMix;
    cy = cy * (1 - pointerMix) + ptrY * pointerMix;
  }

  // Gentle 3D card tilt facing the virtual camera position.
  const rotY = cx * TILT_DEG;
  const rotX = -cy * TILT_DEG * 0.85;
  card.style.transform = `rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg)`;

  // Distinct parallax shifts per depth plane.
  bgLayer.style.transform = `translate3d(${(-cx * BG_SHIFT).toFixed(2)}px, ${(-cy * BG_SHIFT).toFixed(2)}px, 0)`;
  midLayer.style.transform = `translate3d(${(-cx * MID_SHIFT).toFixed(2)}px, ${(-cy * MID_SHIFT).toFixed(2)}px, 0)`;
  fgLayer.style.transform = `translate3d(${(-cx * FG_SHIFT).toFixed(2)}px, ${(-cy * FG_SHIFT).toFixed(2)}px, 0)`;

  // Soft moving specular highlight sweeping across the card glass.
  const gx = 50 + cx * 32;
  const gy = 45 + cy * 30;
  glare.style.background = `radial-gradient(65% 55% at ${gx.toFixed(1)}% ${gy.toFixed(1)}%, rgba(255, 246, 232, 0.2), rgba(255, 246, 232, 0) 70%)`;

  const sx = cx >= 0 ? '+' : '';
  const sy = cy >= 0 ? '+' : '';
  camEl.textContent = `X ${sx}${cx.toFixed(2)} · Y ${sy}${cy.toFixed(2)}`;
}

function loop(nowMs) {
  render(nowMs);
  requestAnimationFrame(loop);
}

render(performance.now());
requestAnimationFrame(loop);
