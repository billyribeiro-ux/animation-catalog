import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const scrub = 0.55;
const mosaicW = 420;
const mosaicH = 262;
const ishiharaDots = 1750;

const mosaicCanvas = document.getElementById('mosaic-canvas');
mosaicCanvas.width = mosaicW;
mosaicCanvas.height = mosaicH;
const mctx = mosaicCanvas.getContext('2d');

const ishiCanvas = document.getElementById('ishihara-canvas');
const ictx = ishiCanvas.getContext('2d');
const ishiSize = ishiCanvas.width;

const bandCanvas = document.getElementById('band-canvas');
const bctx = bandCanvas.getContext('2d');

const matrixGridEl = document.getElementById('matrix-grid');
const matrixNameEl = document.getElementById('matrix-name');
const modeBadgeEl = document.getElementById('mode-badge');
const ishiBadgeEl = document.getElementById('ishi-badge');
const barL = document.getElementById('bar-l');
const barM = document.getElementById('bar-m');
const barS = document.getElementById('bar-s');
const valL = document.getElementById('val-l');
const valM = document.getElementById('val-m');
const valS = document.getElementById('val-s');
const modeBtns = Array.from(document.querySelectorAll('.mode-btn'));

// Machado (2009) physiologically based linear-RGB color vision deficiency matrices
const MODES = [
  {
    name: 'Trichromat',
    tag: 'Identity',
    badge: 'TRICHROMAT',
    cones: [1, 1, 1],
    matrix: [
      1.0, 0.0, 0.0,
      0.0, 1.0, 0.0,
      0.0, 0.0, 1.0,
    ],
    ishiFade: 0.0, // 0 = bold numeral contrast, 1 = merged onto confusion line
  },
  {
    name: 'Protanopia',
    tag: 'No L-Cone',
    badge: 'PROTANOPIA',
    cones: [0.05, 0.92, 1.0],
    matrix: [
      0.152286, 1.052583, -0.204868,
      0.114503, 0.786281, 0.099216,
      -0.003882, -0.048116, 1.051998,
    ],
    ishiFade: 0.94,
  },
  {
    name: 'Deuteranopia',
    tag: 'No M-Cone',
    badge: 'DEUTERANOPIA',
    cones: [0.92, 0.05, 1.0],
    matrix: [
      0.367322, 0.860646, -0.227968,
      0.280085, 0.672501, 0.047413,
      -0.011820, 0.042940, 0.968881,
    ],
    ishiFade: 0.98,
  },
  {
    name: 'Tritanopia',
    tag: 'No S-Cone',
    badge: 'TRITANOPIA',
    cones: [1.0, 0.95, 0.04],
    matrix: [
      1.255528, -0.076749, -0.178779,
      -0.078411, 0.930809, 0.147602,
      0.004733, 0.691367, 0.303900,
    ],
    ishiFade: 0.04,
  },
];

// Create 9 readout cells once
const matrixCells = [];
for (let i = 0; i < 9; i++) {
  const cell = document.createElement('div');
  cell.className = 'matrix-cell';
  matrixGridEl.appendChild(cell);
  matrixCells.push(cell);
}

// Fast lookup tables for sRGB <-> linear RGB conversion
const toLinLUT = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const v = i / 255;
  toLinLUT[i] = v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}
function linToSrgb(v) {
  const c = v <= 0 ? 0 : v >= 1 ? 1 : v;
  const s = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.round(s * 255);
}

function applyMatrixRGB(r, g, b, m) {
  const rl = toLinLUT[r];
  const gl = toLinLUT[g];
  const bl = toLinLUT[b];
  const rr = m[0] * rl + m[1] * gl + m[2] * bl;
  const gg = m[3] * rl + m[4] * gl + m[5] * bl;
  const bb = m[6] * rl + m[7] * gl + m[8] * bl;
  return [linToSrgb(rr), linToSrgb(gg), linToSrgb(bb)];
}

// Deterministic PRNG
let seed = 48271;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

// Source mosaic buffer (copied from /assets/abstract-08.jpg)
const srcMosaic = document.createElement('canvas');
srcMosaic.width = mosaicW;
srcMosaic.height = mosaicH;
const smCtx = srcMosaic.getContext('2d');
let srcPixels = null;
const outImg = mctx.createImageData(mosaicW, mosaicH);

function buildFallbackMosaic() {
  const cols = 12;
  const rows = 8;
  const cw = mosaicW / cols;
  const ch = mosaicH / rows;
  smCtx.fillStyle = '#141416';
  smCtx.fillRect(0, 0, mosaicW, mosaicH);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const hue = ((c / cols) * 360 + r * 18) % 360;
      smCtx.fillStyle = `hsl(${hue} 78% 54%)`;
      smCtx.fillRect(c * cw + 3, r * ch + 3, cw - 6, ch - 6);
    }
  }
  srcPixels = smCtx.getImageData(0, 0, mosaicW, mosaicH).data;
}

