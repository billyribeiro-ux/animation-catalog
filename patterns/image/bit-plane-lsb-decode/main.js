/**
 * Bit-plane walk. The cover photograph's eight bit planes are precomputed once; scroll walks
 * the display from bit seven (still the picture) down to bit zero (pure quantisation noise —
 * except the second landscape that was planted, Floyd–Steinberg dithered, one bit deep into
 * every pixel of the cover before the page ever saw it).
 */

// --- Tunables ---------------------------------------------------------------------------------
const PROC_W = 800;
const PROC_H = 500;
const BITS = 8;
const TRACK_VH = 560; // must match .track in the CSS
const SMOOTH = 0.16; // per-frame fraction the display progress lerps toward the scroll
const BIT_ON = 238;
const BIT_OFF = 13;
const GRAIN = 12; // luminance grain mixed into the cover's lower planes so they read as bits
const CLEAN_TOP_BITS = 2; // bits 7 and 6 keep the ungrained cover: grain would stipple tones
// near the plane's threshold and tear the photograph out of the top of the walk
const SEED = 90210;
// -----------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-planes]');
const ctx = canvas.getContext('2d');
const indexEl = document.querySelector('[data-index]');
const captions = [...document.querySelectorAll('[data-caption]')];
const ladder = [...document.querySelectorAll('.ladder div')];
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

function mkCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawCover(g, img, w, h) {
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const iw = img.naturalWidth * s;
  const ih = img.naturalHeight * s;
  g.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
}

// The payload: a small white-on-black landscape, the "second photograph".
function drawHidden() {
  const c = mkCanvas(PROC_W, PROC_H);
  const g = c.getContext('2d');
  g.fillStyle = '#000000';
  g.fillRect(0, 0, PROC_W, PROC_H);
  g.fillStyle = '#ffffff';
  // low sun
  g.beginPath();
  g.arc(PROC_W * 0.68, PROC_H * 0.3, PROC_H * 0.155, 0, Math.PI * 2);
  g.fill();
  // ridge line, filled to the base
  g.beginPath();
  g.moveTo(0, PROC_H);
  g.lineTo(0, PROC_H * 0.72);
  const peaks = [0.1, 0.63, 0.2, 0.7, 0.31, 0.58, 0.42, 0.68, 0.52, 0.62, 0.63, 0.72, 0.74, 0.6, 0.86, 0.71, 1, 0.64];
  for (let i = 0; i < peaks.length; i += 2) g.lineTo(PROC_W * peaks[i], PROC_H * peaks[i + 1]);
  g.lineTo(PROC_W, PROC_H);
  g.closePath();
  g.fill();
  return c;
}

// Floyd–Steinberg dithering: the payload becomes a 1-bit image that survives in one bit.
function ditherBits(srcCanvas) {
  const g = srcCanvas.getContext('2d', { willReadFrequently: true });
  const d = g.getImageData(0, 0, PROC_W, PROC_H).data;
  const lum = new Float32Array(PROC_W * PROC_H);
  for (let p = 0, i = 0; p < lum.length; p++, i += 4) {
    lum[p] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  }
  const out = new Uint8Array(lum.length);
  for (let y = 0; y < PROC_H; y++) {
    for (let x = 0; x < PROC_W; x++) {
      const p = y * PROC_W + x;
      const old = lum[p];
      const v = old >= 128 ? 1 : 0;
      out[p] = v;
      const err = old - (v ? 255 : 0);
      if (x + 1 < PROC_W) lum[p + 1] += err * 0.4375;
      if (y + 1 < PROC_H) {
        if (x > 0) lum[p + PROC_W - 1] += err * 0.1875;
        lum[p + PROC_W] += err * 0.3125;
        if (x + 1 < PROC_W) lum[p + PROC_W + 1] += err * 0.0625;
      }
    }
  }
  return out;
}

let planes = [];
let target = 0;
let shown = 0;
let lastPlane = -1;

function sizeCanvas() {
  canvas.width = Math.round(window.innerWidth * DPR);
  canvas.height = Math.round(window.innerHeight * DPR);
}

function readScroll() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  target = max > 0 ? Math.max(0, Math.min(1, window.scrollY / max)) : 0;
}

