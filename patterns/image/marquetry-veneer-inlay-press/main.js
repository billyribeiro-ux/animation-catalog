/**
 * Marquetry bench. Veneer tiles sampled from a photograph's tones fly scattered on the
 * bench into a flat bed darkest-first, a screw press clamps the panel while a gauge
 * needle climbs, then a sanding block flushes the seams and a polish sheen leaves the
 * inlaid picture glowing. Every frame is a pure function of the clock, so the loop
 * seeks and restarts clean.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 44; // tiles across the bed
const ROWS = 26; // tiles down the bed
const LAY_START = 0.6; // s, first tiles leave the bench
const LAY_SPAN = 1.34; // s over which tile departures spread (darkest first)
const LAY_DUR = 0.26; // s per-tile flight
const FLIGHT_ARC = 46; // px a tile lifts above its path mid-flight
const DESCEND_AT = 2.45; // s, press head starts down
const DESCEND_DUR = 0.35;
const PRESS_AT = 2.8; // s, caul seated, pressure ramps
const PRESS_RAMP = 0.8;
const LIFT_AT = 3.95; // s, press head retracts
const LIFT_DUR = 0.27;
const SAND_AT = 4.28; // s, sanding block crosses the panel
const SAND_DUR = 0.27;
const SHEEN_AT = 4.55; // s, polish sheen sweeps in
const SHEEN_DUR = 0.27;
const HOLD_END = 8.6; // s, polished panel holds until here
const FADE_DUR = 0.35;
const LOOP = 8.95;
const TONES = ['#e9d7ab', '#d6b57e', '#bd9257', '#9a6e3e', '#75502a', '#523618', '#31200e'];
// ----------------------------------------------------------------------------------------------

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, p) => a + (b - a) * p;
const easeIO = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const easeOutC = (p) => 1 - Math.pow(1 - p, 3);
const fmt = (n) => n.toLocaleString('en-US');
const mulberry32 = (seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};

function shift(hex, f) {
  // f > 0 lightens toward warm white, f < 0 darkens
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const to = f >= 0 ? 255 : 0;
  const a = Math.abs(f);
  const mix = (c) => Math.round(c + (to - c) * a);
  return `rgb(${mix(r)},${mix(g)},${mix(b)})`;
}

const hero = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stageEl = document.querySelector('[data-stage]');
const laidEl = document.querySelector('[data-laid]');
const pressEl = document.querySelector('[data-press]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 8;
let H = 8;
let benchC = null;
const bed = { x: 0, y: 0, w: 0, h: 0 };
let tiles = [];
let arrivals = [];
const N = COLS * ROWS;

function fallbackLum(c, r) {
  const band = Math.sin(r * 0.34 + Math.sin(c * 0.16 + r * 0.05) * 1.6);
  return clamp(0.62 + band * 0.34, 0.04, 0.97);
}

function assignSchedule() {
  const order = tiles
    .map((tl, i) => i)
    .sort((a, b) => tiles[a].lum - tiles[b].lum); // darkest first
  order.forEach((i, rank) => {
    const tl = tiles[i];
    tl.start = LAY_START + (rank / (N - 1)) * LAY_SPAN;
    tl.arrive = tl.start + LAY_DUR;
  });
  arrivals = tiles.map((tl) => tl.arrive).sort((a, b) => a - b);
}

function assignTones() {
  tiles.forEach((tl, i) => {
    const jitter = (((i * 2654435761) % 1000) / 1000 - 0.5) * 0.05;
    const idx = clamp(Math.round((1 - clamp(tl.lum + jitter, 0, 1)) * (TONES.length - 1)), 0, TONES.length - 1);
    tl.c0 = TONES[idx];
    tl.c1 = shift(TONES[idx], 0.05); // sanded
    tl.c2 = shift(TONES[idx], 0.09); // polished
    tl.grain = shift(TONES[idx], -0.24);
    tl.ga = ((((i * 40503) % 90) - 45) * Math.PI) / 180 + ((i % 5) - 2) * 0.06;
  });
  assignSchedule();
}

function placeTiles() {
  const rng = mulberry32(20261207);
  const innerX = bed.x + 10;
  const innerY = bed.y + 10;
  const innerW = bed.w - 20;
  const innerH = bed.h - 20;
  const tw = innerW / COLS;
  const th = innerH / ROWS;
  tiles = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      tiles.push({
        gx: innerX + c * tw,
        gy: innerY + r * th,
        lum: fallbackLum(c, r),
        sx: 0,
        sy: 0,
        srot: 0,
        start: LAY_START,
        arrive: LAY_START + LAY_DUR,
        c0: '#c8a266',
        c1: '#c8a266',
        c2: '#c8a266',
        grain: '#8a6a3c',
        ga: 0,
      });
    }
  }
  assignTones();

  // Scatter: some tiles in loose piles, the rest spread singly, never under the copy.
  const piles = [
    [0.44, 0.19], [0.69, 0.17], [0.93, 0.22], [0.13, 0.66],
    [0.09, 0.86], [0.965, 0.62], [0.5, 0.965], [0.335, 0.125],
  ];
  const blocked = [
    [0, 0, 452, 372],
    [0, H - 84, 436, 84],
    [bed.x - 18, bed.y - 18, bed.w + 36, bed.h + 36],
  ];
  const free = (x, y, m) =>
    x > m && x < W - m - tw && y > m && y < H - m - th &&
    !blocked.some(([bx, by, bw, bh]) => x > bx - m && x < bx + bw + m && y > by - m && y < by + bh + m);

  const scatter = (tl, x, y) => {
    tl.sx = x;
    tl.sy = y;
    tl.srot = (rng() - 0.5) * (rng() < 0.4 ? 2.2 : 0.7);
  };
  const pileCount = Math.round(N * 0.4);
  for (let i = 0; i < N; i++) {
    const tl = tiles[i];
    let x = 0;
    let y = 0;
    let ok = false;
    for (let tries = 0; tries < 80 && !ok; tries++) {
      if (i < pileCount) {
        const p = piles[(i * 7 + tries) % piles.length];
        const spread = 46 + tries * 9;
        x = clamp(p[0] * W + (rng() - 0.5) * spread, 14, W - 30);
        y = clamp(p[1] * H + (rng() - 0.5) * spread, 14, H - 30);
      } else {
        x = 14 + rng() * (W - 44);
        y = 14 + rng() * (H - 44);
      }
      ok = free(x, y, 12);
    }
    if (!ok) {
      x = W - 26 - (i % 3) * 22;
      y = H - 26 - ((i * 3) % 3) * 22;
    }
    scatter(tl, x, y);
  }
}

function renderBench() {
  const c = document.createElement('canvas');
  c.width = Math.round(W * DPR);
  c.height = Math.round(H * DPR);
  const b = c.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);
  const ph = Math.max(64, Math.round(H / 8));
  for (let i = 0; i * ph < H + ph; i++) {
    b.fillStyle = i % 2 ? '#cdb181' : '#d6bd92';
    b.fillRect(0, i * ph, W, ph);
    b.fillStyle = 'rgba(90, 62, 26, 0.5)';
    b.fillRect(0, i * ph, W, 2);
  }
  const rng = mulberry32(77002);
  b.strokeStyle = 'rgba(122, 90, 44, 0.28)';
  b.lineWidth = 1.2;
  for (let i = 0; i < 110; i++) {
    const y = rng() * H;
    b.beginPath();
    b.moveTo(0, y);
    for (let x = 0; x < W; x += 90) b.lineTo(x + 90, y + Math.sin(x * 0.02 + i) * 3.4);
    b.stroke();
  }
  for (let i = 0; i < 5; i++) {
    const kx = rng() * W;
    const ky = rng() * H;
    b.fillStyle = 'rgba(96, 66, 28, 0.4)';
    b.beginPath();
    b.ellipse(kx, ky, 7 + rng() * 6, 4 + rng() * 3, rng() * 3, 0, Math.PI * 2);
    b.fill();
  }
  // props: a pencil and a stack of veneer offcuts, clear of the copy card and the bed
  b.save();
  b.translate(W * 0.115, H * 0.24);
  b.rotate(-0.42);
  b.fillStyle = '#d8a02c';
  b.beginPath();
  b.roundRect(-48, -3.5, 86, 7, 3);
  b.fill();
  b.fillStyle = '#e8cf9e';
  b.beginPath();
  b.moveTo(38, -3.5);
  b.lineTo(52, 0);
  b.lineTo(38, 3.5);
  b.closePath();
  b.fill();
  b.fillStyle = '#3a3a3e';
  b.beginPath();
  b.moveTo(47, -1.4);
  b.lineTo(52, 0);
  b.lineTo(47, 1.4);
  b.closePath();
  b.fill();
  b.restore();
  const sheets = ['#e2cfa2', '#c19a63', '#8a6236', '#523618'];
  sheets.forEach((col, i) => {
    b.save();
    b.translate(W * 0.075 + i * 3, H * 0.56 + i * 7);
    b.rotate(-0.06 + i * 0.015);
    b.fillStyle = col;
    b.fillRect(0, 0, 132, 15);
    b.strokeStyle = 'rgba(60, 40, 16, 0.4)';
    b.strokeRect(0.5, 0.5, 131, 14);
    b.restore();
  });
  const vig = b.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.78);
  vig.addColorStop(0, 'rgba(74, 50, 20, 0)');
  vig.addColorStop(1, 'rgba(74, 50, 20, 0.34)');
  b.fillStyle = vig;
  b.fillRect(0, 0, W, H);
  return c;
}

function layout() {
  W = Math.max(8, window.innerWidth);
  H = Math.max(8, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  bed.w = Math.round(W * 0.547);
  bed.h = Math.round(H * 0.597);
  bed.x = Math.round(W * 0.367);
  bed.y = Math.round(H * 0.326);
  benchC = renderBench();
  placeTiles();
}

function pressureAt(t) {
  if (t < PRESS_AT) return 0;
  if (t < PRESS_AT + PRESS_RAMP) return (t - PRESS_AT) / PRESS_RAMP;
  if (t < LIFT_AT) return 1;
  if (t < LIFT_AT + LIFT_DUR) return 1 - (t - LIFT_AT) / LIFT_DUR;
  return 0;
}

function drawBed() {
  ctx.fillStyle = '#c39c60';
  ctx.beginPath();
  ctx.roundRect(bed.x - 16, bed.y - 16, bed.w + 32, bed.h + 32, 10);
  ctx.fill();
  ctx.strokeStyle = '#8a6a3c';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#8f6f40';
  ctx.fillRect(bed.x, bed.y, bed.w, bed.h);
  ctx.strokeStyle = 'rgba(74, 52, 22, 0.5)';
  ctx.lineWidth = 5;
  ctx.strokeRect(bed.x + 2.5, bed.y + 2.5, bed.w - 5, bed.h - 5);
}

function drawTiles(t) {
  const p = pressureAt(t);
  const sand = clamp((t - SAND_AT) / SAND_DUR, 0, 1);
  const sheen = clamp((t - SHEEN_AT) / SHEEN_DUR, 0, 1);
  const gap = 1.15 - 0.78 * p - 0.12 * sand;
  const tw = (bed.w - 20) / COLS;
  const th = (bed.h - 20) / ROWS;
  for (const tl of tiles) {
    const col = sheen >= 1 ? tl.c2 : sand > 0 ? tl.c1 : tl.c0;
    if (t >= tl.arrive) {
      ctx.fillStyle = col;
      ctx.fillRect(tl.gx + gap / 2, tl.gy + gap / 2, tw - gap, th - gap);
      ctx.strokeStyle = tl.grain;
      ctx.lineWidth = 1;
      const dx = Math.cos(tl.ga) * tw * 0.38;
      const dy = Math.sin(tl.ga) * th * 0.38;
      const cx = tl.gx + tw / 2;
      const cy = tl.gy + th / 2;
      ctx.beginPath();
      ctx.moveTo(cx - dx, cy - dy);
      ctx.lineTo(cx + dx, cy + dy);
      ctx.moveTo(cx - dx * 0.5 + 1.5, cy - dy * 0.5 + 2.4);
      ctx.lineTo(cx + dx * 0.5 + 1.5, cy + dy * 0.5 + 2.4);
      ctx.stroke();
    } else {
      let x = tl.sx;
      let y = tl.sy;
      let rot = tl.srot;
      if (t > tl.start) {
        const e = easeIO((t - tl.start) / LAY_DUR);
        x = lerp(tl.sx, tl.gx, e);
        y = lerp(tl.sy, tl.gy, e) - Math.sin(Math.PI * e) * FLIGHT_ARC;
        rot = tl.srot * (1 - e);
      }
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = col;
      ctx.fillRect(-tw / 2, -th / 2, tw - 1.2, th - 1.2);
      ctx.strokeStyle = tl.grain;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-tw * 0.32, 0);
      ctx.lineTo(tw * 0.32, 0);
      ctx.stroke();
      ctx.restore();
    }
  }
}

function drawPress(t, p) {
  let lift;
  if (t < DESCEND_AT) lift = 1;
  else if (t < DESCEND_AT + DESCEND_DUR) lift = 1 - easeIO((t - DESCEND_AT) / DESCEND_DUR);
  else if (t < LIFT_AT) lift = 0;
  else if (t < LIFT_AT + LIFT_DUR) lift = easeIO((t - LIFT_AT) / LIFT_DUR);
  else return;
  const rise = lift * H * 0.36;
  const beamH = 24;
  const caulH = 28;
  const shaftLen = 72;
  const caulY = bed.y + 10 - caulH - rise;
  const beamY = caulY - shaftLen - beamH;
  const shaftX = [bed.x + bed.w * 0.24, bed.x + bed.w * 0.76];

  for (const sx of shaftX) {
    const top = beamY + beamH;
    ctx.fillStyle = '#565d67';
    ctx.fillRect(sx - 9, top, 18, caulY - top);
    ctx.save();
    ctx.beginPath();
    ctx.rect(sx - 9, top, 18, caulY - top);
    ctx.clip();
    ctx.strokeStyle = 'rgba(28, 32, 38, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    const offT = rise % 9;
    for (let yy = top - 14 + offT; yy < caulY + 14; yy += 9) {
      ctx.moveTo(sx - 11, yy + 9);
      ctx.lineTo(sx + 11, yy - 9);
    }
    ctx.stroke();
    ctx.restore();
  }
  // The caul spans the whole recess so the bed's inner shadow never peeks out beside it.
  ctx.fillStyle = '#9a6d3c';
  ctx.beginPath();
  ctx.roundRect(bed.x - 2, caulY, bed.w + 4, caulH, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 240, 214, 0.4)';
  ctx.fillRect(bed.x - 2, caulY + 1, bed.w + 4, 2);
  ctx.fillStyle = 'rgba(52, 34, 14, 0.55)';
  ctx.fillRect(bed.x - 2, caulY + caulH - 3, bed.w + 4, 3);
  ctx.fillStyle = '#3f3b35';
  for (const sx of shaftX) {
    ctx.beginPath();
    ctx.arc(sx, caulY + caulH / 2, 8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#3d434d';
  ctx.beginPath();
  ctx.roundRect(bed.x - 46, beamY, bed.w + 92, beamH, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(bed.x - 46, beamY + 1, bed.w + 92, 3);
  ctx.fillStyle = '#22262d';
  for (const bx of [bed.x - 30, bed.x + bed.w + 30]) {
    ctx.beginPath();
    ctx.arc(bx, beamY + beamH / 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // pressure gauge on the beam
  const gx = bed.x + bed.w / 2;
  const gy = beamY + beamH / 2;
  ctx.fillStyle = '#171a1f';
  ctx.beginPath();
  ctx.arc(gx, gy, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8d95a0';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(200, 208, 216, 0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= 4; i++) {
    const a = ((-90 + (i * 55 - 110)) * Math.PI) / 180;
    ctx.moveTo(gx + Math.sin(a) * 13, gy - Math.cos(a) * 13);
    ctx.lineTo(gx + Math.sin(a) * 17, gy - Math.cos(a) * 17);
  }
  ctx.stroke();
  const na = ((-110 + 220 * p) * Math.PI) / 180;
  ctx.strokeStyle = '#e8b64c';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.lineTo(gx + Math.sin(na) * 15, gy - Math.cos(na) * 15);
  ctx.stroke();
  ctx.fillStyle = '#e8b64c';
  ctx.beginPath();
  ctx.arc(gx, gy, 2.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawSanding(t) {
  if (t < SAND_AT || t >= SAND_AT + SAND_DUR) return;
  const q = (t - SAND_AT) / SAND_DUR;
  const pass = q < 0.5 ? 0 : 1;
  const e = easeIO(pass === 0 ? q * 2 : (q - 0.5) * 2);
  const y = pass === 0 ? bed.y + 74 : bed.y + bed.h - 96;
  const x = pass === 0 ? lerp(bed.x - 60, bed.x + bed.w + 40, e) : lerp(bed.x + bed.w + 40, bed.x - 60, e);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.24);
  ctx.fillStyle = '#8d949d';
  ctx.fillRect(-66, 14, 132, 16);
  ctx.fillStyle = '#a9854e';
  ctx.beginPath();
  ctx.roundRect(-70, -44, 140, 60, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(60, 40, 18, 0.35)';
  ctx.fillRect(-70, 8, 140, 6);
  ctx.fillStyle = '#5d4326';
  ctx.beginPath();
  ctx.roundRect(-16, -66, 32, 26, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(240, 244, 248, 0.55)';
  for (let i = 0; i < 26; i++) {
    ctx.fillRect(-64 + ((i * 53) % 126), 16 + ((i * 29) % 13), 1.6, 1.6);
  }
  ctx.restore();
}

function drawSheen(t) {
  const sheen = clamp((t - SHEEN_AT) / SHEEN_DUR, 0, 1);
  if (sheen <= 0) return;
  const ix = bed.x + 10;
  const iy = bed.y + 10;
  const iw = bed.w - 20;
  const ih = bed.h - 20;
  ctx.save();
  ctx.beginPath();
  ctx.rect(ix, iy, iw, ih);
  ctx.clip();
  const cx = ix + iw * (0.16 + 0.62 * easeOutC(sheen));
  const halfW = iw * 0.34;
  const g = ctx.createLinearGradient(cx - halfW, 0, cx + halfW, 0);
  g.addColorStop(0, 'rgba(255, 249, 234, 0)');
  g.addColorStop(0.5, `rgba(255, 249, 234, ${0.22 * sheen})`);
  g.addColorStop(1, 'rgba(255, 249, 234, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(ix, iy, iw, ih);
  ctx.restore();
  ctx.strokeStyle = `rgba(255, 248, 230, ${0.4 * sheen})`;
  ctx.lineWidth = 2;
  ctx.strokeRect(ix, iy, iw, ih);
}

let lastStage = '';
let lastLaid = '';
let lastPress = '';

function updateDom(t, p) {
  const sheen = clamp((t - SHEEN_AT) / SHEEN_DUR, 0, 1);
  const stage =
    t < DESCEND_AT ? 'Laying'
      : t < PRESS_AT ? 'Clamping'
        : t < LIFT_AT ? 'Pressing'
          : t < SAND_AT ? 'Lifting'
            : t < SHEEN_AT ? 'Sanding'
              : sheen < 1 ? 'Polishing' : 'Polished';
  let laid = 0;
  for (const a of arrivals) {
    if (a > t) break;
    laid++;
  }
  const laidTxt = `laid ${fmt(laid)} / ${fmt(N)}`;
  const pressTxt = `${(p * 6.5).toFixed(1)} bar`;
  if (stage !== lastStage) {
    stageEl.textContent = stage;
    lastStage = stage;
  }
  if (laidTxt !== lastLaid) {
    laidEl.textContent = laidTxt;
    lastLaid = laidTxt;
  }
  if (pressTxt !== lastPress) {
    pressEl.textContent = pressTxt;
    lastPress = pressTxt;
  }
}

function render(ms) {
  const t = (ms / 1000) % LOOP;
  const fade = t > HOLD_END ? Math.max(0, 1 - (t - HOLD_END) / FADE_DUR) : 1;
  const p = pressureAt(t);
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.drawImage(benchC, 0, 0, W, H);
  drawBed();
  drawTiles(t);
  drawPress(t, p);
  drawSanding(t);
  drawSheen(t);
  ctx.restore();
  updateDom(t, p);
}

// The photograph: layered dunes, sampled once at grid resolution.
const photo = new Image();
photo.onload = () => {
  const c = document.createElement('canvas');
  c.width = COLS;
  c.height = ROWS;
  const g = c.getContext('2d');
  g.drawImage(photo, 0, 0, COLS, ROWS);
  let data;
  try {
    data = g.getImageData(0, 0, COLS, ROWS).data;
  } catch (err) {
    return;
  }
  tiles.forEach((tl, i) => {
    const o = i * 4;
    tl.lum = (0.2126 * data[o] + 0.7152 * data[o + 1] + 0.0722 * data[o + 2]) / 255;
  });
  assignTones();
  if (t0 >= 0) render(performance.now() - t0);
};
photo.src = '/assets/abstract-05.jpg';

layout();
let t0 = -1;
function frame(now) {
  render(now - t0);
  requestAnimationFrame(frame);
}
render(0);
document.fonts.ready.then(() => {
  t0 = performance.now();
  render(0);
  requestAnimationFrame(frame);
});
window.addEventListener('resize', () => {
  layout();
  render(t0 >= 0 ? performance.now() - t0 : 0);
});
