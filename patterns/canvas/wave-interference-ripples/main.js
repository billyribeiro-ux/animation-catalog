/**
 * Wave interference ripples: two oscillating point sources generate a real-time 2D
 * constructive/destructive interference field rendered into a compact ImageData buffer
 * and overlaid with crisp vector emitter reticles.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FIELD_W = 320; // offscreen interference buffer width (scaled up smoothly)
const FIELD_H = 180; // offscreen interference buffer height
const WAVELENGTH = 14.5; // wave period in buffer pixels
const WAVE_SPEED = 4.6; // angular phase velocity (rad/s)
const BASE_SEP = 0.135; // baseline emitter spacing as a fraction of viewport width
const DRIFT_SPEED = 0.85; // slow orbital drift rate of the dual emitters
const DAMPING = 0.0032; // radial attenuation per buffer pixel
const PHASE_OFFSET = 0.4; // phase offset drift amplitude between emitters
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const lambdaEl = document.querySelector('[data-lambda]');
const sepEl = document.querySelector('[data-sep]');
const phaseEl = document.querySelector('[data-phase]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;

const fieldCanvas = document.createElement('canvas');
fieldCanvas.width = FIELD_W;
fieldCanvas.height = FIELD_H;
const fieldCtx = fieldCanvas.getContext('2d');
const imgData = fieldCtx.createImageData(FIELD_W, FIELD_H);
const pixels = imgData.data;

// Precomputed 256-entry colour lookup table mapping interference intensity [-1..1] -> RGB.
const LUT = new Uint8Array(256 * 3);
for (let i = 0; i < 256; i++) {
  const t = i / 255; // 0 = deep trough, 0.5 = nodal line, 1 = bright constructive crest
  const crest = Math.max(0, (t - 0.5) * 2);
  const trough = Math.max(0, (0.5 - t) * 2);
  const peak = crest * crest * crest;

  const r = Math.round(5 + crest * 54 + peak * 170 + trough * 8);
  const g = Math.round(10 + crest * 165 + peak * 76 + trough * 16);
  const b = Math.round(24 + crest * 208 + peak * 23 + trough * 58);

  LUT[i * 3] = Math.min(255, r);
  LUT[i * 3 + 1] = Math.min(255, g);
  LUT[i * 3 + 2] = Math.min(255, b);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(now) {
  const k = (Math.PI * 2) / WAVELENGTH;
  const omega = now * WAVE_SPEED;
  const phaseDelta = Math.sin(now * 0.9) * PHASE_OFFSET;

  // Dual sources positioned right-of-center so the focal pattern balances the left copy.
  const midX = FIELD_W * 0.64;
  const midY = FIELD_H * 0.5;
  const sep = FIELD_W * (BASE_SEP + 0.045 * Math.sin(now * DRIFT_SPEED));
  const tilt = 0.42 + 0.35 * Math.sin(now * 0.55);
  const dx = Math.cos(tilt) * sep;
  const dy = Math.sin(tilt) * sep;

  const s1x = midX - dx;
  const s1y = midY - dy;
  const s2x = midX + dx;
  const s2y = midY + dy;

  let p = 0;
  for (let y = 0; y < FIELD_H; y++) {
    const dy1 = y - s1y;
    const dy2 = y - s2y;
    const dy1Sq = dy1 * dy1;
    const dy2Sq = dy2 * dy2;

    for (let x = 0; x < FIELD_W; x++) {
      const dx1 = x - s1x;
      const dx2 = x - s2x;
      const d1 = Math.sqrt(dx1 * dx1 + dy1Sq);
      const d2 = Math.sqrt(dx2 * dx2 + dy2Sq);

      const a1 = 1 / (1 + d1 * DAMPING);
      const a2 = 1 / (1 + d2 * DAMPING);
      const w1 = Math.sin(d1 * k - omega) * a1;
      const w2 = Math.sin(d2 * k - omega - phaseDelta) * a2;

      // Combine wave amplitudes into [0..255] LUT index.
      const sum = (w1 + w2) * 0.52;
      const idx = Math.max(0, Math.min(255, Math.round((sum * 0.5 + 0.5) * 255))) * 3;
      pixels[p] = LUT[idx];
      pixels[p + 1] = LUT[idx + 1];
      pixels[p + 2] = LUT[idx + 2];
      pixels[p + 3] = 255;
      p += 4;
    }
  }

  fieldCtx.putImageData(imgData, 0, 0);

  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(fieldCanvas, 0, 0, width, height);

  // Crisp full-resolution emitter reticles and axis line on top.
  const sx1 = (s1x / FIELD_W) * width;
  const sy1 = (s1y / FIELD_H) * height;
  const sx2 = (s2x / FIELD_W) * width;
  const sy2 = (s2y / FIELD_H) * height;

  ctx.save();
  ctx.strokeStyle = 'rgba(180, 240, 255, 0.24)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(sx1, sy1);
  ctx.lineTo(sx2, sy2);
  ctx.stroke();
  ctx.setLineDash([]);

  const pulse = 14 + 6 * Math.sin(omega);
  const sources = [
    [sx1, sy1, 'S1'],
    [sx2, sy2, 'S2'],
  ];
  ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < sources.length; i++) {
    const [ex, ey, label] = sources[i];
    ctx.strokeStyle = 'rgba(215, 250, 255, 0.58)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(ex, ey, pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#eafaff';
    ctx.beginPath();
    ctx.arc(ex, ey, 3.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(215, 250, 255, 0.78)';
    ctx.fillText(label, ex + 12, ey - 10);
  }
  ctx.restore();

  const sepPx = Math.hypot(s2x - s1x, s2y - s1y);
  lambdaEl.textContent = `${((WAVELENGTH / FIELD_W) * width).toFixed(1)} px`;
  sepEl.textContent = `${(sepPx / WAVELENGTH).toFixed(2)} λ`;
  phaseEl.textContent = `${phaseDelta.toFixed(2)} rad`;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

const start = performance.now();
function frame(now) {
  render((now - start) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
