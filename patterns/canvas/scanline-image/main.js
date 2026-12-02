/**
 * Scanline image: a phosphor beam sweeps vertically across an image on a 2D canvas,
 * darkening alternating raster rows and applying RGB channel separation plus horizontal
 * jitter inside the active sweep band.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-05.jpg';
const CANVAS_W = 480; // internal processing width (scaled up by CSS)
const CANVAS_H = 270; // internal processing height
const SWEEP_PERIOD = 2.4; // seconds per vertical sweep
const BAND_HEIGHT = 0.22; // height of the active beam as a fraction of canvas height
const RGB_SHIFT = 7; // max horizontal pixel split for R and B channels inside the beam
const SCANLINE_DARKEN = 0.76; // brightness multiplier on odd raster rows
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d', { willReadFrequently: true });
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const outImage = ctx.createImageData(CANVAS_W, CANVAS_H);
const outData = outImage.data;
let srcData = null;

function prepareSource(img) {
  const off = document.createElement('canvas');
  off.width = CANVAS_W;
  off.height = CANVAS_H;
  const octx = off.getContext('2d');
  // Cover-fit image into internal canvas
  const scale = Math.max(CANVAS_W / img.naturalWidth, CANVAS_H / img.naturalHeight);
  const drawW = img.naturalWidth * scale;
  const drawH = img.naturalHeight * scale;
  octx.drawImage(img, (CANVAS_W - drawW) * 0.5, (CANVAS_H - drawH) * 0.5, drawW, drawH);
  srcData = octx.getImageData(0, 0, CANVAS_W, CANVAS_H).data;
  render(0);
}

function render(now) {
  if (!srcData) return;
  const progress = ((now / SWEEP_PERIOD) % 1 + 1) % 1;
  const beamCenter = (progress * 1.3 - 0.15) * CANVAS_H;
  const halfBand = BAND_HEIGHT * CANVAS_H * 0.5;
  const w = CANVAS_W;
  const h = CANVAS_H;

  for (let y = 0; y < h; y++) {
    const dist = Math.abs(y - beamCenter);
    const inBand = dist < halfBand;
    const bandStrength = inBand ? Math.cos((dist / halfBand) * Math.PI * 0.5) : 0;
    const beamCore = Math.exp(-(((y - beamCenter) / (halfBand * 0.16)) ** 2));

    const rowJitter = inBand ? Math.round(Math.sin(y * 0.7 + now * 28) * bandStrength * 5) : 0;
    const rgbOff = Math.round(RGB_SHIFT * bandStrength);
    const raster = (y & 1) === 0 ? 1 : SCANLINE_DARKEN;
    const rowBase = y * w;

    for (let x = 0; x < w; x++) {
      const sx = x + rowJitter;
      const rx = sx - rgbOff < 0 ? 0 : sx - rgbOff >= w ? w - 1 : sx - rgbOff;
      const gx = sx < 0 ? 0 : sx >= w ? w - 1 : sx;
      const bx = sx + rgbOff < 0 ? 0 : sx + rgbOff >= w ? w - 1 : sx + rgbOff;

      const ri = (rowBase + rx) << 2;
      const gi = (rowBase + gx) << 2;
      const bi = (rowBase + bx) << 2;
      const oi = (rowBase + x) << 2;

      const boost = 1 + bandStrength * 0.28 + beamCore * 0.55;
      const cyanGlow = beamCore * 70;

      const r = srcData[ri] * raster * boost + cyanGlow * 0.35;
      const g = srcData[gi + 1] * raster * boost + cyanGlow * 0.95;
      const b = srcData[bi + 2] * raster * boost + cyanGlow;

      outData[oi] = r > 255 ? 255 : r;
      outData[oi + 1] = g > 255 ? 255 : g;
      outData[oi + 2] = b > 255 ? 255 : b;
      outData[oi + 3] = 255;
    }
  }

  ctx.putImageData(outImage, 0, 0);
}

const img = new Image();
img.src = IMAGE_SRC;
img.addEventListener('load', () => prepareSource(img));
if (img.complete && img.naturalWidth > 0) prepareSource(img);

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
