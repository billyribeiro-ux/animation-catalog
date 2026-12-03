/**
 * 2D double-slit wave tank simulating coherent circular interference fringes.
 * A low-resolution wave field computes plane-wave incidence and dual-slit superposition
 * directly into an ImageData buffer, while a crisp vector overlay draws the slotted barrier,
 * aperture markers, and live detector intensity profile on the right edge.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FIELD_W = 320; // internal simulation grid width (scaled by CSS)
const FIELD_H = 180; // internal simulation grid height
const BARRIER_FRAC = 0.36; // horizontal position of the double-slit wall
const BASE_SEP = 0.24; // normalized vertical slit separation (fraction of tank height)
const SEP_DRIFT = 0.065; // slow breathing modulation of slit separation
const WAVELENGTH = 16.5; // pixels in simulation space
const WAVE_SPEED = 5.4; // angular speed (radians/sec)
const DAMPING = 0.0042; // radial amplitude attenuation
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const fieldCanvas = document.querySelector('[data-field]');
const overlayCanvas = document.querySelector('[data-overlay]');
const fctx = fieldCanvas.getContext('2d');
const octx = overlayCanvas.getContext('2d');
const lambdaEl = document.querySelector('[data-lambda]');
const sepEl = document.querySelector('[data-sep]');
const phaseEl = document.querySelector('[data-phase]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
fieldCanvas.width = FIELD_W;
fieldCanvas.height = FIELD_H;
const imgData = fctx.createImageData(FIELD_W, FIELD_H);
const pixels = imgData.data;

// Precompute LUT for color mapping [-1..1] -> deep navy / cyan / luminous ice
const LUT_SIZE = 512;
const lutR = new Uint8Array(LUT_SIZE);
const lutG = new Uint8Array(LUT_SIZE);
const lutB = new Uint8Array(LUT_SIZE);
for (let i = 0; i < LUT_SIZE; i++) {
  const v = (i / (LUT_SIZE - 1)) * 2 - 1; // -1..1
  const crest = Math.max(0, v);
  const trough = Math.max(0, -v);
  const bright = crest * crest;
  lutR[i] = Math.min(255, Math.round(6 + crest * 54 + bright * 170));
  lutG[i] = Math.min(255, Math.round(14 + crest * 155 + bright * 86 + trough * 8));
  lutB[i] = Math.min(255, Math.round(28 + crest * 185 + bright * 42 + trough * 22));
}

const k = (Math.PI * 2) / WAVELENGTH;
const barrierCol = Math.round(FIELD_W * BARRIER_FRAC);
let width = 1;
let height = 1;
let pointerOffset = 0;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  overlayCanvas.width = Math.round(width * DPR);
  overlayCanvas.height = Math.round(height * DPR);
  octx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

hero.addEventListener('pointermove', (e) => {
  const rect = hero.getBoundingClientRect();
  pointerOffset = ((e.clientY - rect.top) / rect.height - 0.5) * 0.12;
});

function render(t) {
  const sep = BASE_SEP + Math.sin(t * 0.7) * SEP_DRIFT + pointerOffset;
  const cy = FIELD_H * 0.5;
  const s1y = cy - sep * FIELD_H * 0.5;
  const s2y = cy + sep * FIELD_H * 0.5;
  const phase = t * WAVE_SPEED;
  const slitHalf = 5.2;

  // Fill pixel buffer: incident plane waves on the left, circular double-slit interference on the right
  let idx = 0;
  for (let y = 0; y < FIELD_H; y++) {
    const dy1 = y - s1y;
    const dy2 = y - s2y;
    const dy1Sq = dy1 * dy1;
    const dy2Sq = dy2 * dy2;
    for (let x = 0; x < FIELD_W; x++) {
      let amp = 0;
      if (x < barrierCol - 2) {
        const incident = Math.sin(k * x - phase);
        const reflect = 0.22 * Math.sin(k * (barrierCol * 2 - x) - phase);
        const fade = 0.45 + 0.55 * (x / barrierCol);
        amp = (incident + reflect) * 0.62 * fade;
      } else if (x <= barrierCol + 2) {
        const inSlit = Math.abs(dy1) < slitHalf || Math.abs(dy2) < slitHalf;
        amp = inSlit ? Math.sin(k * barrierCol - phase) * 0.95 : -0.92;
      } else {
        const dx = x - barrierCol;
        const dxSq = dx * dx;
        const r1 = Math.sqrt(dxSq + dy1Sq);
        const r2 = Math.sqrt(dxSq + dy2Sq);
        const att1 = 1 / (1 + r1 * DAMPING * 1.4);
        const att2 = 1 / (1 + r2 * DAMPING * 1.4);
        const w1 = Math.sin(k * r1 - phase) * att1;
        const w2 = Math.sin(k * r2 - phase) * att2;
        amp = (w1 + w2) * 0.58;
      }
      const lutIdx = Math.max(0, Math.min(LUT_SIZE - 1, Math.round((amp * 0.5 + 0.5) * (LUT_SIZE - 1))));
      pixels[idx++] = lutR[lutIdx];
      pixels[idx++] = lutG[lutIdx];
      pixels[idx++] = lutB[lutIdx];
      pixels[idx++] = 255;
    }
  }
  fctx.putImageData(imgData, 0, 0);

  // Crisp vector overlay: slotted wall, aperture glows, detector intensity screen
  octx.clearRect(0, 0, width, height);
  const bx = width * BARRIER_FRAC;
  const sy1 = (s1y / FIELD_H) * height;
  const sy2 = (s2y / FIELD_H) * height;
  const gapPx = (slitHalf / FIELD_H) * height;

  // Barrier wall segments
  octx.fillStyle = '#0c1522';
  octx.strokeStyle = 'rgba(130, 224, 255, 0.35)';
  octx.lineWidth = 1.5;
  const wallW = 8;
  const segs = [
    [0, sy1 - gapPx],
    [sy1 + gapPx, sy2 - gapPx],
    [sy2 + gapPx, height],
  ];
  for (const [y0, y1] of segs) {
    if (y1 <= y0) continue;
    octx.fillRect(bx - wallW * 0.5, y0, wallW, y1 - y0);
    octx.strokeRect(bx - wallW * 0.5, y0, wallW, y1 - y0);
  }

  // Amber slit edge emitters
  for (const sy of [sy1, sy2]) {
    octx.fillStyle = '#ffb86c';
    octx.beginPath();
    octx.arc(bx, sy - gapPx, 3, 0, Math.PI * 2);
    octx.arc(bx, sy + gapPx, 3, 0, Math.PI * 2);
    octx.fill();
  }

  // Right-edge interference intensity fringe graph
  const screenX = width - 48;
  const graphW = 92;
  octx.strokeStyle = 'rgba(103, 216, 239, 0.25)';
  octx.lineWidth = 1;
  octx.beginPath();
  octx.moveTo(screenX, 36);
  octx.lineTo(screenX, height - 36);
  octx.stroke();

  octx.beginPath();
  const dxScreen = FIELD_W - barrierCol;
  const samples = 140;
  for (let i = 0; i <= samples; i++) {
    const frac = i / samples;
    const fy = frac * FIELD_H;
    const r1 = Math.hypot(dxScreen, fy - s1y);
    const r2 = Math.hypot(dxScreen, fy - s2y);
    // Constructive interference envelope cos^2(k * deltaR / 2) modulated by instant phase
    const envelope = Math.cos(k * (r1 - r2) * 0.5);
    const intensity = envelope * envelope * (0.78 + 0.22 * Math.sin(k * (r1 + r2) * 0.5 - phase));
    const px = screenX - intensity * graphW;
    const py = 36 + frac * (height - 72);
    if (i === 0) octx.moveTo(px, py);
    else octx.lineTo(px, py);
  }
  octx.strokeStyle = '#7bf0ff';
  octx.lineWidth = 2;
  octx.stroke();
  octx.lineTo(screenX, height - 36);
  octx.lineTo(screenX, 36);
  octx.closePath();
  octx.fillStyle = 'rgba(103, 216, 239, 0.14)';
  octx.fill();

  lambdaEl.textContent = `${(WAVELENGTH * 2.1).toFixed(1)} mm`;
  sepEl.textContent = `${Math.round(sep * 520)} mm`;
  phaseEl.textContent = `${(phase % (Math.PI * 2)).toFixed(2)} rad`;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
