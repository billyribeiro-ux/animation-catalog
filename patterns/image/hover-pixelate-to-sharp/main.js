/**
 * Pixelate-to-sharp: the photograph is re-sampled through a coarse pixel grid on a canvas
 * (drawn small into an offscreen buffer, then scaled up with smoothing disabled, so every
 * cell is a hard square). Hovering tweens the cell size from REST down to 1, and the
 * thumbnail resolves into the full-resolution print; leaving melts it back to mosaic.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const REST = 24; // resting cell size in px
const RESOLVE = 2.2; // seconds to resolve to full resolution
const MELT = 1.4; // seconds to fall back to mosaic on leave
const DPR = Math.min(window.devicePixelRatio || 1, 1.25);
// ---------------------------------------------------------------------------------------------

const plate = document.querySelector('[data-plate]');
const canvas = document.querySelector('[data-canvas]');
const read = document.querySelector('[data-read]');
const ctx = canvas.getContext('2d');
const low = document.createElement('canvas');
const lowCtx = low.getContext('2d');
const img = new Image();
img.src = '/assets/abstract-05.jpg';

const state = { px: REST };
let width = 1;
let height = 1;

function size() {
  width = Math.max(2, plate.clientWidth);
  height = Math.max(2, plate.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  draw();
}

function draw() {
  if (!img.complete || !img.naturalWidth) return;
  // Cover-fit: crop the source to the plate's aspect before sampling.
  const imageAspect = img.naturalWidth / img.naturalHeight;
  const plateAspect = width / height;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imageAspect > plateAspect) {
    sw = sh * plateAspect;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = sw / plateAspect;
    sy = (img.naturalHeight - sh) / 2;
  }
  const px = state.px;
  if (px <= 1.02) {
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);
  } else {
    const cw = Math.max(2, Math.round(width / px));
    const ch = Math.max(2, Math.round(height / px));
    if (low.width !== cw) low.width = cw;
    if (low.height !== ch) low.height = ch;
    lowCtx.imageSmoothingEnabled = true;
    lowCtx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(low, 0, 0, cw, ch, 0, 0, width, height);
  }
  read.textContent = `${Math.round(px)} px cells`;
}

let tween = null;
plate.addEventListener('pointerenter', () => {
  tween?.kill();
  tween = gsap.to(state, { px: 1, duration: RESOLVE, ease: 'power1.inOut', onUpdate: draw });
});
plate.addEventListener('pointerleave', () => {
  tween?.kill();
  tween = gsap.to(state, { px: REST, duration: MELT, ease: 'power2.out', onUpdate: draw });
});

img.addEventListener('load', size);
new ResizeObserver(size).observe(plate);
size();
