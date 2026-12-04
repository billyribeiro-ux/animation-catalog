/**
 * Fluted-glass refraction bars.
 *
 * The canvas is cut into vertical flutes. Each flute draws a slice of the photograph whose
 * source width exceeds the flute (the horizontal squeeze of a reeded lens) and whose offset
 * rides a slow two-part sine that varies across the sheet, so the refraction slides softly
 * across the frame forever. A per-flute lens shading pass adds the bright ridge, the body
 * shade and the specular edge of cast glass.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE = '/assets/abstract-02.jpg';
const FLUTE = 34; // px width of one glass flute
const SQUEEZE = 1.5; // how much wider the sampled slice is than the flute
const SWAY_A = 26; // px amplitude of the main drift
const SWAY_SPEED = 0.5; // rad/s of the main drift
const SWAY_B = 9; // px amplitude of the slower secondary drift
const SPREAD = 0.024; // phase step of the main drift per px across the sheet
const MAX_WIDTH = 1100;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const driftText = document.querySelector('[data-drift]');
const countText = document.querySelector('[data-count]');

const photo = new Image();
photo.src = IMAGE;

let width = 2;
let height = 2;
let base = null; // offscreen cover-cropped sheet the flutes sample from

function layout() {
  const rect = stage.getBoundingClientRect();
  if (rect.width < 40 || rect.height < 40) return;
  const scale = Math.min(1, MAX_WIDTH / rect.width);
  width = Math.max(2, Math.round(rect.width * scale));
  height = Math.max(2, Math.round(rect.height * scale));
  canvas.width = width;
  canvas.height = height;
  if (!photo.complete || !photo.naturalWidth) return;
  base = document.createElement('canvas');
  base.width = width;
  base.height = height;
  const bctx = base.getContext('2d');
  const cover = Math.max(width / photo.naturalWidth, height / photo.naturalHeight);
  const dw = photo.naturalWidth * cover;
  const dh = photo.naturalHeight * cover;
  bctx.drawImage(photo, (width - dw) / 2, (height - dh) / 2, dw, dh);
  if (countText) countText.textContent = String(Math.ceil(width / FLUTE));
}

function frame(now) {
  const t = now / 1000;
  if (base) {
    const sw = FLUTE * SQUEEZE;
    const sxMax = width - sw;
    for (let x = 0; x < width; x += FLUTE) {
      const w = Math.min(FLUTE, width - x);
      const sway = SWAY_A * Math.sin(t * SWAY_SPEED + x * SPREAD) + SWAY_B * Math.sin(t * 0.23 + x * 0.011 + 2.1);
      const sx = Math.min(Math.max(x + sway, 0), sxMax);
      ctx.drawImage(base, sx, 0, sw, height, x, 0, w, height);
      // lens shading: bright ridge, body shade, specular edge
      const shade = ctx.createLinearGradient(x, 0, x + w, 0);
      shade.addColorStop(0, 'rgba(255, 255, 255, 0.32)');
      shade.addColorStop(0.14, 'rgba(255, 255, 255, 0.08)');
      shade.addColorStop(0.45, 'rgba(18, 38, 56, 0.08)');
      shade.addColorStop(0.82, 'rgba(255, 255, 255, 0.1)');
      shade.addColorStop(1, 'rgba(255, 255, 255, 0.36)');
      ctx.fillStyle = shade;
      ctx.fillRect(x, 0, w, height);
    }
  }
  if (driftText) {
    const mid = SWAY_A * Math.sin(t * SWAY_SPEED);
    driftText.textContent = `${mid >= 0 ? '+' : '-'}${mid.toFixed(1)} px`;
  }
  requestAnimationFrame(frame);
}

photo.addEventListener('load', layout);
new ResizeObserver(layout).observe(stage);
layout();
requestAnimationFrame(frame);
