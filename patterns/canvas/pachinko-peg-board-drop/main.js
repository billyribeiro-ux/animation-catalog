/**
 * Pachinko peg board. Balls spawn at the top of a parlour board on a fixed rhythm and
 * fall through a staggered peg field under gravity, colliding with pegs, walls and slot
 * dividers with restitution and a small tangential jitter until a bin at the bottom
 * claims them. The bins accumulate a live histogram and clear themselves once the rail
 * fills. Physics runs in fixed 120 Hz substeps accumulated from the wall clock, so the
 * pacing survives the slow frame rate of a software-rendered gate. The board — frame,
 * pegs, dividers — is pre-rendered once per resize.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPAWN = 0.24;       // seconds between balls
const GRAV = 1700;        // px/s^2, at unit scale
const REST = 0.52;        // restitution on every bounce
const SUBSTEP = 1 / 120;  // seconds between physics substeps
const ROWS = 11;          // peg rows
const SLOTS = 9;          // bins at the bottom
const MAX_BALLS = 26;     // live balls at once
const RAIL_FILL = 54;     // landed balls before the bins reset
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const balls = Array.from({ length: MAX_BALLS }, () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0 }));
const pegs = [];
const pegRows = [];
const counts = new Array(SLOTS).fill(0);
const splashes = Array.from({ length: 12 }, () => ({ t0: -1, x: 0 }));
let splashPtr = 0;
let total = 0;
let lastSpawn = -1;
let spawned = 0;

let W = 1;
let H = 1;
let unit = 1;
let bx0 = 0;
let bx1 = 0;
let by0 = 0;
let by1 = 0;
let margin = 0;
let binX0 = 0;
let binW = 0;
let binTopY = 0;
let binFloorY = 0;
let ballR = 0;
let board = null;

const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.72, Math.min(1.25, Math.min(W / 1280, H / 720)));
  bx0 = W * 0.5;
  bx1 = W * 0.95;
  by0 = H * 0.06;
  by1 = H * 0.94;
  margin = 16 * unit;
  binX0 = bx0 + margin;
  binW = (bx1 - bx0 - margin * 2) / SLOTS;
  binTopY = by1 - 128 * unit;
  binFloorY = by1 - margin;
  ballR = 9 * unit;

  // peg field
  pegs.length = 0;
  pegRows.length = 0;
  const pegTop = by0 + 96 * unit;
  const pegBottom = binTopY - 34 * unit;
  const rowGap = (pegBottom - pegTop) / (ROWS - 1);
  const innerW = bx1 - bx0 - margin * 2;
  for (let r = 0; r < ROWS; r++) {
    const row = [];
    const count = r % 2 === 0 ? 8 : 7;
    const spacing = innerW / 8;
    const offset = r % 2 === 0 ? 0 : spacing / 2;
    for (let c = 0; c < count; c++) {
      const peg = { x: binX0 + offset + c * spacing, y: pegTop + r * rowGap, hitT: -1 };
      pegs.push(peg);
      row.push(peg);
    }
    pegRows.push(row);
  }

  buildBoard();
  for (const b of balls) b.on = false;
}

function buildBoard() {
  board = document.createElement('canvas');
  board.width = Math.round(W * DPR);
  board.height = Math.round(H * DPR);
  const g = board.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);

  // panel
  g.fillStyle = '#f8f2e2';
  g.beginPath();
  g.roundRect(bx0, by0, bx1 - bx0, by1 - by0, 14 * unit);
  g.fill();
  g.strokeStyle = '#2a241c';
  g.lineWidth = 2;
  g.stroke();

  // board header
  g.fillStyle = '#a59272';
  g.font = '600 ' + Math.round(10 * unit) + 'px "Inter Var"';
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.letterSpacing = '3px';
  g.fillText('PARLOUR No. 9 · BALL RAIL', (bx0 + bx1) / 2, by0 + 30 * unit);
  g.letterSpacing = '0px';

  // funnel lips under the header
  g.strokeStyle = '#3a3428';
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(binX0 + 10, by0 + 44 * unit);
  g.lineTo((bx0 + bx1) / 2 - 40 * unit, by0 + 66 * unit);
  g.moveTo(bx1 - margin - 10, by0 + 44 * unit);
  g.lineTo((bx0 + bx1) / 2 + 40 * unit, by0 + 66 * unit);
  g.stroke();

  // pegs
  for (const peg of pegs) {
    g.beginPath();
    g.arc(peg.x, peg.y, 4.5 * unit, 0, Math.PI * 2);
    g.fillStyle = '#3a3428';
    g.fill();
    g.beginPath();
    g.arc(peg.x - 1.2 * unit, peg.y - 1.2 * unit, 1.4 * unit, 0, Math.PI * 2);
    g.fillStyle = 'rgba(255, 250, 240, 0.8)';
    g.fill();
  }

  // slot dividers and floor
  g.strokeStyle = '#3a3428';
  g.lineWidth = 2;
  for (let s = 0; s <= SLOTS; s++) {
    const x = binX0 + s * binW;
    g.beginPath();
    g.moveTo(x, binTopY);
    g.lineTo(x, binFloorY);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(binX0, binFloorY);
  g.lineTo(binX0 + SLOTS * binW, binFloorY);
  g.stroke();
  // brass cap on the centre bin
  g.fillStyle = '#c9a45e';
  g.fillRect(binX0 + (SLOTS / 2) * binW - 9, binTopY - 5, 18, 4);
}

function spawn(t) {
  const k = Math.floor(t / SPAWN);
  if (k === lastSpawn) return;
  lastSpawn = k;
  spawned++;
  for (const b of balls) {
    if (b.on) continue;
    b.on = true;
    b.x = binX0 + (bx1 - bx0 - margin * 2) * (0.2 + 0.6 * hash(k * 1.37 + 9));
    b.y = by0 + 72 * unit;
    b.vx = (hash(k * 2.11 + 4) - 0.5) * 60;
    b.vy = 60;
    return;
  }
}

function collidePegs(b, index, t) {
  const rowFloat = (b.y - (by0 + 96 * unit)) / ((binTopY - 34 * unit - (by0 + 96 * unit)) / (ROWS - 1));
  const r0 = Math.max(0, Math.floor(rowFloat) - 1);
  const r1 = Math.min(ROWS - 1, Math.ceil(rowFloat) + 1);
  for (let r = r0; r <= r1; r++) {
    for (const peg of pegRows[r]) {
      const dx = b.x - peg.x;
      const dy = b.y - peg.y;
      const d2 = dx * dx + dy * dy;
      const rr = ballR + 4.5 * unit;
      if (d2 >= rr * rr || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const ny = dy / d;
      b.x = peg.x + nx * rr;
      b.y = peg.y + ny * rr;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        b.vx -= (1 + REST) * vn * nx;
        b.vy -= (1 + REST) * vn * ny;
        b.vx += (hash(index * 7.3 + peg.y + Math.floor(t * 50)) - 0.5) * 40;
        peg.hitT = t;
      }
    }
  }
}

function step(dt, t) {
  for (let i = 0; i < balls.length; i++) {
    const b = balls[i];
    if (!b.on) continue;
    b.vy += GRAV * unit * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    // side walls
    if (b.x - ballR < binX0) {
      b.x = binX0 + ballR;
      b.vx = Math.abs(b.vx) * REST;
    }
    if (b.x + ballR > binX0 + SLOTS * binW) {
      b.x = binX0 + SLOTS * binW - ballR;
      b.vx = -Math.abs(b.vx) * REST;
    }

    collidePegs(b, i, t);

    // slot dividers once below the bin tops
    if (b.y > binTopY - ballR) {
      const s = Math.max(0, Math.min(SLOTS - 1, Math.floor((b.x - binX0) / binW)));
      const left = binX0 + s * binW;
      const right = left + binW;
      if (b.x - ballR < left + 1) {
        b.x = left + 1 + ballR;
        b.vx = Math.abs(b.vx) * REST;
      }
      if (b.x + ballR > right - 1) {
        b.x = right - 1 - ballR;
        b.vx = -Math.abs(b.vx) * REST;
      }
    }

    // landed
    if (b.y > binFloorY - ballR - 1) {
      b.on = false;
      const s = Math.max(0, Math.min(SLOTS - 1, Math.floor((b.x - binX0) / binW)));
      counts[s]++;
      total++;
      const splash = splashes[splashPtr % splashes.length];
      splashPtr++;
      splash.t0 = t;
      splash.x = b.x;
      if (total >= RAIL_FILL) {
        counts.fill(0);
        total = 0;
      }
    }
  }
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(board, 0, 0, W, H);

  // peg hit ripples
  for (const peg of pegs) {
    if (peg.hitT < 0) continue;
    const p = (t - peg.hitT) / 0.6;
    if (p < 0 || p > 1) continue;
    ctx.strokeStyle = 'rgba(200, 69, 44, ' + ((1 - p) * 0.6).toFixed(3) + ')';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(peg.x, peg.y, (6 + p * 18) * unit, 0, Math.PI * 2);
    ctx.stroke();
  }

  // balls
  for (const b of balls) {
    if (!b.on) continue;
    // motion streak
    ctx.strokeStyle = 'rgba(200, 69, 44, 0.35)';
    ctx.lineWidth = ballR * 1.3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(b.x - b.vx * 0.045, b.y - b.vy * 0.045);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(b.x, b.y, ballR, 0, Math.PI * 2);
    ctx.fillStyle = '#c8452c';
    ctx.fill();
    ctx.strokeStyle = '#6e2a1c';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(b.x - ballR * 0.35, b.y - ballR * 0.35, ballR * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fill();
  }

  // bins: bars, counts, splashes
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  for (let s = 0; s < SLOTS; s++) {
    const x0 = binX0 + s * binW;
    const barW = binW - 10;
    const maxH = binFloorY - binTopY - 12 * unit;
    const h = Math.min(maxH, counts[s] * 9 * unit);
    if (h > 0) {
      ctx.fillStyle = 'rgba(200, 69, 44, 0.88)';
      ctx.fillRect(x0 + 5, binFloorY - h, barW, h);
    }
    ctx.font = '600 ' + Math.round(11 * unit) + 'px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#2a241c';
    ctx.fillText(String(counts[s]), x0 + binW / 2, binFloorY - h - 6);
  }
  for (const splash of splashes) {
    if (splash.t0 < 0) continue;
    const p = (t - splash.t0) / 0.7;
    if (p < 0 || p > 1) continue;
    ctx.strokeStyle = 'rgba(200, 69, 44, ' + ((1 - p) * 0.6).toFixed(3) + ')';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(splash.x, binFloorY - 4, (4 + p * 16) * unit, Math.PI, Math.PI * 2);
    ctx.stroke();
  }

  // rail totals readout
  ctx.textAlign = 'right';
  ctx.font = '600 ' + Math.round(12 * unit) + 'px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#a59272';
  ctx.fillText('RAILED ' + String(total).padStart(2, '0') + ' / ' + RAIL_FILL, bx1, by0 + 16 * unit);
}

let last = null;
let acc = 0;
function frame(nowMs) {
  if (last === null) last = nowMs;
  let dt = Math.min(0.12, (nowMs - last) / 1000);
  last = nowMs;
  const t = nowMs / 1000;
  spawn(t);
  acc += dt;
  while (acc >= SUBSTEP) {
    step(SUBSTEP, t);
    acc -= SUBSTEP;
  }
  render(t);
  requestAnimationFrame(frame);
}

layout();
Promise.race([
  Promise.all([
    document.fonts.load('600 11px ui-monospace, Menlo, monospace'),
    document.fonts.load('600 10px "Inter Var"'),
  ]),
  new Promise((resolve) => setTimeout(resolve, 900)),
]).then(() => {
  layout();
  requestAnimationFrame(frame);
});
