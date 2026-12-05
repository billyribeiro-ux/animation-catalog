/**
 * Cross-stitch letters. The word is rasterised once to a coarse weave grid; a first pass
 * lays every rising half-stitch row by row across the hoop, a second pass comes back and
 * closes each X. The needle travels between stitches with its thread, the counter ticks,
 * and after a hold the piece fades and starts again. Completed stitches accumulate on a
 * persistent layer, so each frame only draws the new ones.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'sew';
const STITCH_MS = 40;   // ms per half-stitch; each X is two
const HOLD_MS = 2300;   // the finished piece hangs before it fades
const FADE_MS = 900;
const WARMUP_MS = 1500; // stitches already placed when the page opens
const THREAD = '#2d4a8a';
const CLOTH = '#f8f1e0';
const WOOD_A = '#a97a4a';
const WOOD_B = '#77502a';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');
const passEl = document.querySelector('[data-pass]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 2;
let H = 2;
let CX = 0;
let CY = 0;
let R = 10;
let CELL = 8;
let gridCx = 24;
let gridCy = 12;

// Rasterise the word to a weave grid.
let cells = [];
function rasterise() {
  const gc = document.createElement('canvas');
  gc.width = 48;
  gc.height = 24;
  const g = gc.getContext('2d', { willReadFrequently: true });
  g.font = '700 15px "Mona Sans Var"';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(WORD, 24, 13);
  const data = g.getImageData(0, 0, 48, 24).data;
  cells = [];
  for (let y = 0; y < 24; y++) {
    for (let x = 0; x < 48; x++) {
      if (data[(y * 48 + x) * 4 + 3] > 120) cells.push([x, y]);
    }
  }
}

// Stitch order: pass 1 lays "/" row by row top-down, pass 2 closes each X bottom-up.
let ORDER = [];
function buildOrder() {
  const rows = [...new Set(cells.map((c) => c[1]))].sort((a, b) => a - b);
  ORDER = [];
  for (const r of rows) {
    for (const c of cells.filter((cc) => cc[1] === r).sort((a, b) => a[0] - b[0])) {
      ORDER.push({ x: c[0], y: c[1], diag: 0 });
    }
  }
  for (let i = rows.length - 1; i >= 0; i--) {
    for (const c of cells.filter((cc) => cc[1] === rows[i]).sort((a, b) => b[0] - a[0])) {
      ORDER.push({ x: c[0], y: c[1], diag: 1 });
    }
  }
}

const fabric = document.createElement('canvas');
const stitchLayer = document.createElement('canvas');
const fctx = fabric.getContext('2d');
const sctx = stitchLayer.getContext('2d');
let drawn = 0;
let shownCount = -1;
let needleX = 0;
let needleY = 0;
let needleAng = 0;

function drawFabric() {
  const g = fctx;
  g.clearRect(0, 0, W, H);
  g.fillStyle = 'rgba(43, 32, 18, 0.16)';
  g.beginPath();
  g.ellipse(CX + R * 0.06, CY + R * 0.16, R * 1.06, R * 1.02, 0, 0, Math.PI * 2);
  g.fill();
  g.save();
  g.beginPath();
  g.arc(CX, CY, R * 0.94, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = CLOTH;
  g.fillRect(CX - R, CY - R, R * 2, R * 2);
  g.strokeStyle = 'rgba(90, 74, 48, 0.10)';
  g.lineWidth = 1;
  const step = Math.max(4, CELL);
  g.beginPath();
  for (let x = CX - R; x <= CX + R; x += step) {
    g.moveTo(x, CY - R);
    g.lineTo(x, CY + R);
  }
  for (let y = CY - R; y <= CY + R; y += step) {
    g.moveTo(CX - R, y);
    g.lineTo(CX + R, y);
  }
  g.stroke();
  const shade = g.createRadialGradient(CX, CY, R * 0.78, CX, CY, R * 0.94);
  shade.addColorStop(0, 'rgba(70, 55, 30, 0)');
  shade.addColorStop(1, 'rgba(70, 55, 30, 0.28)');
  g.fillStyle = shade;
  g.fillRect(CX - R, CY - R, R * 2, R * 2);
  g.restore();
  const wood = g.createLinearGradient(CX - R, CY - R, CX + R, CY + R);
  wood.addColorStop(0, WOOD_A);
  wood.addColorStop(1, WOOD_B);
  g.strokeStyle = wood;
  g.lineWidth = R * 0.09;
  g.beginPath();
  g.arc(CX, CY, R - g.lineWidth / 2, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = 'rgba(255, 245, 225, 0.25)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(CX, CY, R - R * 0.09 + 1, Math.PI * 0.9, Math.PI * 1.9);
  g.stroke();
  g.save();
  g.translate(CX, CY - R);
  g.fillStyle = '#b9bec6';
  g.beginPath();
  g.roundRect(-16, -26, 32, 18, 4);
  g.fill();
  g.fillStyle = '#8f959e';
  g.beginPath();
  g.roundRect(-7, -34, 14, 10, 3);
  g.fill();
  g.fillStyle = '#6d727a';
  g.beginPath();
  g.arc(0, -29, 3.2, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function toPx(s) {
  return [CX + (s.x - gridCx) * CELL, CY + (s.y - gridCy) * CELL];
}

function drawOne(idx) {
  const s = ORDER[idx];
  const [px, py] = toPx(s);
  const g = sctx;
  g.strokeStyle = THREAD;
  g.lineWidth = Math.max(2, CELL * 0.3);
  g.lineCap = 'round';
  g.beginPath();
  if (s.diag === 0) {
    g.moveTo(px + CELL * 0.1, py + CELL * 0.1);
    g.lineTo(px + CELL * 0.9, py + CELL * 0.9);
  } else {
    g.moveTo(px + CELL * 0.9, py + CELL * 0.1);
    g.lineTo(px + CELL * 0.1, py + CELL * 0.9);
  }
  g.stroke();
}

function redrawStitches() {
  sctx.clearRect(0, 0, W, H);
  for (let i = 0; i < drawn; i++) drawOne(i);
}

function layout() {
  W = Math.max(2, hero.clientWidth);
  H = Math.max(2, hero.clientHeight);
  for (const c of [canvas, fabric, stitchLayer]) {
    c.width = Math.round(W * DPR);
    c.height = Math.round(H * DPR);
  }
  for (const c of [ctx, fctx, sctx]) c.setTransform(DPR, 0, 0, DPR, 0, 0);
  const wide = W >= 900;
  CX = wide ? W * 0.64 : W * 0.5;
  CY = wide ? H * 0.52 : H * 0.62;
  R = Math.min(W, H) * 0.36;
  let minX = 48;
  let maxX = 0;
  let minY = 24;
  let maxY = 0;
  for (const [x, y] of cells) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const gw = maxX - minX + 1;
  const gh = maxY - minY + 1;
  gridCx = (minX + maxX + 1) / 2;
  gridCy = (minY + maxY + 1) / 2;
  const inner = R * 2 * 0.62;
  CELL = Math.min(inner / gw, inner / gh, 14);
  drawFabric();
  redrawStitches();
}

function drawNeedle(alpha) {
  const g = ctx;
  g.save();
  g.globalAlpha = alpha;
  // shadow on the cloth
  g.fillStyle = 'rgba(40, 28, 12, 0.18)';
  g.beginPath();
  g.ellipse(needleX + 3, needleY + CELL * 0.9, 22, 5, 0, 0, Math.PI * 2);
  g.fill();
  // thread from the needle eye to the last placed stitch
  const ex = needleX + Math.cos(needleAng) * -20;
  const ey = needleY + Math.sin(needleAng) * -20;
  g.strokeStyle = THREAD;
  g.globalAlpha = alpha * 0.85;
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(ex, ey);
  g.quadraticCurveTo((ex + needleX) / 2, (ey + needleY) / 2 + 12, needleX, needleY);
  g.stroke();
  g.globalAlpha = alpha;
  // the needle itself
  g.translate(needleX, needleY);
  g.rotate(needleAng);
  g.strokeStyle = '#878e98';
  g.lineWidth = 4;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-26, 0);
  g.lineTo(26, 0);
  g.stroke();
  g.strokeStyle = '#e6eaf0';
  g.lineWidth = 2.2;
  g.beginPath();
  g.moveTo(-24, 0);
  g.lineTo(24, 0);
  g.stroke();
  g.fillStyle = CLOTH;
  g.beginPath();
  g.arc(-20, 0, 2.4, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#878e98';
  g.lineWidth = 1;
  g.stroke();
  g.restore();
}

function init() {
  rasterise();
  buildOrder();
  layout();
}
let started = false;
document.fonts.load('700 15px "Mona Sans Var"').then(() => {
  if (!started) {
    started = true;
    init();
  }
});
new ResizeObserver(() => {
  if (started) layout();
}).observe(hero);

const pad3 = (n) => String(n).padStart(3, '0');

let lastT = performance.now();
function frame(now) {
  if (!started) {
    requestAnimationFrame(frame);
    return;
  }
  const total = ORDER.length;
  const build = total * STITCH_MS;
  const cycle = build + HOLD_MS + FADE_MS;
  const e = ((now + WARMUP_MS) % cycle + cycle) % cycle;
  let alpha = 1;
  if (e < build) {
    const p = e / STITCH_MS;
    const target = Math.min(total, Math.floor(p));
    if (target < drawn) {
      sctx.clearRect(0, 0, W, H);
      drawn = 0;
    }
    while (drawn < target) {
      drawOne(drawn);
      drawn++;
    }
    const a = ORDER[Math.max(0, drawn - 1)];
    const b = ORDER[Math.min(total - 1, drawn)];
    const k = p - Math.floor(p);
    const ease = k * k * (3 - 2 * k);
    const [ax, ay] = toPx(a);
    const [bx, by] = toPx(b);
    needleX = ax + (bx - ax) * ease;
    needleY = ay + (by - ay) * ease - Math.sin(Math.PI * ease) * CELL * 1.1;
    needleAng = Math.atan2(by - ay, bx - ax) - 0.55;
  } else {
    const parkX = CX + R * 0.62;
    const parkY = CY - R * 0.62;
    needleX += (parkX - needleX) * 0.06;
    needleY += (parkY - needleY) * 0.06;
    if (e < build + HOLD_MS) {
      alpha = 1;
    } else {
      alpha = Math.max(0, 1 - (e - build - HOLD_MS) / FADE_MS);
    }
  }
  if (drawn !== shownCount) {
    shownCount = drawn;
    countEl.textContent = pad3(drawn) + ' / ' + pad3(total);
    passEl.textContent = drawn < cells.length ? '1 of 2' : '2 of 2';
  }
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(fabric, 0, 0, W, H);
  if (alpha < 1) {
    ctx.globalAlpha = alpha;
    ctx.drawImage(stitchLayer, 0, 0, W, H);
    ctx.globalAlpha = 1;
  } else {
    ctx.drawImage(stitchLayer, 0, 0, W, H);
  }
  if (alpha > 0.02) drawNeedle(alpha);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
