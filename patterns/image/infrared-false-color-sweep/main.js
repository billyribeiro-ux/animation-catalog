/**
 * Infrared False-Color Sweep.
 *
 * Pre-bakes two offscreen plates from the source landscape — a high-contrast monochrome print
 * and a vivid near-infrared false-color LUT rendering — then sweeps a glowing vertical scanline
 * back and forth across the stage on a pure wall-clock curve.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/depth-color.jpg';
const PERIOD = 6.0; // seconds for one full left-to-right-to-left sweep cycle
const WARMUP = 0.65; // seconds offset so the scanline enters immediately in view
const BEAM_WIDTH = 44; // px width of the luminous scanline glow
const CONTRAST = 1.18; // contrast boost applied before false-color mapping
const LUT_STOPS = [
  [0.0, [14, 10, 46]],
  [0.22, [74, 18, 118]],
  [0.45, [196, 26, 98]],
  [0.68, [246, 94, 42]],
  [0.86, [255, 198, 66]],
  [1.0, [255, 250, 224]],
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const scanEl = document.querySelector('[data-scan]');
const modeEl = document.querySelector('[data-mode]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const PROC_W = 800;
const PROC_H = 500;

const monoCanvas = document.createElement('canvas');
const irCanvas = document.createElement('canvas');
monoCanvas.width = irCanvas.width = PROC_W;
monoCanvas.height = irCanvas.height = PROC_H;

const lut = new Uint8Array(256 * 3);
for (let i = 0; i < 256; i++) {
  const t = i / 255;
  let a = LUT_STOPS[0];
  let b = LUT_STOPS[LUT_STOPS.length - 1];
  for (let s = 0; s < LUT_STOPS.length - 1; s++) {
    if (t >= LUT_STOPS[s][0] && t <= LUT_STOPS[s + 1][0]) {
      a = LUT_STOPS[s];
      b = LUT_STOPS[s + 1];
      break;
    }
  }
  const f = b[0] === a[0] ? 0 : (t - a[0]) / (b[0] - a[0]);
  lut[i * 3] = Math.round(a[1][0] + (b[1][0] - a[1][0]) * f);
  lut[i * 3 + 1] = Math.round(a[1][1] + (b[1][1] - a[1][1]) * f);
  lut[i * 3 + 2] = Math.round(a[1][2] + (b[1][2] - a[1][2]) * f);
}

let width = 1;
let height = 1;
let ready = false;
const startTime = performance.now();

function buildPlates(img) {
  const mCtx = monoCanvas.getContext('2d');
  const iCtx = irCanvas.getContext('2d');

  // Cover-fit source image onto offscreen processing buffers.
  const imgAspect = img.naturalWidth / img.naturalHeight;
  const bufAspect = PROC_W / PROC_H;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgAspect > bufAspect) {
    sw = img.naturalHeight * bufAspect;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = img.naturalWidth / bufAspect;
    sy = (img.naturalHeight - sh) * 0.5;
  }

  mCtx.drawImage(img, sx, sy, sw, sh, 0, 0, PROC_W, PROC_H);
  const srcData = mCtx.getImageData(0, 0, PROC_W, PROC_H);
  const monoData = mCtx.createImageData(PROC_W, PROC_H);
  const irData = iCtx.createImageData(PROC_W, PROC_H);
  const s = srcData.data;
  const m = monoData.data;
  const ir = irData.data;

  for (let p = 0; p < s.length; p += 4) {
    const r = s[p];
    const g = s[p + 1];
    const b = s[p + 2];
    const rawLuma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const adj = Math.max(0, Math.min(1, (rawLuma - 0.5) * CONTRAST + 0.5));
    const gray = Math.round(adj * 242 + 8);

    m[p] = gray;
    m[p + 1] = Math.round(gray * 0.99);
    m[p + 2] = Math.round(gray * 0.97);
    m[p + 3] = 255;

    // Emphasise warm/vegetation channels slightly for richer false-color separation.
    const irSignal = Math.max(0, Math.min(1, adj * 0.78 + (r / 255) * 0.28 - (b / 255) * 0.06));
    const idx = Math.min(255, Math.max(0, Math.round(irSignal * 255))) * 3;
    ir[p] = lut[idx];
    ir[p + 1] = lut[idx + 1];
    ir[p + 2] = lut[idx + 2];
    ir[p + 3] = 255;
  }

  mCtx.putImageData(monoData, 0, 0);
  iCtx.putImageData(irData, 0, 0);
  ready = true;
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(nowMs) {
  if (!ready) return;
  const elapsed = (nowMs - startTime) / 1000 + WARMUP;
  const phase = (elapsed % PERIOD) / PERIOD;
  // Smooth back-and-forth sweep between 8% and 92% of the plate width.
  const wave = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
  const pos = 0.08 + wave * 0.84;
  const scanX = pos * width;
  const forward = phase < 0.5;

  ctx.clearRect(0, 0, width, height);

  // Right side: crisp monochrome plate.
  ctx.drawImage(monoCanvas, 0, 0, PROC_W, PROC_H, 0, 0, width, height);

  // Left side: vivid infrared false-color plate clipped to scanX.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, scanX, height);
  ctx.clip();
  ctx.drawImage(irCanvas, 0, 0, PROC_W, PROC_H, 0, 0, width, height);
  ctx.restore();

  // Subtle scan-grid ticks inside the infrared region.
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 224, 180, 0.09)';
  ctx.lineWidth = 1;
  const step = Math.round(height / 8);
  for (let y = step; y < height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(scanX, y + 0.5);
    ctx.stroke();
  }
  ctx.restore();

  // Glowing vertical scanline halo.
  const halo = ctx.createLinearGradient(scanX - BEAM_WIDTH, 0, scanX + BEAM_WIDTH, 0);
  halo.addColorStop(0, 'rgba(255, 84, 48, 0)');
  halo.addColorStop(0.35, 'rgba(255, 84, 48, 0.34)');
  halo.addColorStop(0.5, 'rgba(255, 248, 226, 0.95)');
  halo.addColorStop(0.65, 'rgba(255, 134, 66, 0.28)');
  halo.addColorStop(1, 'rgba(255, 84, 48, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(scanX - BEAM_WIDTH, 0, BEAM_WIDTH * 2, height);

  // Razor-sharp incandescent core line.
  ctx.fillStyle = '#fff9eb';
  ctx.fillRect(scanX - 1.25, 0, 2.5, height);

  // Top & bottom reticle markers anchored to the scanline.
  ctx.fillStyle = '#ff6b4a';
  ctx.fillRect(scanX - 6, 0, 12, 3);
  ctx.fillRect(scanX - 6, height - 3, 12, 3);

  scanEl.textContent = `${String(Math.round(pos * 100)).padStart(3, '0')}%`;
  modeEl.textContent = forward ? 'IR PASS →' : '← MONO PASS';
}

function tick(now) {
  render(now);
  requestAnimationFrame(tick);
}

new ResizeObserver(() => {
  resize();
  render(performance.now());
}).observe(stage);
resize();

const img = new Image();
img.src = IMAGE_SRC;
img.onload = () => {
  buildPlates(img);
  render(performance.now());
  requestAnimationFrame(tick);
};