function drawPlane(plane, w, h, alpha) {
  const s = Math.max(w / PROC_W, h / PROC_H);
  const dw = PROC_W * s;
  const dh = PROC_H * s;
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = alpha;
  ctx.drawImage(plane, (w - dw) / 2, (h - dh) / 2, dw, dh);
  ctx.globalAlpha = 1;
}

function captionOpacity(p, a, b) {
  const fi = a <= 0 ? 1 : Math.max(0, Math.min(1, (p - a) / 0.07));
  const fo = b >= 1 ? 1 : Math.max(0, Math.min(1, (b - p) / 0.07));
  return fi * fo;
}

const RANGES = [
  [0.0, 0.34],
  [0.28, 0.66],
  [0.6, 1.01],
];

function render(p) {
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  // The planes step down one by one: the display holds a whole plane, then crossfades
  // briefly to the neighbouring plane while the scroll crosses between two of them.
  const bf = (BITS - 1) * (1 - p); // 7 at the top of the page, 0 at the end
  const base = Math.max(0, Math.min(BITS - 1, Math.round(bf)));
  const d = bf - base;
  drawPlane(planes[base], w, h, 1);
  const fade = (Math.abs(d) - 0.25) / 0.25;
  if (fade > 0) {
    const neighbor = d < 0 ? base - 1 : base + 1;
    if (neighbor >= 0 && neighbor < BITS) drawPlane(planes[neighbor], w, h, Math.min(1, fade));
  }
  if (base !== lastPlane) {
    lastPlane = base;
    indexEl.textContent = String(base).padStart(2, '0');
    ladder.forEach((el, i) => el.classList.toggle('on', i === BITS - 1 - base));
  }
  captions.forEach((el, i) => {
    el.style.opacity = captionOpacity(p, RANGES[i][0], RANGES[i][1]).toFixed(3);
  });
}

async function build() {
  const coverImg = await loadImage('/assets/depth-color.jpg');
  const cover = mkCanvas(PROC_W, PROC_H);
  const cctx = cover.getContext('2d', { willReadFrequently: true });
  drawCover(cctx, coverImg, PROC_W, PROC_H);

  // Two copies of the cover. The clean one feeds the top planes: there the grain is bigger
  // than the distance between a tone and the plane's threshold, so it would scatter the
  // photograph into dots. The grained one feeds the lower planes, where the grain is the
  // point: it breaks the cover's smooth gradients so every plane reads as bits.
  const clean = cctx.getImageData(0, 0, PROC_W, PROC_H);
  const cd = cctx.getImageData(0, 0, PROC_W, PROC_H);
  const grain = mulberry32(SEED);
  for (let i = 0; i < cd.data.length; i += 4) {
    const g = (grain() * 2 - 1) * GRAIN;
    cd.data[i] += g;
    cd.data[i + 1] += g;
    cd.data[i + 2] += g;
  }

  // Embed the dithered payload one bit deep into every channel of both covers.
  const bits = ditherBits(drawHidden());
  for (const data of [clean.data, cd.data]) {
    for (let p = 0, i = 0; p < bits.length; p++, i += 4) {
      const b = bits[p];
      data[i] = (data[i] & 0xfe) | b;
      data[i + 1] = (data[i + 1] & 0xfe) | b;
      data[i + 2] = (data[i + 2] & 0xfe) | b;
    }
  }
  cctx.putImageData(cd, 0, 0);

  // One canvas per bit plane: the top planes from the clean cover, the rest from the grained
  // one (whose bit zero carries the payload).
  for (let k = 0; k < BITS; k++) {
    const src = k >= BITS - CLEAN_TOP_BITS ? clean.data : cd.data;
    const c = mkCanvas(PROC_W, PROC_H);
    const g = c.getContext('2d');
    const img = g.createImageData(PROC_W, PROC_H);
    for (let p = 0, i = 0; p < bits.length; p++, i += 4) {
      const v = (src[i] >> k) & 1 ? BIT_ON : BIT_OFF;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    planes.push(c);
  }

  sizeCanvas();
  readScroll();
  render(0);
  requestAnimationFrame(frame);
}

function frame() {
  shown += (target - shown) * SMOOTH;
  if (Math.abs(target - shown) < 0.0005) shown = target;
  render(shown);
  requestAnimationFrame(frame);
}

window.addEventListener('scroll', readScroll, { passive: true });
window.addEventListener('resize', () => {
  sizeCanvas();
});
build();
