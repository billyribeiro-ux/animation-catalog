import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.55;
const QUALITY_MIN = 12;
const QUALITY_MAX = 92;
// 48 x 27 macroblocks (exact 16:9 ratio, bold iconic 8x8 blocks & ringing)
const GRID_W = 384;
const GRID_H = 216;
const BLOCKS_X = GRID_W / 8;
const BLOCKS_Y = GRID_H / 8;

const ZIGZAG = [
  0, 1, 8, 16, 9, 2, 3, 10,
  17, 24, 32, 25, 18, 11, 4, 5,
  12, 19, 26, 33, 40, 48, 41, 34,
  27, 20, 13, 6, 7, 14, 21, 28,
  35, 42, 49, 56, 57, 50, 43, 36,
  29, 22, 15, 23, 30, 37, 44, 51,
  58, 59, 52, 45, 38, 31, 39, 46,
  53, 60, 61, 54, 47, 55, 62, 63,
];

// Standard JPEG luminance quantization table (Q50)
const Q_LUMA = [
  16, 11, 10, 16, 24, 40, 51, 61,
  12, 12, 14, 19, 26, 58, 60, 55,
  14, 13, 16, 24, 40, 57, 69, 56,
  14, 17, 22, 29, 51, 87, 80, 62,
  18, 22, 37, 56, 68, 109, 103, 77,
  24, 35, 55, 64, 81, 104, 113, 92,
  49, 64, 78, 87, 103, 121, 120, 101,
  72, 92, 95, 98, 112, 100, 103, 99,
];

// Standard JPEG chroma quantization table (Q50)
const Q_CHROMA = [
  17, 18, 24, 47, 99, 99, 99, 99,
  18, 21, 26, 66, 99, 99, 99, 99,
  24, 26, 56, 99, 99, 99, 99, 99,
  47, 66, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99, 99,
];

// Precompute 1D 8-point orthonormal DCT-II matrix
const COS_MAT = new Float32Array(64);
for (let k = 0; k < 8; k++) {
  const alpha = k === 0 ? Math.sqrt(1 / 8) : Math.sqrt(2 / 8);
  for (let n = 0; n < 8; n++) {
    COS_MAT[k * 8 + n] = alpha * Math.cos(((2 * n + 1) * k * Math.PI) / 16);
  }
}

const canvas = document.getElementById('plate');
const ctx = canvas.getContext('2d', { alpha: false });
const qValEl = document.getElementById('q-val');
const qFillEl = document.getElementById('q-fill');
const bandEl = document.getElementById('band-label');
const gridEl = document.getElementById('zigzag-grid');

// Build 8x8 zigzag visual indicator cells
const cells = [];
for (let i = 0; i < 64; i++) {
  const cell = document.createElement('div');
  cell.className = 'zigzag-cell';
  gridEl.appendChild(cell);
  cells.push(cell);
}

// Offscreen buffers
const workCanvas = document.createElement('canvas');
workCanvas.width = GRID_W;
workCanvas.height = GRID_H;
const workCtx = workCanvas.getContext('2d', { alpha: false });
const outImage = workCtx.createImageData(GRID_W, GRID_H);

const tmp8 = new Float32Array(64);
const blkBuf = new Float32Array(64);

let coeffsY = null;
let coeffsCb = null;
let coeffsCr = null;
let sourceImg = null;
let lastCoeffCount = -1;
let lastQuantQ = -1;

const proxy = { p: 0 };

function forwardDCT8(src, dst) {
  // Rows
  for (let r = 0; r < 8; r++) {
    const rOff = r * 8;
    for (let u = 0; u < 8; u++) {
      let sum = 0;
      const cOff = u * 8;
      for (let x = 0; x < 8; x++) {
        sum += src[rOff + x] * COS_MAT[cOff + x];
      }
      tmp8[rOff + u] = sum;
    }
  }
  // Columns
  for (let c = 0; c < 8; c++) {
    for (let v = 0; v < 8; v++) {
      let sum = 0;
      const cOff = v * 8;
      for (let y = 0; y < 8; y++) {
        sum += tmp8[y * 8 + c] * COS_MAT[cOff + y];
      }
      dst[v * 8 + c] = sum;
    }
  }
}

function inverseDCT8(src, dst) {
  // Columns (transpose)
  for (let c = 0; c < 8; c++) {
    for (let y = 0; y < 8; y++) {
      let sum = 0;
      for (let v = 0; v < 8; v++) {
        sum += src[v * 8 + c] * COS_MAT[v * 8 + y];
      }
      tmp8[y * 8 + c] = sum;
    }
  }
  // Rows (transpose)
  for (let r = 0; r < 8; r++) {
    const rOff = r * 8;
    for (let x = 0; x < 8; x++) {
      let sum = 0;
      for (let u = 0; u < 8; u++) {
        sum += tmp8[rOff + u] * COS_MAT[u * 8 + x];
      }
      dst[rOff + x] = sum;
    }
  }
}

