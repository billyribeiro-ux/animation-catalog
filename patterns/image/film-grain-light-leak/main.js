/**
 * Film grain and drifting light leak: an analog photograph subtly breathes in scale and
 * warmth while a 2D canvas renders procedural monochrome film grain and warm, drifting
 * edge light leaks blended optically over the frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BREATH_PERIOD = 5.4; // seconds for one gentle zoom-breath cycle
const BREATH_SCALE = 0.032; // amplitude of subtle breathing scale
const LEAK_PERIOD = 3.8; // seconds for the warm edge light leak to sweep the frame
const GRAIN_STRENGTH = 28; // monochrome grain amplitude (0-60)
const GRAIN_ALPHA = 0.24; // opacity of the fine film grain pass
const LEAK_INTENSITY = 0.88; // peak brightness of the drifting warm edge light leak
const WARMUP = 0.35; // initial phase offset in seconds
// ---------------------------------------------------------------------------------------------

const viewport = document.querySelector('[data-viewport]');
const photo = document.querySelector('[data-photo]');
const canvas = document.querySelector('[data-canvas]');
const driftEl = document.querySelector('[data-drift]');
const phaseEl = document.querySelector('[data-phase]');
const ctx = canvas.getContext('2d');

// Modest offscreen buffer for procedural fine grain so frame time stays fast in software rendering.
const GRAIN_W = 280;
const GRAIN_H = 180;
const grainCanvas = document.createElement('canvas');
grainCanvas.width = GRAIN_W;
grainCanvas.height = GRAIN_H;
const grainCtx = grainCanvas.getContext('2d');
const grainImage = grainCtx.createImageData(GRAIN_W, GRAIN_H);
const grainData = grainImage.data;

let width = 1;
let height = 1;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let seed = 1337;

function resize() {
  width = Math.max(1, viewport.clientWidth);
  height = Math.max(1, viewport.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function updateGrain(frameTick) {
  // Fast deterministic xorshift per pixel; no allocations in the loop.
  let s = (seed ^ (frameTick * 2654435761)) >>> 0;
  for (let i = 0; i < grainData.length; i += 4) {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    const v = 128 + (((s & 255) - 128) * GRAIN_STRENGTH) / 128;
    grainData[i] = v;
    grainData[i + 1] = v * 0.98;
    grainData[i + 2] = v * 0.94;
    grainData[i + 3] = 255;
  }
  grainCtx.putImageData(grainImage, 0, 0);
}

const startTime = performance.now();

function render(nowMs) {
  const t = (nowMs - startTime) / 1000 + WARMUP;

  // 1. Subtle breathing motion and exposure warmth on the photograph.
  const breathPhase = (t / BREATH_PERIOD) * Math.PI * 2;
  const scale = 1 + (0.5 - 0.5 * Math.cos(breathPhase)) * BREATH_SCALE;
  const shiftX = Math.sin(breathPhase * 0.5) * 6;
  const shiftY = Math.cos(breathPhase * 0.5) * 4;
  const ev = Math.sin((t / LEAK_PERIOD) * Math.PI * 2) * 0.14;

  photo.style.transform = `translate3d(${shiftX.toFixed(2)}px, ${shiftY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
  photo.style.filter = `contrast(1.06) saturate(${(0.92 + ev * 0.6).toFixed(3)}) brightness(${(0.98 + ev * 0.45).toFixed(3)}) sepia(0.14)`;

  // 2. Clear overlay and paint warm, drifting edge light leaks.
  ctx.clearRect(0, 0, width, height);

  const leakAngle = (t / LEAK_PERIOD) * Math.PI * 2;
  // Primary flare glides cleanly along the top-right to bottom-left perimeter.
  const px = width * (0.5 + 0.52 * Math.cos(leakAngle));
  const py = height * (0.48 + 0.48 * Math.sin(leakAngle * 0.85));
  const pr = Math.max(width, height) * (0.52 + 0.14 * Math.sin(leakAngle * 1.5));

  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  const primary = ctx.createRadialGradient(px, py, 0, px, py, pr);
  primary.addColorStop(0, `rgba(255, 198, 128, ${(0.72 * LEAK_INTENSITY).toFixed(3)})`);
  primary.addColorStop(0.28, `rgba(255, 108, 42, ${(0.52 * LEAK_INTENSITY).toFixed(3)})`);
  primary.addColorStop(0.62, `rgba(208, 44, 34, ${(0.22 * LEAK_INTENSITY).toFixed(3)})`);
  primary.addColorStop(1, 'rgba(208, 44, 34, 0)');
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, width, height);

  // Secondary vertical edge burn sweeping across opposite edge.
  const sx = width * (0.5 - 0.56 * Math.sin(leakAngle * 0.7 + 0.9));
  const sy = height * (0.5 + 0.35 * Math.cos(leakAngle));
  const sr = Math.max(width, height) * 0.44;
  const secondary = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr);
  secondary.addColorStop(0, `rgba(255, 224, 166, ${(0.45 * LEAK_INTENSITY).toFixed(3)})`);
  secondary.addColorStop(0.4, `rgba(245, 92, 52, ${(0.28 * LEAK_INTENSITY).toFixed(3)})`);
  secondary.addColorStop(1, 'rgba(180, 32, 24, 0)');
  ctx.fillStyle = secondary;
  ctx.fillRect(0, 0, width, height);

  // Soft amber vertical sprocket edge glow pulsing along the left/right gate.
  const edgePulse = 0.5 + 0.5 * Math.sin(leakAngle * 1.2);
  const edgeGrad = ctx.createLinearGradient(0, 0, width * 0.34, 0);
  edgeGrad.addColorStop(0, `rgba(255, 132, 58, ${(0.34 * edgePulse * LEAK_INTENSITY).toFixed(3)})`);
  edgeGrad.addColorStop(1, 'rgba(255, 132, 58, 0)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, width * 0.34, height);

  // 3. Procedural fine film grain pass.
  const tick = Math.floor(t * 24);
  updateGrain(tick);
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = GRAIN_ALPHA;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(grainCanvas, 0, 0, width, height);
  ctx.restore();

  // Telemetry readouts.
  const sign = ev >= 0 ? '+' : '';
  driftEl.textContent = `${sign}${ev.toFixed(2)} EV`;
  const deg = Math.round(((leakAngle * 180) / Math.PI) % 360);
  phaseEl.textContent = `${String((deg + 360) % 360).padStart(3, '0')}°`;

  requestAnimationFrame(render);
}

new ResizeObserver(resize).observe(viewport);
resize();
render(performance.now());
