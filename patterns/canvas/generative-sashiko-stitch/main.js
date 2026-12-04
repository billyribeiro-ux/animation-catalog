/**
 * Sashiko. Chalk guides first, then white running stitches sew themselves along
 * them, band by band, each band a traditional geometric pattern. The needle, its
 * slack thread and the finished cloth are all read off one clock value, so the
 * page loops cleanly: sew, rest under a sheen, fade, sew again.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CELL = 46;           // px grid cell of the patterns, at a 720px-tall hero
const STITCH = 24;         // px length of one running stitch
const GAP = 13;            // px gap between running stitches
const BUILD = 7.4;         // seconds to sew the whole cloth
const HOLD = 2.6;          // seconds the finished cloth rests under the sheen
const FADE = 0.9;          // seconds of fade before the cloth is sewn again
const SEED = 11;
const THREAD = '#ece5d2';
const THREAD_DIM = '#d8cfb6';
const CHALK = 'rgba(236, 229, 210, 0.14)';
const CLOTH = '#26325e';
// ---------------------------------------------------------------------------------------------

const LOOP = BUILD + HOLD + FADE;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let stitchLen = STITCH;
let gapLen = GAP;
let stitches = []; // flat [x1, y1, x2, y2, ...]
let guides = null;
let texture = null;
let sheen = null;
let sheenW = 1;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- Traditional patterns: each returns polylines over one band -------------------------------
function patternGrid(x0, y0, w, h, c) {
  const lines = [];
  for (let x = x0 + c; x < x0 + w - 1; x += c) lines.push([[x, y0], [x, y0 + h]]);
  for (let y = y0 + c; y < y0 + h - 1; y += c) lines.push([[x0, y], [x0 + w, y]]);
  return lines;
}

function patternCrosses(x0, y0, w, h, c) {
  const lines = [];
  let row = 0;
  for (let y = y0; y < y0 + h - 1; y += c, row++) {
    const ly = y + (row % 2) * c * 0.5;
    if (ly <= y0 + h) lines.push([[x0, ly], [x0 + w, ly]]);
  }
  for (let x = x0 + c; x < x0 + w - 1; x += c) lines.push([[x, y0], [x, y0 + h]]);
  return lines;
}

function patternDiamonds(x0, y0, w, h, c) {
  const lines = [];
  const x1 = x0 + w;
  const y1 = y0 + h;
  const add = (pts) => {
    if (pts.length >= 2 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) > 3) {
      lines.push([pts[0], pts[pts.length - 1]]);
    }
  };
  for (let s = x0 + y0; s <= x1 + y1; s += c) {
    const pts = [];
    let px = s - y0;
    if (px >= x0 && px <= x1) pts.push([px, y0]);
    px = s - y1;
    if (px >= x0 && px <= x1) pts.push([px, y1]);
    let py = s - x0;
    if (py >= y0 && py <= y1) pts.push([x0, py]);
    py = s - x1;
    if (py >= y0 && py <= y1) pts.push([x1, py]);
    add(pts);
  }
  for (let s = x0 - y1; s <= x1 - y0; s += c) {
    const pts = [];
    let py = x0 - s;
    if (py >= y0 && py <= y1) pts.push([x0, py]);
    py = x1 - s;
    if (py >= y0 && py <= y1) pts.push([x1, py]);
    let px = s + y0;
    if (px >= x0 && px <= x1) pts.push([px, y0]);
    px = s + y1;
    if (px >= x0 && px <= x1) pts.push([px, y1]);
    add(pts);
  }
  return lines;
}

function patternWaves(x0, y0, w, h, c) {
  const lines = [];
  const baseY = y0 + h;
  const rows = Math.max(2, Math.floor(h / (c * 0.5)));
  for (let r = 1; r <= rows; r++) {
    const radius = c * 0.5 * r;
    const step = radius * 2;
    const shift = (r % 2) * radius;
    const samples = Math.max(8, Math.ceil((Math.PI * radius) / 9));
    for (let cx = x0 + shift - step; cx < x0 + w + step; cx += step) {
      const pts = [];
      for (let k = 0; k <= samples; k++) {
        const a = Math.PI + (Math.PI * k) / samples;
        pts.push([cx + Math.cos(a) * radius, baseY + Math.sin(a) * radius]);
      }
      lines.push(pts);
    }
  }
  return lines;
}

const PATTERNS = [patternGrid, patternWaves, patternDiamonds, patternCrosses];
// -----------------------------------------------------------------------------------------------

// Chop every polyline into running stitches of STITCH with a GAP between them.
function chopLine(pts, out, rand) {
  let px = pts[0][0];
  let py = pts[0][1];
  let idx = 1;
  let stitching = true;
  let left = stitchLen;
  let sx = px;
  let sy = py;
  const push = (ax, ay, bx, by) => {
    out.push(ax + (rand() - 0.5) * 2.2, ay + (rand() - 0.5) * 2.2, bx + (rand() - 0.5) * 2.2, by + (rand() - 0.5) * 2.2);
  };
  while (idx < pts.length) {
    const qx = pts[idx][0];
    const qy = pts[idx][1];
    let dx = qx - px;
    let dy = qy - py;
    let segLen = Math.hypot(dx, dy);
    while (segLen >= left && segLen > 0.001) {
      const t = left / segLen;
      const ex = px + dx * t;
      const ey = py + dy * t;
      if (stitching) push(sx, sy, ex, ey);
      px = ex;
      py = ey;
      dx = qx - ex;
      dy = qy - ey;
      segLen -= left;
      stitching = !stitching;
      left = stitching ? stitchLen : gapLen;
      sx = ex;
      sy = ey;
    }
    left -= segLen;
    px = qx;
    py = qy;
    idx += 1;
  }
  if (stitching && Math.hypot(px - sx, py - sy) > 3) push(sx, sy, px, py);
}

function buildCloth() {
  const rand = mulberry32(SEED);
  const bands = Math.max(3, Math.round(height / 168));
  const bandH = height / bands;
  const inset = Math.min(14, bandH * 0.12);
  guides = new Path2D();
  const flat = [];
  for (let b = 0; b < bands; b++) {
    const gen = PATTERNS[b % PATTERNS.length];
    for (const pts of gen(0, b * bandH + inset * 0.5, width, bandH - inset, cellValue())) {
      guides.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k < pts.length; k++) guides.lineTo(pts[k][0], pts[k][1]);
      chopLine(pts, flat, rand);
    }
  }
  stitches = flat;
}

function cellValue() {
  return Math.max(30, Math.round((height / 720) * 46));
}

function buildTexture() {
  texture = document.createElement('canvas');
  texture.width = Math.max(2, Math.round(width));
  texture.height = Math.max(2, Math.round(height));
  const g = texture.getContext('2d');
  g.fillStyle = CLOTH;
  g.fillRect(0, 0, texture.width, texture.height);
  const rand = mulberry32(SEED * 7 + 3);
  for (let y = 0; y < texture.height; y += 4) {
    g.fillStyle = y % 8 === 0 ? 'rgba(12, 18, 44, 0.35)' : 'rgba(255, 255, 255, 0.03)';
    g.fillRect(0, y, texture.width, 1);
  }
  for (let x = 0; x < texture.width; x += 4) {
    g.fillStyle = 'rgba(12, 18, 44, 0.2)';
    g.fillRect(x, 0, 1, texture.height);
  }
  for (let k = 0; k < 50; k++) {
    const bx = rand() * texture.width;
    const by = rand() * texture.height;
    const br = 14 + rand() * 70;
    const grad = g.createRadialGradient(bx, by, 0, bx, by, br);
    grad.addColorStop(0, 'rgba(10, 15, 38, 0.16)');
    grad.addColorStop(1, 'rgba(10, 15, 38, 0)');
    g.fillStyle = grad;
    g.fillRect(bx - br, by - br, br * 2, br * 2);
  }
  const vg = g.createRadialGradient(
    texture.width / 2, texture.height / 2, Math.min(texture.width, texture.height) * 0.35,
    texture.width / 2, texture.height / 2, Math.hypot(texture.width, texture.height) * 0.6
  );
  vg.addColorStop(0, 'rgba(9, 13, 32, 0)');
  vg.addColorStop(1, 'rgba(9, 13, 32, 0.55)');
  g.fillStyle = vg;
  g.fillRect(0, 0, texture.width, texture.height);
}

function buildSheen() {
  sheenW = Math.max(120, Math.round(width * 0.38));
  sheen = document.createElement('canvas');
  sheen.width = sheenW;
  sheen.height = 4;
  const g = sheen.getContext('2d');
  const grad = g.createLinearGradient(0, 0, sheenW, 0);
  grad.addColorStop(0, 'rgba(255, 240, 200, 0)');
  grad.addColorStop(0.5, 'rgba(255, 240, 200, 0.13)');
  grad.addColorStop(1, 'rgba(255, 240, 200, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, sheenW, 4);
}

function makeGlowSprite() {
  const sprite = document.createElement('canvas');
  sprite.width = 64;
  sprite.height = 64;
  const g = sprite.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 244, 214, 0.9)');
  grad.addColorStop(0.35, 'rgba(255, 244, 214, 0.28)');
  grad.addColorStop(1, 'rgba(255, 244, 214, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return sprite;
}
const needleGlow = makeGlowSprite();

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const unit = Math.max(0.75, Math.min(1.25, height / 720));
  stitchLen = STITCH * unit;
  gapLen = GAP * unit;
  buildCloth();
  buildTexture();
  buildSheen();
}

function render(t) {
  const tL = t % LOOP;
  const total = stitches.length / 4;
  const sewn = Math.min(total, (tL / BUILD) * total);
  const count = Math.floor(sewn);
  const frac = sewn - count;
  const fade = tL < BUILD + HOLD ? Math.min(1, tL / 0.35) : Math.max(0, 1 - (tL - BUILD - HOLD) / FADE);

  ctx.clearRect(0, 0, width, height);
  ctx.globalAlpha = fade;
  ctx.drawImage(texture, 0, 0, width, height);

  ctx.save();
  ctx.strokeStyle = CHALK;
  ctx.lineWidth = 1.2;
  ctx.setLineDash([6, 9]);
  ctx.stroke(guides);
  ctx.restore();

  ctx.globalAlpha = fade;
  ctx.strokeStyle = THREAD;
  ctx.lineWidth = Math.max(2.2, stitchLen * 0.14);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const k = i * 4;
    const x1 = stitches[k];
    const y1 = stitches[k + 1];
    const x2 = stitches[k + 2];
    const y2 = stitches[k + 3];
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(mx - (dy / len) * 1.1, my + (dx / len) * 1.1, x2, y2);
  }
  ctx.stroke();

  let nx = 0;
  let ny = 0;
  let angle = 0;
  if (count < total) {
    const k = count * 4;
    const x1 = stitches[k];
    const y1 = stitches[k + 1];
    const x2 = stitches[k + 2];
    const y2 = stitches[k + 3];
    nx = x1 + (x2 - x1) * frac;
    ny = y1 + (y2 - y1) * frac;
    angle = Math.atan2(y2 - y1, x2 - x1);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(nx, ny);
    ctx.stroke();

    if (count > 0) {
      const p = (count - 1) * 4;
      const px = stitches[p + 2];
      const py = stitches[p + 3];
      const d = Math.hypot(nx - px, ny - py);
      if (d > 6 && d < 160) {
        ctx.strokeStyle = THREAD_DIM;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(nx, ny);
        ctx.quadraticCurveTo((nx + px) / 2, (ny + py) / 2 + 13, px, py);
        ctx.stroke();
        ctx.strokeStyle = THREAD;
        ctx.lineWidth = Math.max(2.2, stitchLen * 0.14);
      }
    }
    ctx.globalAlpha = 0.55 * fade;
    ctx.drawImage(needleGlow, nx - 30, ny - 30, 60, 60);
    ctx.globalAlpha = fade;
    ctx.save();
    ctx.translate(nx, ny);
    ctx.rotate(angle);
    ctx.strokeStyle = '#cdd1da';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-2, 0);
    ctx.lineTo(-16, 0);
    ctx.stroke();
    ctx.fillStyle = '#8f96a3';
    ctx.beginPath();
    ctx.arc(-13.5, 0, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (tL > BUILD && tL < BUILD + HOLD) {
    const sweep = ((tL - BUILD) / HOLD) * (width + sheenW) - sheenW / 2;
    ctx.drawImage(sheen, sweep, 0, sheenW, height);
  }
  ctx.globalAlpha = 1;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