function precomputeDCT(img) {
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = GRID_W;
  srcCanvas.height = GRID_H;
  const sCtx = srcCanvas.getContext('2d');

  // Cover-fit image into GRID_W x GRID_H
  const imgA = img.naturalWidth / img.naturalHeight;
  const dstA = GRID_W / GRID_H;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgA > dstA) {
    sw = img.naturalHeight * dstA;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = img.naturalWidth / dstA;
    sy = (img.naturalHeight - sh) * 0.5;
  }
  sCtx.drawImage(img, sx, sy, sw, sh, 0, 0, GRID_W, GRID_H);
  const px = sCtx.getImageData(0, 0, GRID_W, GRID_H).data;

  const numBlocks = BLOCKS_X * BLOCKS_Y;
  coeffsY = new Float32Array(numBlocks * 64);
  coeffsCb = new Float32Array(numBlocks * 64);
  coeffsCr = new Float32Array(numBlocks * 64);

  const bY = new Float32Array(64);
  const bCb = new Float32Array(64);
  const bCr = new Float32Array(64);
  const dY = new Float32Array(64);
  const dCb = new Float32Array(64);
  const dCr = new Float32Array(64);

  let bi = 0;
  for (let by = 0; by < BLOCKS_Y; by++) {
    for (let bx = 0; bx < BLOCKS_X; bx++) {
      for (let y = 0; y < 8; y++) {
        const py = by * 8 + y;
        for (let x = 0; x < 8; x++) {
          const i = (py * GRID_W + bx * 8 + x) * 4;
          const r = px[i];
          const g = px[i + 1];
          const b = px[i + 2];
          const k = y * 8 + x;
          bY[k] = 0.299 * r + 0.587 * g + 0.114 * b - 128;
          bCb[k] = -0.168736 * r - 0.331264 * g + 0.5 * b;
          bCr[k] = 0.5 * r - 0.418688 * g - 0.081312 * b;
        }
      }
      forwardDCT8(bY, dY);
      forwardDCT8(bCb, dCb);
      forwardDCT8(bCr, dCr);
      coeffsY.set(dY, bi * 64);
      coeffsCb.set(dCb, bi * 64);
      coeffsCr.set(dCr, bi * 64);
      bi++;
    }
  }
}

function reconstructDCT(coeffCount, quality, ringingBoost) {
  const scale = quality < 50 ? 5000 / quality : 200 - 2 * quality;
  const qL = new Float32Array(64);
  const qC = new Float32Array(64);
  for (let i = 0; i < 64; i++) {
    qL[i] = Math.max(1, Math.floor((Q_LUMA[i] * scale + 50) / 100));
    qC[i] = Math.max(1, Math.floor((Q_CHROMA[i] * scale + 50) / 100));
  }

  // Active mask lookup in row-major order
  const mask = new Uint8Array(64);
  for (let k = 0; k < coeffCount; k++) {
    mask[ZIGZAG[k]] = 1;
  }

  const data = outImage.data;
  const rY = new Float32Array(64);
  const rCb = new Float32Array(64);
  const rCr = new Float32Array(64);
  const qBlk = new Float32Array(64);

  let bi = 0;
  for (let by = 0; by < BLOCKS_Y; by++) {
    for (let bx = 0; bx < BLOCKS_X; bx++) {
      const off = bi * 64;

      // Y
      for (let i = 0; i < 64; i++) {
        if (mask[i]) {
          let v = Math.round(coeffsY[off + i] / qL[i]) * qL[i];
          if (i > 0 && ringingBoost > 0) {
            v *= 1 + ringingBoost * 0.24;
          }
          qBlk[i] = v;
        } else {
          qBlk[i] = 0;
        }
      }
      inverseDCT8(qBlk, rY);

      // Cb
      for (let i = 0; i < 64; i++) {
        if (mask[i] && i < 36) {
          qBlk[i] = Math.round(coeffsCb[off + i] / qC[i]) * qC[i];
        } else {
          qBlk[i] = 0;
        }
      }
      inverseDCT8(qBlk, rCb);

      // Cr
      for (let i = 0; i < 64; i++) {
        if (mask[i] && i < 36) {
          qBlk[i] = Math.round(coeffsCr[off + i] / qC[i]) * qC[i];
        } else {
          qBlk[i] = 0;
        }
      }
      inverseDCT8(qBlk, rCr);

      for (let y = 0; y < 8; y++) {
        const py = by * 8 + y;
        for (let x = 0; x < 8; x++) {
          const pxIdx = (py * GRID_W + bx * 8 + x) * 4;
          const k = y * 8 + x;
          const yy = rY[k] + 128;
          const cb = rCb[k];
          const cr = rCr[k];
          data[pxIdx] = Math.max(0, Math.min(255, Math.round(yy + 1.402 * cr)));
          data[pxIdx + 1] = Math.max(0, Math.min(255, Math.round(yy - 0.344136 * cb - 0.714136 * cr)));
          data[pxIdx + 2] = Math.max(0, Math.min(255, Math.round(yy + 1.772 * cb)));
          data[pxIdx + 3] = 255;
        }
      }
      bi++;
    }
  }
  workCtx.putImageData(outImage, 0, 0);
}

