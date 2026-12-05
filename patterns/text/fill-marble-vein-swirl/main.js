/**
 * Marble vein swirl. Two marbled "trays" are pre-rendered once — cream paper with
 * indigo veins from domain-warped value noise — and the headline shows them through a
 * text mask. Every frame the trays are drawn in thin horizontal strips, each strip
 * offset by a sine that slides along the sheet, so the veins genuinely wobble instead of
 * just scrolling; the whole sheet also turns very slowly and the two trays crossfade,
 * which is what keeps the pattern evolving like real paper marbling.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HEADLINE = 'INDIGO';
const TEX_W = 960; // tray texture width
const TEX_H = 640; // tray texture height
const STRIP = 7; // px per warped strip at unit scale
const WOBBLE = 26; // px a strip slides at its peak
const WOBBLE_WAVE = 0.012; // spatial frequency of the strip slide along y
const TURN = 0.06; // rad/s the whole sheet rotates
const CROSSFADE = 18; // seconds between the two trays
const PAPER = [233, 227, 212]; // cream, a step deeper than the page
const INK = [29, 34, 58]; // indigo vein
const RUST = [158, 66, 34]; // accent vein
// ---------------------------------------------------------------------------------------------

const TRAYS = [0, 1].map((seed) => marble(TEX_W, TEX_H, seed + 3));

function marble(w, h, seed) {
  // Seeded value noise with smooth interpolation, three octaves.
  const rand = (() => {
    let s = seed * 7919 + 1;
    return () => {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    };
  })();
  const size = 64;
  const grid = new Float32Array((size + 1) * (size + 1));
  for (let i = 0; i < grid.length; i++) grid[i] = rand();
  const val = (x, y) => {
    const xi = Math.floor(x) % size;
    const yi = Math.floor(y) % size;
    const xf = x - Math.floor(x);
    const yf = y - Math.floor(y);
    const sx = xf * xf * (3 - 2 * xf);
    const sy = yf * yf * (3 - 2 * yf);
    const g = (a, b) => grid[b * (size + 1) + a];
    const a = g(xi, yi) + (g(xi + 1, yi) - g(xi, yi)) * sx;
    const b = g(xi, yi + 1) + (g(xi + 1, yi + 1) - g(xi, yi + 1)) * sx;
    return a + (b - a) * sy;
  };
  const fbm = (x, y) => {
    let v = 0;
    let amp = 0.5;
    let f = 1;
    for (let o = 0; o < 3; o++) {
      v += val(x * f, y * f) * amp;
      amp *= 0.5;
      f *= 2.1;
    }
    return v;
  };
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const cx = cv.getContext('2d');
  const img = cx.createImageData(w, h);
  const px = img.data;
  const s = 6.8; // noise scale across the sheet
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const nx = (x / w) * s;
      const ny = (y / h) * s * 0.72;
      const qx = fbm(nx + 1.7, ny + 9.2);
      const qy = fbm(nx + 8.3, ny + 2.8);
      const v = fbm(nx + qx * 1.9, ny + qy * 1.9);
      // Veins: thin bands of the warped field, two widths and one accent hue.
      const band = Math.abs(v - 0.5);
      const vein = Math.exp(-((band / 0.05) ** 2));
      const wide = Math.exp(-((band / 0.14) ** 2)) * 0.5;
      const rust = Math.exp(-(((Math.abs(v - 0.62) / 0.012) ** 2))) * (qx > 0.52 ? 1 : 0.25);
      const mix = Math.min(1, vein + wide);
      const r = PAPER[0] + (INK[0] - PAPER[0]) * mix;
      const g = PAPER[1] + (INK[1] - PAPER[1]) * mix;
      const b = PAPER[2] + (INK[2] - PAPER[2]) * mix;
      const o = (y * w + x) * 4;
      px[o] = r + (RUST[0] - r) * rust;
      px[o + 1] = g + (RUST[1] - g) * rust;
      px[o + 2] = b + (RUST[2] - b) * rust;
      px[o + 3] = 255;
    }
  }
  cx.putImageData(img, 0, 0);
  return cv;
}

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const fadeOut = document.querySelector('[data-fade]');
let W = 1;
let H = 1;
let unit = 1;
let fontPx = 100;
let strip = STRIP;

function layout() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  unit = Math.max(0.72, Math.min(1.3, Math.min(W / 1280, H / 720)));
  strip = Math.max(5, STRIP * unit);
  ctx.font = '800 100px "Mona Sans", system-ui, sans-serif';
  const w100 = Math.max(1, ctx.measureText(HEADLINE).width);
  fontPx = Math.min((W * 0.78 * 100) / w100, H * 0.32);
}

// Draw one tray across the canvas in sine-warped strips, scaled to cover under rotation.
function drawTray(tex, t, alpha, phase) {
  const cover = Math.hypot(W, H) * 1.05;
  const scale = cover / TEX_W;
  const dw = cover;
  const dh = TEX_H * scale;
  const x0 = (W - dw) / 2;
  const y0 = (H - dh) / 2;
  ctx.globalAlpha = alpha;
  // The sheet also drifts sideways through its own texture; two draws handle the wrap.
  const drift = ((t * 11 + phase * 430) % TEX_W + TEX_W) % TEX_W;
  const restW = ((TEX_W - drift) / TEX_W) * dw;
  for (let y = 0; y < dh; y += strip) {
    const sy = (y / dh) * TEX_H;
    const sh = Math.min(strip / scale, TEX_H - sy);
    const dh2 = Math.min(strip, dh - y) + 0.6;
    const slide = Math.sin(t * 0.5 + phase + (y0 + y) * WOBBLE_WAVE) * WOBBLE * unit;
    ctx.drawImage(tex, drift, sy, TEX_W - drift, sh, x0 + slide, y0 + y, restW, dh2);
    if (drift > 0) {
      ctx.drawImage(tex, 0, sy, drift, sh, x0 + slide + restW, y0 + y, dw - restW, dh2);
    }
  }
  ctx.globalAlpha = 1;
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(Math.sin(t * TURN) * 0.35);
  ctx.translate(-W / 2, -H / 2);
  const mix = 0.5 - 0.5 * Math.cos((t / CROSSFADE) * Math.PI * 2);
  drawTray(TRAYS[1], t, 1, 4.2);
  drawTray(TRAYS[0], t, mix, 0);
  ctx.restore();

  ctx.globalCompositeOperation = 'destination-in';
  ctx.font = `800 ${fontPx}px "Mona Sans", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(HEADLINE, W / 2, H * 0.5);
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = 'rgba(45, 38, 30, 0.35)';
  ctx.lineWidth = 1.4;
  ctx.strokeText(HEADLINE, W / 2, H * 0.5);

  if ((t * 4 | 0) % 2 === 0) {
    const mix2 = 0.5 - 0.5 * Math.cos((t / CROSSFADE) * Math.PI * 2);
    fadeOut.textContent = `TRAY ${mix2 < 0.5 ? 'B' : 'A'} · ${Math.round(Math.abs(mix2 - 0.5) * 200)}%`;
  }
}

layout();
document.fonts.ready.then(() => {
  layout();
  function frame(ms) {
    render(ms / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
});
window.addEventListener('resize', layout);