// Build crisp "74" numeral mask once for Ishihara dot classification
const numMaskCanvas = document.createElement('canvas');
numMaskCanvas.width = ishiSize;
numMaskCanvas.height = ishiSize;
const nmCtx = numMaskCanvas.getContext('2d');
nmCtx.fillStyle = '#000';
nmCtx.fillRect(0, 0, ishiSize, ishiSize);
nmCtx.fillStyle = '#fff';
nmCtx.textAlign = 'center';
nmCtx.textBaseline = 'middle';
nmCtx.font = '800 184px "Inter Var", "Mona Sans Var", sans-serif';
nmCtx.fillText('74', ishiSize / 2, ishiSize / 2 + 8);
const numMask = nmCtx.getImageData(0, 0, ishiSize, ishiSize).data;

// Classic Ishihara dot palettes
const BG_COLORS = [
  [104, 146, 72],
  [124, 162, 86],
  [148, 174, 92],
  [88, 128, 68],
  [162, 178, 102],
  [116, 152, 92],
];
const FG_COLORS = [
  [226, 94, 58],
  [238, 118, 68],
  [210, 78, 52],
  [242, 138, 76],
  [198, 72, 48],
];
// Confusion colors that match background dots closely under red-green deficiency
const CONFUSE_COLORS = [
  [144, 154, 78],
  [158, 164, 86],
  [128, 142, 74],
  [168, 166, 94],
  [136, 148, 82],
];

// Pack non-overlapping circles inside circular plate once
const dots = [];
function buildIshiharaDots() {
  const cx = ishiSize / 2;
  const cy = ishiSize / 2;
  const plateR = ishiSize * 0.47;
  const maxAttempts = 22000;

  for (let a = 0; a < maxAttempts && dots.length < ishiharaDots; a++) {
    const r = 3.2 + Math.pow(rand(), 1.8) * 8.4;
    const ang = rand() * Math.PI * 2;
    const dist = Math.sqrt(rand()) * (plateR - r - 2);
    const x = cx + Math.cos(ang) * dist;
    const y = cy + Math.sin(ang) * dist;

    let hit = false;
    for (let i = 0; i < dots.length; i++) {
      const d = dots[i];
      const minDist = d.r + r + 1.5;
      const dx = d.x - x;
      const dy = d.y - y;
      if (dx * dx + dy * dy < minDist * minDist) {
        hit = true;
        break;
      }
    }
    if (hit) continue;

    const ix = Math.max(0, Math.min(ishiSize - 1, Math.round(x)));
    const iy = Math.max(0, Math.min(ishiSize - 1, Math.round(y)));
    const isNum = numMask[(iy * ishiSize + ix) * 4] > 128;
    const cIdx = Math.floor(rand() * (isNum ? FG_COLORS.length : BG_COLORS.length));
    const col = isNum ? FG_COLORS[cIdx] : BG_COLORS[cIdx];
    const conf = isNum ? CONFUSE_COLORS[cIdx % CONFUSE_COLORS.length] : col;

    dots.push({ x, y, r, isNum, col, conf });
  }
}

// Precompute visible spectrum strip colors (400..680nm approx HSL ramp)
const bandW = bandCanvas.width;
const bandH = bandCanvas.height;
const bandSrc = new Uint8ClampedArray(bandW * 3);
const bandImg = bctx.createImageData(bandW, bandH);

function hslToRgb(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}
for (let x = 0; x < bandW; x++) {
  const hue = 275 - (x / (bandW - 1)) * 275;
  const [r, g, b] = hslToRgb(hue, 0.88, 0.5);
  bandSrc[x * 3] = r;
  bandSrc[x * 3 + 1] = g;
  bandSrc[x * 3 + 2] = b;
}

// Map scroll progress 0..1 across the 4 vision modes with clean plateaus
// p=0.00 -> Trichromat, p=0.30 -> Protanopia, p=0.50..0.64 -> Deuteranopia, p=1.00 -> Tritanopia
function sampleState(p) {
  const stops = [0.0, 0.28, 0.54, 1.0];
  if (p <= stops[0]) return { ...MODES[0], activeIdx: 0 };
  if (p >= stops[3]) return { ...MODES[3], activeIdx: 3 };

  let seg = 0;
  for (let i = 0; i < stops.length - 1; i++) {
    if (p >= stops[i] && p <= stops[i + 1]) {
      seg = i;
      break;
    }
  }
  const tRaw = (p - stops[seg]) / (stops[seg + 1] - stops[seg]);
  const t = tRaw * tRaw * (3 - 2 * tRaw);
  const a = MODES[seg];
  const b = MODES[seg + 1];

  const matrix = a.matrix.map((v, i) => v + (b.matrix[i] - v) * t);
  const cones = a.cones.map((v, i) => v + (b.cones[i] - v) * t);
  const ishiFade = a.ishiFade + (b.ishiFade - a.ishiFade) * t;
  const activeIdx = t < 0.5 ? seg : seg + 1;

  return {
    name: MODES[activeIdx].name,
    tag: MODES[activeIdx].tag,
    badge: MODES[activeIdx].badge,
    matrix,
    cones,
    ishiFade,
    activeIdx,
  };
}

