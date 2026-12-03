/**
 * Studio photograph cycling smoothly through a metallic Sabattier solarized
 * tone curve and back to natural grade via a 256-entry lookup table.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE_SECONDS = 5.2; // full natural -> solarized -> natural period
const MAX_SOLARIZE = 0.88; // peak Sabattier curve blend
const METALLIC_COOL = 0.18; // subtle platinum-silver channel shift
// ---------------------------------------------------------------------------------------------

const plateCanvas = document.querySelector('[data-plate]');
const plateCtx = plateCanvas.getContext('2d', { willReadFrequently: true });
const curveCanvas = document.querySelector('[data-curve]');
const curveCtx = curveCanvas.getContext('2d');
const amountEl = document.querySelector('[data-amount]');

const W = plateCanvas.width;
const H = plateCanvas.height;

let sourcePixels = null;
const outImage = plateCtx.createImageData(W, H);
const lutR = new Uint8ClampedArray(256);
const lutG = new Uint8ClampedArray(256);
const lutB = new Uint8ClampedArray(256);

const img = new Image();
img.src = '/assets/depth-color.jpg';

function buildLut(amount) {
  for (let i = 0; i < 256; i++) {
    const n = i / 255;
    // Sabattier fold: highlights invert past the midpoint for a metallic edge.
    const folded = 1 - Math.abs(2 * n - 1);
    const s = n * (1 - amount) + folded * amount;
    const silver = 0.5 + (s - 0.5) * (1 + amount * 0.25);

    lutR[i] = Math.round(Math.max(0, Math.min(1, silver * (1 - METALLIC_COOL * amount * 0.4))) * 255);
    lutG[i] = Math.round(Math.max(0, Math.min(1, silver)) * 255);
    lutB[i] = Math.round(Math.max(0, Math.min(1, silver * (1 + METALLIC_COOL * amount * 0.6))) * 255);
  }
}

function drawCurve(amount) {
  const cw = curveCanvas.width;
  const ch = curveCanvas.height;
  curveCtx.clearRect(0, 0, cw, ch);

  // Subtle grid
  curveCtx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  curveCtx.lineWidth = 1;
  for (let g = 1; g < 4; g++) {
    const x = (cw / 4) * g;
    const y = (ch / 4) * g;
    curveCtx.beginPath();
    curveCtx.moveTo(x, 0);
    curveCtx.lineTo(x, ch);
    curveCtx.moveTo(0, y);
    curveCtx.lineTo(cw, y);
    curveCtx.stroke();
  }

  // Linear reference diagonal
  curveCtx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  curveCtx.setLineDash([3, 3]);
  curveCtx.beginPath();
  curveCtx.moveTo(0, ch);
  curveCtx.lineTo(cw, 0);
  curveCtx.stroke();
  curveCtx.setLineDash([]);

  // Active solarize curve
  curveCtx.strokeStyle = '#d7e2f2';
  curveCtx.lineWidth = 2;
  curveCtx.beginPath();
  for (let x = 0; x < cw; x++) {
    const idx = Math.round((x / (cw - 1)) * 255);
    const y = ch - (lutG[idx] / 255) * (ch - 8) - 4;
    if (x === 0) curveCtx.moveTo(x, y);
    else curveCtx.lineTo(x, y);
  }
  curveCtx.stroke();

  amountEl.textContent = `${String(Math.round(amount * 100)).padStart(2, '0')}%`;
}

function render(now) {
  if (!sourcePixels) return;
  const t = now / 1000;
  const phase = (Math.sin((t / CYCLE_SECONDS) * Math.PI * 2 - Math.PI / 2) + 1) * 0.5;
  const amount = phase * MAX_SOLARIZE;

  buildLut(amount);

  const dst = outImage.data;
  const src = sourcePixels;
  for (let i = 0; i < src.length; i += 4) {
    dst[i] = lutR[src[i]];
    dst[i + 1] = lutG[src[i + 1]];
    dst[i + 2] = lutB[src[i + 2]];
    dst[i + 3] = 255;
  }
  plateCtx.putImageData(outImage, 0, 0);
  drawCurve(amount);
}

img.onload = () => {
  plateCtx.drawImage(img, 0, 0, W, H);
  sourcePixels = new Uint8ClampedArray(plateCtx.getImageData(0, 0, W, H).data);
  render(0);
};
if (img.complete && img.naturalWidth) {
  plateCtx.drawImage(img, 0, 0, W, H);
  sourcePixels = new Uint8ClampedArray(plateCtx.getImageData(0, 0, W, H).data);
  render(0);
}

function loop(now) {
  render(now);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
