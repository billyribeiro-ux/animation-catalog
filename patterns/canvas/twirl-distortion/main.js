/**
 * Scroll-scrubbed polar twirl distortion on a 2D canvas image.
 *
 * Scroll progress maps directly onto the central twist angle of a polar coordinate transform
 * with smooth radial falloff, keeping the frame edges anchored while winding the core of the
 * artwork into a tight spiral. Redraws only when scroll progress or the image updates.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-06.jpg'; // high-contrast geometric artwork
const BUF_W = 420; // pixel-processing buffer width
const BUF_H = 262; // pixel-processing buffer height
const RADIUS_RATIO = 0.56; // twirl radius relative to the plate's larger dimension
const MAX_ANGLE = 8.4; // peak core twist in radians at 100% scroll (~480 deg)
const FALLOFF_EXP = 1.75; // radial falloff exponent; higher concentrates twist in the center
const CHROMA_SHIFT = 0.14; // radial angular offset between R and B channels at full twirl
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d', { alpha: false });
const angleEl = document.querySelector('[data-angle]');
const stageEl = document.querySelector('[data-stage]');
const captionEl = document.querySelector('[data-caption]');
const fillEl = document.querySelector('[data-fill]');

canvas.width = BUF_W;
canvas.height = BUF_H;

const offCanvas = document.createElement('canvas');
offCanvas.width = BUF_W;
offCanvas.height = BUF_H;
const offCtx = offCanvas.getContext('2d', { willReadFrequently: true });

const dstData = ctx.createImageData(BUF_W, BUF_H);
const dstBytes = dstData.data;
const dst32 = new Uint32Array(dstBytes.buffer);

let srcBytes = new Uint8ClampedArray(BUF_W * BUF_H * 4);
let src32 = new Uint32Array(srcBytes.buffer);

function seedFallbackBlocks() {
  offCtx.fillStyle = '#141311';
  offCtx.fillRect(0, 0, BUF_W, BUF_H);
  const bands = ['#d94926', '#f2e8d5', '#214e6d', '#e6a532', '#1e1d1a'];
  for (let i = 0; i < 16; i++) {
    offCtx.fillStyle = bands[i % bands.length];
    offCtx.fillRect(0, i * 17, BUF_W, 13);
  }
  const snap = offCtx.getImageData(0, 0, BUF_W, BUF_H);
  srcBytes = snap.data;
  src32 = new Uint32Array(srcBytes.buffer);
}

function loadArtwork(img) {
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const bufRatio = BUF_W / BUF_H;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgRatio > bufRatio) {
    sw = sh * bufRatio;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = sw / bufRatio;
    sy = (img.naturalHeight - sh) * 0.5;
  }
  offCtx.drawImage(img, sx, sy, sw, sh, 0, 0, BUF_W, BUF_H);
  const snap = offCtx.getImageData(0, 0, BUF_W, BUF_H);
  srcBytes = snap.data;
  src32 = new Uint32Array(srcBytes.buffer);
  renderTwirl(readProgress());
}

function readProgress() {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  return Math.max(0, Math.min(1, window.scrollY / maxScroll));
}

function renderTwirl(progress) {
  const angle = progress * MAX_ANGLE;
  const cx = BUF_W * 0.5;
  const cy = BUF_H * 0.5;
  const radius = Math.max(BUF_W, BUF_H) * RADIUS_RATIO;
  const radiusSq = radius * radius;
  const invR = 1 / radius;

  dst32.set(src32);

  if (Math.abs(angle) > 0.002) {
    const x0 = Math.max(0, Math.floor(cx - radius));
    const x1 = Math.min(BUF_W - 1, Math.ceil(cx + radius));
    const y0 = Math.max(0, Math.floor(cy - radius));
    const y1 = Math.min(BUF_H - 1, Math.ceil(cy + radius));
    const chromaAmp = CHROMA_SHIFT * progress;

    for (let y = y0; y <= y1; y++) {
      const dy = y - cy;
      const dySq = dy * dy;
      const rowOff = y * BUF_W;
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx;
        const dSq = dx * dx + dySq;
        if (dSq >= radiusSq) continue;

        const u = 1 - Math.sqrt(dSq) * invR;
        const falloff = Math.pow(u, FALLOFF_EXP);
        const theta = angle * falloff;
        const chroma = chromaAmp * falloff;

        const cosG = Math.cos(theta);
        const sinG = Math.sin(theta);
        const cosR = Math.cos(theta - chroma);
        const sinR = Math.sin(theta - chroma);
        const cosB = Math.cos(theta + chroma);
        const sinB = Math.sin(theta + chroma);

        const rx = Math.max(0, Math.min(BUF_W - 1, (cx + dx * cosR - dy * sinR) | 0));
        const ry = Math.max(0, Math.min(BUF_H - 1, (cy + dx * sinR + dy * cosR) | 0));
        const gx = Math.max(0, Math.min(BUF_W - 1, (cx + dx * cosG - dy * sinG) | 0));
        const gy = Math.max(0, Math.min(BUF_H - 1, (cy + dx * sinG + dy * cosG) | 0));
        const bx = Math.max(0, Math.min(BUF_W - 1, (cx + dx * cosB - dy * sinB) | 0));
        const by = Math.max(0, Math.min(BUF_H - 1, (cy + dx * sinB + dy * cosB) | 0));

        const o = (rowOff + x) * 4;
        dstBytes[o] = srcBytes[(ry * BUF_W + rx) * 4];
        dstBytes[o + 1] = srcBytes[(gy * BUF_W + gx) * 4 + 1];
        dstBytes[o + 2] = srcBytes[(by * BUF_W + bx) * 4 + 2];
        dstBytes[o + 3] = 255;
      }
    }
  }

  ctx.putImageData(dstData, 0, 0);

  const deg = Math.round((angle * 180) / Math.PI);
  const pct = Math.round(progress * 100);
  angleEl.textContent = `+${String(deg).padStart(3, '0')}°`;
  stageEl.textContent = `${String(pct).padStart(3, '0')}%`;
  fillEl.style.transform = `scaleX(${progress.toFixed(4)})`;
  const stateLabel = pct < 5 ? 'FLAT' : pct < 75 ? 'WINDING' : 'VORTEX';
  captionEl.textContent = `${stateLabel} · ${angle.toFixed(2)} RAD`;
}

seedFallbackBlocks();
renderTwirl(readProgress());

const img = new Image();
img.src = IMAGE_SRC;
img.onload = () => loadArtwork(img);

let scheduled = false;
function onScroll() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    renderTwirl(readProgress());
  });
}

window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', () => renderTwirl(readProgress()));
