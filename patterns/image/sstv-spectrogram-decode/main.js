/**
 * SSTV spectrogram decode. An offscreen photograph is encoded as a synthetic slow-scan
 * transmission: every scan line becomes a ribbon of frequency bars in the waterfall
 * (a short amber sync burst, then one bar per pixel sample), and the same lines paint the
 * photograph below, row by row, until the image seats. The whole frame is a pure function
 * of a clock, so the pass warm-starts, holds and loops without state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DECODE = 4.4;        // seconds to paint all ROWS scan lines
const HOLD = 2.6;          // seconds the finished photo holds while the waterfall keeps scrolling
const FADE = 0.5;          // seconds of fade before the pass restarts
const WARMUP = 1.3;        // seconds of transmission already decoded when the page opens
const ROWS = 216;          // scan lines in one transmission
const VISIBLE = 26;        // ribbons on screen in the waterfall at once
const BARS = 96;           // frequency bars per ribbon
const SYNC_BARS = 3;       // leading bars of each ribbon that carry the sync pulse
const PHOTO_W = 400;       // source photo width; its height is one pixel row per scan line
// ---------------------------------------------------------------------------------------------

const LOOP = DECODE + HOLD + FADE;
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const C = {
  bg: '#06080b', panel: '#0c1218', header: '#0a1016', edge: 'rgba(116, 227, 135, 0.16)',
  ink: '#dce8e0', dim: '#5c6f64', green: '#74e387', amber: '#ffb454',
  specBg: '#070d13', photoBg: '#080f15',
};
const RAMP = [[7, 16, 28], [23, 58, 94], [15, 127, 108], [127, 209, 90], [255, 212, 82], [255, 248, 232]];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const uiRows = document.querySelector('[data-rows]');
const uiRssi = document.querySelector('[data-rssi]');
const uiClock = document.querySelector('[data-clock]');
const uiFill = document.querySelector('[data-fill]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const rnd = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const pad3 = (n) => String(n).padStart(3, '0');

function ramp(t) {
  const x = Math.max(0, Math.min(1, t)) * (RAMP.length - 1);
  const i = Math.min(RAMP.length - 2, Math.floor(x));
  const f = x - i;
  const a = RAMP[i];
  const b = RAMP[i + 1];
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * f)}, ${Math.round(a[1] + (b[1] - a[1]) * f)}, ${Math.round(a[2] + (b[2] - a[2]) * f)})`;
}

// The photograph the transmission carries: a dusk coast, low sun, ridges and water.
const photo = document.createElement('canvas');
photo.width = PHOTO_W;
photo.height = ROWS;
(function paintPhoto() {
  const g = photo.getContext('2d');
  const w = PHOTO_W;
  const h = ROWS;
  const sky = g.createLinearGradient(0, 0, 0, h * 0.62);
  sky.addColorStop(0, '#131f3d');
  sky.addColorStop(0.5, '#4a3d6b');
  sky.addColorStop(0.82, '#c8584a');
  sky.addColorStop(1, '#f2a45c');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h * 0.62);
  for (let i = 0; i < 60; i++) {
    const x = rnd(i * 3.1) * w;
    const y = rnd(i * 7.7) * h * 0.3;
    g.globalAlpha = 0.2 + 0.5 * rnd(i * 13.3);
    g.fillStyle = '#e8ecff';
    g.fillRect(x, y, 1.4, 1.4);
  }
  g.globalAlpha = 1;
  const sunX = w * 0.63;
  const sunY = h * 0.52;
  const sunR = h * 0.15;
  const halo = g.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 3.4);
  halo.addColorStop(0, 'rgba(255, 190, 120, 0.5)');
  halo.addColorStop(1, 'rgba(255, 190, 120, 0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, w, h * 0.66);
  const disc = g.createRadialGradient(sunX - sunR * 0.3, sunY - sunR * 0.3, sunR * 0.15, sunX, sunY, sunR);
  disc.addColorStop(0, '#fff3cd');
  disc.addColorStop(0.7, '#ffcf78');
  disc.addColorStop(1, '#f7a54e');
  g.fillStyle = disc;
  g.beginPath();
  g.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  g.fill();
  for (let i = 0; i < 9; i++) {
    const cx = rnd(i * 21.7) * w;
    const cy = h * (0.08 + 0.4 * rnd(i * 5.3));
    g.save();
    g.translate(cx, cy);
    g.rotate(-0.06 + 0.12 * rnd(i * 3.7));
    g.scale(2.6, 0.7);
    g.fillStyle = i % 3 === 0 ? 'rgba(38, 34, 66, 0.4)' : 'rgba(255, 176, 140, 0.34)';
    g.beginPath();
    g.arc(0, 0, 14 + 16 * rnd(i * 11.1), 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  const ridge = (baseY, amp, color, seed) => {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, baseY + amp);
    for (let x = 0; x <= w; x += 14) {
      const y = baseY - amp * (0.3 + 0.7 * Math.abs(Math.sin(x * 0.013 + seed) * 0.6 + rnd(x * 0.05 + seed * 31) * 0.5));
      g.lineTo(x, y);
    }
    g.lineTo(w, h);
    g.lineTo(0, h);
    g.closePath();
    g.fill();
  };
  ridge(h * 0.5, h * 0.1, '#31395c', 2);
  ridge(h * 0.55, h * 0.08, '#20263f', 5);
  const water = g.createLinearGradient(0, h * 0.62, 0, h);
  water.addColorStop(0, '#2a3354');
  water.addColorStop(1, '#0c1226');
  g.fillStyle = water;
  g.fillRect(0, h * 0.62, w, h * 0.38);
  for (let y = Math.round(h * 0.62); y < h; y += 4) {
    const spread = 6 + (y - h * 0.62) * 0.22;
    const x = sunX + (rnd(y * 1.7) - 0.5) * spread * 2;
    g.globalAlpha = 0.5 * (1 - (y - h * 0.62) / (h * 0.38)) * (0.5 + 0.5 * rnd(y * 2.3));
    g.fillStyle = '#ffbe8a';
    g.fillRect(x, y, 3 + 4 * rnd(y), 2);
  }
  g.globalAlpha = 1;
  g.fillStyle = '#080d1c';
  g.beginPath();
  g.moveTo(0, h);
  g.lineTo(0, h * 0.9);
  g.quadraticCurveTo(w * 0.3, h * 0.86, w * 0.42, h);
  g.closePath();
  g.fill();
})();
const photoData = photo.getContext('2d').getImageData(0, 0, PHOTO_W, ROWS).data;

// Static tile for the not-yet-decoded part of the frame.
const noiseTile = document.createElement('canvas');
noiseTile.width = 160;
noiseTile.height = 120;
{
  const g = noiseTile.getContext('2d');
  const im = g.createImageData(160, 120);
  for (let i = 0; i < im.data.length; i += 4) {
    const v = Math.floor(255 * Math.random());
    im.data[i] = v;
    im.data[i + 1] = v;
    im.data[i + 2] = v;
    im.data[i + 3] = 30;
  }
  g.putImageData(im, 0, 0);
}
let noisePattern = null;

let W = 1;
let H = 1;
let unit = 1;
const P = {};
const ribbonCache = new Map();

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  noisePattern = ctx.createPattern(noiseTile, 'repeat');
  unit = Math.max(0.7, Math.min(1.25, Math.min(W / 1280, H / 720)));
  P.x = Math.round(W * 0.44);
  P.y = Math.round(H * 0.055);
  P.w = Math.round(W - P.x - W * 0.035);
  P.h = Math.round(H * 0.89);
  P.header = Math.round(34 * unit);
  P.footer = Math.round(30 * unit);
  P.pad = Math.round(12 * unit);
  const bodyH = P.h - P.header - P.footer;
  P.specH = Math.round(bodyH * 0.4);
  P.gap = Math.round(10 * unit);
  P.photoH = bodyH - P.specH - P.gap;
  P.rh = P.specH / VISIBLE;
  P.innerX = P.x + P.pad;
  P.innerW = P.w - P.pad * 2;
  ribbonCache.clear();
}

// One ribbon = one scan line of the transmission: sync burst, then frequency bars.
function ribbon(idx, wCss) {
  const key = idx * 10000 + Math.round(wCss);
  const hit = ribbonCache.get(key);
  if (hit) return hit;
  const rh = P.rh;
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(wCss * DPR));
  c.height = Math.max(2, Math.round(rh * DPR));
  const g = c.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const bw = wCss / BARS;
  for (let i = 0; i < BARS; i++) {
    if (i < SYNC_BARS) {
      g.fillStyle = C.amber;
      g.fillRect(i * bw, 0, Math.max(1, bw - 0.6), rh);
      continue;
    }
    let lum;
    if (idx >= 0 && idx < ROWS) {
      const sx = Math.min(PHOTO_W - 1, Math.round(((i - SYNC_BARS) / (BARS - SYNC_BARS - 1)) * (PHOTO_W - 1)));
      const o = (idx * PHOTO_W + sx) * 4;
      lum = (photoData[o] * 0.299 + photoData[o + 1] * 0.587 + photoData[o + 2] * 0.114) / 255;
    } else {
      lum = Math.random() < 0.06 ? 0.25 + Math.random() * 0.6 : Math.random() * 0.34;
    }
    g.fillStyle = ramp(lum);
    const bh = Math.max(1, rh * (0.14 + 0.86 * Math.pow(Math.max(0, lum), 0.85)));
    g.fillRect(i * bw, rh - bh, Math.max(1, bw - 0.6), bh);
  }
  ribbonCache.set(key, c);
  return c;
}

function render(nowMs) {
  const now = nowMs / 1000;
  const t = (now + WARMUP) % LOOP;
  const fade = Math.max(0, Math.min(1, (LOOP - t) / FADE));
  const s = (t / DECODE) * ROWS;
  const painted = Math.min(ROWS, Math.floor(s));
  const done = painted >= ROWS;

  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = fade;

  ctx.beginPath();
  ctx.roundRect(P.x + 0.5, P.y + 0.5, P.w - 1, P.h - 1, 10 * unit);
  ctx.fillStyle = C.panel;
  ctx.fill();
  ctx.strokeStyle = C.edge;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = C.header;
  ctx.fillRect(P.x + 1, P.y + 1, P.w - 2, P.header);
  ctx.fillStyle = C.edge;
  ctx.fillRect(P.x + 1, P.y + P.header, P.w - 2, 1);

  ctx.font = `500 ${Math.round(11 * unit)}px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = C.dim;
  ctx.fillText('SSTV DECODER — ROBOT 36', P.innerX, P.y + P.header / 2);
  const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(now * 5.2));
  ctx.globalAlpha = fade * pulse;
  ctx.fillStyle = C.green;
  ctx.beginPath();
  ctx.arc(P.x + P.w - P.pad - 8 * unit, P.y + P.header / 2, 3.4 * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = fade;
  ctx.textAlign = 'right';
  ctx.fillStyle = C.dim;
  ctx.fillText('RX 145.800 MHZ', P.x + P.w - P.pad - 16 * unit, P.y + P.header / 2);

  // Waterfall: one ribbon of bars per scan line, newest at the bottom.
  const sy = P.y + P.header;
  ctx.fillStyle = C.specBg;
  ctx.fillRect(P.innerX, sy, P.innerW, P.specH);
  ctx.save();
  ctx.beginPath();
  ctx.rect(P.innerX, sy, P.innerW, P.specH);
  ctx.clip();
  const first = Math.floor(s) - VISIBLE + 1;
  for (let i = 0; i < VISIBLE; i++) {
    const idx = first + i;
    if (idx < 0) continue;
    const y = sy + P.specH - (i + 1) * P.rh;
    ctx.drawImage(ribbon(idx, P.innerW), P.innerX, y, P.innerW, P.rh);
  }
  ctx.restore();
  ctx.font = `500 ${Math.round(9.5 * unit)}px ${MONO}`;
  ctx.fillStyle = 'rgba(92, 111, 100, 0.85)';
  ctx.textAlign = 'left';
  ctx.fillText('WATERFALL · SYNC BURST + FREQUENCY BARS', P.innerX + 4, sy + 9 * unit);

  // The photograph, painted row by row between sync pulses.
  const py = sy + P.specH + P.gap;
  ctx.fillStyle = C.photoBg;
  ctx.fillRect(P.innerX, py, P.innerW, P.photoH);
  ctx.save();
  ctx.beginPath();
  ctx.rect(P.innerX, py, P.innerW, P.photoH);
  ctx.clip();
  const dh = (painted / ROWS) * P.photoH;
  if (painted > 0) {
    ctx.drawImage(photo, 0, 0, PHOTO_W, painted, P.innerX, py, P.innerW, dh);
  }
  if (!done) {
    const jx = Math.floor(Math.random() * 100);
    const jy = Math.floor(Math.random() * 80);
    ctx.save();
    ctx.beginPath();
    ctx.rect(P.innerX, py + dh, P.innerW, P.photoH - dh);
    ctx.clip();
    ctx.translate(-jx, -jy);
    ctx.fillStyle = noisePattern;
    ctx.fillRect(P.innerX + jx, py + dh + jy, P.innerW + 2 * jx, P.photoH - dh + 2 * jy);
    ctx.restore();
    ctx.fillStyle = 'rgba(8, 15, 21, 0.35)';
    ctx.fillRect(P.innerX, py + dh, P.innerW, P.photoH - dh);
    for (let gy = py + dh + 12; gy < py + P.photoH; gy += 13) {
      ctx.fillStyle = 'rgba(116, 227, 135, 0.05)';
      ctx.fillRect(P.innerX, gy, P.innerW, 1);
    }
    const yl = py + dh;
    const glow = ctx.createLinearGradient(0, yl - 12, 0, yl);
    glow.addColorStop(0, 'rgba(116, 227, 135, 0)');
    glow.addColorStop(1, 'rgba(116, 227, 135, 0.3)');
    ctx.fillStyle = glow;
    ctx.fillRect(P.innerX, yl - 12, P.innerW, 12);
    ctx.fillStyle = 'rgba(200, 255, 210, 0.85)';
    ctx.fillRect(P.innerX, yl - 1, P.innerW, 2);
  } else {
    for (let y = py; y < py + P.photoH; y += 3) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.045)';
      ctx.fillRect(P.innerX, y, P.innerW, 1);
    }
  }
  ctx.restore();

  // Footer readouts.
  ctx.fillStyle = C.edge;
  ctx.fillRect(P.x + 1, P.y + P.h - P.footer, P.w - 2, 1);
  ctx.font = `500 ${Math.round(10.5 * unit)}px ${MONO}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  if (done) {
    ctx.fillStyle = C.green;
    ctx.fillText('RX COMPLETE — IMAGE SEATED', P.innerX, P.y + P.h - P.footer / 2);
  } else {
    ctx.fillStyle = C.dim;
    ctx.fillText('SYNC LOCK · DECODING', P.innerX, P.y + P.h - P.footer / 2);
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = C.dim;
  const passSec = s * 0.125;
  const mm = String(Math.floor(passSec / 60)).padStart(2, '0');
  const ss = (passSec % 60).toFixed(1).padStart(4, '0');
  ctx.fillText(`ROW ${pad3(painted)}/${ROWS} · T+${mm}:${ss}`, P.x + P.w - P.pad, P.y + P.h - P.footer / 2);

  ctx.globalAlpha = 1;

  if (nowMs - (render.uiAt || 0) > 110) {
    render.uiAt = nowMs;
    uiRows.textContent = `${pad3(painted)} / ${ROWS}`;
    uiRssi.textContent = `−${56 + Math.round(8 * rnd(Math.max(1, painted) * 0.7919))} DBM`;
    uiClock.textContent = `T+${mm}:${ss}`;
    uiFill.style.transform = `scaleX(${Math.min(1, s / ROWS).toFixed(4)})`;
  }
}

layout();
new ResizeObserver(layout).observe(hero);

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