function drawCover(img, targetCtx, w, h) {
  const imgA = img.naturalWidth / img.naturalHeight;
  const dstA = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgA > dstA) {
    sw = img.naturalHeight * dstA;
    sx = (img.naturalWidth - sw) * 0.5;
  } else {
    sh = img.naturalWidth / dstA;
    sy = (img.naturalHeight - sh) * 0.5;
  }
  targetCtx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
}

function updateMeter(quality, coeffCount) {
  qValEl.textContent = String(quality);
  const pct = ((quality - QUALITY_MIN) / (QUALITY_MAX - QUALITY_MIN)) * 100;
  qFillEl.style.width = `${Math.max(0, Math.min(100, pct))}%`;

  const cc = String(coeffCount).padStart(2, '0');
  if (coeffCount <= 1) {
    bandEl.textContent = `DC ONLY · ${cc}/64`;
  } else if (coeffCount < 16) {
    bandEl.textContent = `AC COARSE · ${cc}/64`;
  } else if (coeffCount < 48) {
    bandEl.textContent = `AC FINE · ${cc}/64`;
  } else {
    bandEl.textContent = `FULL AC · ${cc}/64`;
  }

  for (let i = 0; i < 64; i++) {
    cells[i].className = 'zigzag-cell';
  }
  for (let k = 0; k < coeffCount; k++) {
    const idx = ZIGZAG[k];
    cells[idx].classList.add(k === 0 ? 'dc' : 'active');
  }
}

function render(p) {
  const clamped = Math.max(0, Math.min(1, p));
  const quality = Math.round(QUALITY_MIN + (QUALITY_MAX - QUALITY_MIN) * clamped);

  // Curve places DC-only at 0, expressive AC ringing mid-band (~8-10 coeffs) around 0.5, and full 64 at 1.0
  let coeffCount = 1;
  if (clamped < 0.04) {
    coeffCount = 1;
  } else if (clamped < 0.55) {
    coeffCount = Math.round(1 + Math.pow((clamped - 0.04) / 0.51, 1.35) * 10);
  } else {
    coeffCount = Math.round(11 + Math.pow((clamped - 0.55) / 0.45, 1.55) * 53);
  }
  coeffCount = Math.max(1, Math.min(64, coeffCount));

  // Ringing accent peaks unmistakably across the mid-band sweep
  const ringingBoost = Math.sin(Math.PI * Math.max(0, Math.min(1, (clamped - 0.14) / 0.68)));

  updateMeter(quality, coeffCount);

  if (!sourceImg || !coeffsY) return;

  const w = canvas.width;
  const h = canvas.height;
  if (w === 0 || h === 0) return;

  // Quantize slightly for efficient re-renders while preserving crisp steps
  const qStep = Math.round(quality / 2) * 2;
  if (coeffCount !== lastCoeffCount || qStep !== lastQuantQ) {
    reconstructDCT(coeffCount, quality, ringingBoost);
    lastCoeffCount = coeffCount;
    lastQuantQ = qStep;
  }

  // Smooth snap from DCT buffer to full-res original between 0.85..1.0
  const crispBlend = Math.max(0, Math.min(1, (clamped - 0.85) / 0.13));

  ctx.save();
  ctx.imageSmoothingEnabled = clamped > 0.72;
  ctx.drawImage(workCanvas, 0, 0, w, h);

  // Subtle architectural 8x8 macroblock grid overlay at coarse frequencies
  if (clamped < 0.66) {
    const gridAlpha = Math.max(0, (1 - clamped / 0.66)) * 0.22;
    ctx.strokeStyle = `rgba(15, 13, 11, ${gridAlpha.toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    const stepX = w / BLOCKS_X;
    const stepY = h / BLOCKS_Y;
    for (let x = 1; x < BLOCKS_X; x++) {
      const px = Math.round(x * stepX) + 0.5;
      ctx.moveTo(px, 0);
      ctx.lineTo(px, h);
    }
    for (let y = 1; y < BLOCKS_Y; y++) {
      const py = Math.round(y * stepY) + 0.5;
      ctx.moveTo(0, py);
      ctx.lineTo(w, py);
    }
    ctx.stroke();
  }

  if (crispBlend > 0.001) {
    ctx.globalAlpha = crispBlend;
    ctx.imageSmoothingEnabled = true;
    drawCover(sourceImg, ctx, w, h);
  }
  ctx.restore();
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
  canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  render(proxy.p);
}

window.addEventListener('resize', resize);

const img = new Image();
img.decoding = 'async';
img.onload = () => {
  sourceImg = img;
  precomputeDCT(img);
  resize();
};
img.src = '/assets/abstract-02.jpg';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  window.addEventListener(
    'scroll',
    () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      proxy.p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 1;
      render(proxy.p);
    },
    { passive: true },
  );
  render(0);
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => render(proxy.p),
  });
}
