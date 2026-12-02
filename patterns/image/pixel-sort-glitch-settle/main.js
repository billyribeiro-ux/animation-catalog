/**
 * Pixel sort glitch settle: precomputes vertical luminance-sorted spans for every column of a
 * photograph, then smoothly pulls each displaced pixel back to its true scanline row on a clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/depth-color.jpg'; // source photograph for vertical pixel sorting
const BUF_W = 440; // processing width (scaled up smoothly by CSS)
const BUF_H = 260; // processing height
const LUM_MIN = 38; // lower luminance bound for sortable vertical runs (0–255)
const LUM_MAX = 238; // upper luminance bound for sortable vertical runs (0–255)
const SETTLE_SEC = 4.6; // seconds for streaks to pull back into the crisp photograph
const HOLD_CRISP = 1.6; // seconds to hold the settled photograph
const GLITCH_IN = 1.1; // seconds to re-stretch before looping
const HOLD_SORTED = 0.5; // seconds to hold fully sorted at start of cycle
// ---------------------------------------------------------------------------------------------

const CYCLE = HOLD_SORTED + SETTLE_SEC + HOLD_CRISP + GLITCH_IN;
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d', { alpha: false });
const stateEl = document.querySelector('[data-state]');
const pctEl = document.querySelector('[data-pct]');
const fillEl = document.querySelector('[data-fill]');
const replayBtn = document.querySelector('[data-replay]');

canvas.width = BUF_W;
canvas.height = BUF_H;

let orig32 = null;
let sortedSrcY = null;
let colDelay = null;
let outImg = null;
let out32 = null;
let startEpoch = performance.now() / 1000;

function easeOutCubic(t) {
  const inv = 1 - t;
  return 1 - inv * inv * inv;
}

function easeInOutQuad(t) {
  return t < 0.5 ? 2 * t * t : 1 - ((2 - 2 * t) ** 2) / 2;
}

function buildSortTable(img) {
  const off = document.createElement('canvas');
  off.width = BUF_W;
  off.height = BUF_H;
  const octx = off.getContext('2d');

  // Cover-fit source image into processing buffer.
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const bufRatio = BUF_W / BUF_H;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgRatio > bufRatio) {
    sw = img.naturalHeight * bufRatio;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = img.naturalWidth / bufRatio;
    sy = (img.naturalHeight - sh) * 0.5;
  }
  octx.drawImage(img, sx, sy, sw, sh, 0, 0, BUF_W, BUF_H);

  const srcData = octx.getImageData(0, 0, BUF_W, BUF_H);
  orig32 = new Uint32Array(srcData.data.buffer.slice(0));
  outImg = ctx.createImageData(BUF_W, BUF_H);
  out32 = new Uint32Array(outImg.data.buffer);
  sortedSrcY = new Int16Array(BUF_W * BUF_H);
  colDelay = new Float32Array(BUF_W);

  // Deterministic organic per-column phase so streaks peel back in crisp banded ribbons.
  for (let x = 0; x < BUF_W; x++) {
    const wave =
      0.5 +
      0.26 * Math.sin(x * 0.045) +
      0.16 * Math.sin(x * 0.13 + 1.4) +
      0.08 * Math.cos(x * 0.37);
    colDelay[x] = Math.max(0, Math.min(0.42, wave * 0.42));
  }

  const lum = new Uint8Array(BUF_H);
  const order = new Int16Array(BUF_H);
  const scratch = [];

  for (let x = 0; x < BUF_W; x++) {
    for (let y = 0; y < BUF_H; y++) {
      const p = orig32[y * BUF_W + x];
      const r = p & 255;
      const g = (p >> 8) & 255;
      const b = (p >> 16) & 255;
      lum[y] = (r * 77 + g * 150 + b * 29) >> 8;
      order[y] = y;
    }

    // Sort contiguous vertical runs whose luminance falls inside [LUM_MIN, LUM_MAX],
    // extending downward with a subtle organic span so streaks read boldly.
    let y = 0;
    while (y < BUF_H) {
      while (y < BUF_H && (lum[y] < LUM_MIN || lum[y] > LUM_MAX)) y++;
      const start = y;
      const cap = Math.min(BUF_H, start + 52 + ((x * 29) % 110));
      while (y < cap && lum[y] >= LUM_MIN - 14 && lum[y] <= LUM_MAX + 12) y++;
      const end = y;
      if (end - start > 6) {
        scratch.length = 0;
        for (let k = start; k < end; k++) scratch.push(k);
        scratch.sort((a, b) => lum[a] - lum[b]);
        for (let k = start; k < end; k++) order[k] = scratch[k - start];
      }
      y = Math.max(y, start + 1);
    }

    for (let y2 = 0; y2 < BUF_H; y2++) {
      sortedSrcY[y2 * BUF_W + x] = order[y2];
    }
  }
}

function getDisplaceProgress(elapsed) {
  const t = elapsed % CYCLE;
  if (t < HOLD_SORTED) return 1;
  if (t < HOLD_SORTED + SETTLE_SEC) {
    return 1 - easeOutCubic((t - HOLD_SORTED) / SETTLE_SEC);
  }
  if (t < HOLD_SORTED + SETTLE_SEC + HOLD_CRISP) return 0;
  return easeInOutQuad((t - HOLD_SORTED - SETTLE_SEC - HOLD_CRISP) / GLITCH_IN);
}

function render(nowSec) {
  if (!orig32) return;
  const elapsed = Math.max(0, nowSec - startEpoch);
  const globalAmt = getDisplaceProgress(elapsed);

  for (let x = 0; x < BUF_W; x++) {
    const delay = colDelay[x];
    // Per-column staggered retraction so streaks pull back in expressive vertical curtains.
    const local = Math.max(0, Math.min(1, (globalAmt * 1.42) - delay));
    const amt = local * local * (3 - 2 * local);

    if (amt <= 0.002) {
      for (let y = 0; y < BUF_H; y++) {
        const idx = y * BUF_W + x;
        out32[idx] = orig32[idx];
      }
      continue;
    }

    for (let y = 0; y < BUF_H; y++) {
      const idx = y * BUF_W + x;
      const targetY = sortedSrcY[idx];
      const srcY = Math.round(y + (targetY - y) * amt);
      out32[idx] = orig32[srcY * BUF_W + x];
    }
  }

  ctx.putImageData(outImg, 0, 0);

  const pct = Math.round(globalAmt * 100);
  pctEl.textContent = `${String(pct).padStart(3, '0')}%`;
  fillEl.style.transform = `scaleX(${1 - globalAmt})`;
  stateEl.textContent = pct > 65 ? 'SORTED STREAKS' : pct > 4 ? 'PULLING BACK' : 'LOCKED CRISP';
}

replayBtn.addEventListener('click', () => {
  startEpoch = performance.now() / 1000;
});

const img = new Image();
img.src = IMAGE_SRC;
img.onload = () => {
  buildSortTable(img);
  startEpoch = performance.now() / 1000;
  render(startEpoch);
  function loop(now) {
    render(now / 1000);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
};