function render(progress) {
  const p = Math.max(0, Math.min(1, progress));
  const st = sampleState(p);
  const m = st.matrix;

  // 1. Re-render color mosaic plate through active 3x3 cone-response matrix
  if (srcPixels) {
    const out = outImg.data;
    for (let i = 0; i < srcPixels.length; i += 4) {
      const rl = toLinLUT[srcPixels[i]];
      const gl = toLinLUT[srcPixels[i + 1]];
      const bl = toLinLUT[srcPixels[i + 2]];
      out[i] = linToSrgb(m[0] * rl + m[1] * gl + m[2] * bl);
      out[i + 1] = linToSrgb(m[3] * rl + m[4] * gl + m[5] * bl);
      out[i + 2] = linToSrgb(m[6] * rl + m[7] * gl + m[8] * bl);
      out[i + 3] = 255;
    }
    mctx.putImageData(outImg, 0, 0);
  }

  // 2. Re-render Ishihara dot plate with numeral fading on red-green confusion axis
  ictx.clearRect(0, 0, ishiSize, ishiSize);
  ictx.fillStyle = '#faf8f3';
  ictx.fillRect(0, 0, ishiSize, ishiSize);

  const f = st.ishiFade;
  for (let i = 0; i < dots.length; i++) {
    const d = dots[i];
    const r0 = d.isNum ? d.col[0] + (d.conf[0] - d.col[0]) * f : d.col[0];
    const g0 = d.isNum ? d.col[1] + (d.conf[1] - d.col[1]) * f : d.col[1];
    const b0 = d.isNum ? d.col[2] + (d.conf[2] - d.col[2]) * f : d.col[2];
    const [rr, gg, bb] = applyMatrixRGB(Math.round(r0), Math.round(g0), Math.round(b0), m);
    ictx.fillStyle = `rgb(${rr},${gg},${bb})`;
    ictx.beginPath();
    ictx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ictx.fill();
  }

  // Subtle circular archival plate rim
  ictx.strokeStyle = 'rgba(23, 23, 26, 0.14)';
  ictx.lineWidth = 1.5;
  ictx.beginPath();
  ictx.arc(ishiSize / 2, ishiSize / 2, ishiSize * 0.475, 0, Math.PI * 2);
  ictx.stroke();

  // 3. Re-render wavelength spectrum strip
  const bd = bandImg.data;
  for (let x = 0; x < bandW; x++) {
    const [rr, gg, bb] = applyMatrixRGB(
      bandSrc[x * 3],
      bandSrc[x * 3 + 1],
      bandSrc[x * 3 + 2],
      m
    );
    for (let y = 0; y < bandH; y++) {
      const idx = (y * bandW + x) * 4;
      bd[idx] = rr;
      bd[idx + 1] = gg;
      bd[idx + 2] = bb;
      bd[idx + 3] = 255;
    }
  }
  bctx.putImageData(bandImg, 0, 0);

  // 4. Update editorial rail UI
  matrixNameEl.textContent = st.tag;
  modeBadgeEl.textContent = st.badge;
  ishiBadgeEl.textContent = f > 0.65 ? 'HIDDEN' : f > 0.3 ? 'FAINT' : 'VISIBLE';
  ishiBadgeEl.style.background = f > 0.65 ? '#17171a' : '#f4f1ea';
  ishiBadgeEl.style.color = f > 0.65 ? '#faf8f3' : '#17171a';

  const lp = Math.round(st.cones[0] * 100);
  const mp = Math.round(st.cones[1] * 100);
  const sp = Math.round(st.cones[2] * 100);
  barL.style.width = `${lp}%`;
  barM.style.width = `${mp}%`;
  barS.style.width = `${sp}%`;
  valL.textContent = `${lp}%`;
  valM.textContent = `${mp}%`;
  valS.textContent = `${sp}%`;

  for (let i = 0; i < 9; i++) {
    matrixCells[i].textContent = st.matrix[i].toFixed(2);
  }

  modeBtns.forEach((btn, i) => {
    btn.classList.toggle('active', i === st.activeIdx);
  });
}

// Clickable toggle buttons jump smoothly to that scroll stop
modeBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const targetP = parseFloat(btn.dataset.p);
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({ top: maxScroll * targetP, behavior: 'smooth' });
  });
});

buildFallbackMosaic();
buildIshiharaDots();
render(0);

const proxy = { p: 0 };
const mosaicImg = new Image();
mosaicImg.src = '/assets/abstract-08.jpg';
mosaicImg.addEventListener('load', () => {
  smCtx.drawImage(mosaicImg, 0, 0, mosaicW, mosaicH);
  srcPixels = smCtx.getImageData(0, 0, mosaicW, mosaicH).data;
  render(proxy.p);
});

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  proxy.p = 0;
  render(0);
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub,
    },
    onUpdate: () => render(proxy.p),
  });
}
