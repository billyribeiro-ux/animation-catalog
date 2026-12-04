/**
 * Zoetrope wheel. Twelve hand-drawn phases of a galloping silhouette are arranged around a
 * disc; the disc spins so the cells stream past a fixed viewing bracket and the horse
 * animates frame-by-frame, exactly as the drum did. The horse is procedural: an ellipse body,
 * a neck, a tail and four two-segment legs driven by phase-shifted swings.
 */

const TAU = Math.PI * 2;

// --- Tunables ---------------------------------------------------------------------------------
const CELLS = 12;           // frames around the disc
const RPS = 0.3;            // disc revolutions per second
const DISC_R = 0.36;        // disc radius, share of the smaller viewport side
const CENTER = [0.63, 0.52];// disc centre, viewport fractions
const CELL_R = 0.6;         // cell ring radius, share of disc radius
const CELL_W = 0.46;        // cell width, share of disc radius
const CELL_H = 0.26;        // cell height, share of disc radius
const HORSE = 0.17;         // horse body length, share of disc radius
const BG = '#151009';
const DISC = '#221809';
const CELL_BG = '#e9dcbd';
const INK = '#1a1207';
const BRASS = '#c9a25a';
const BRASS_DIM = 'rgba(201, 162, 90, 0.4)';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const frameOut = document.querySelector('[data-frame]');
const fpsOut = document.querySelector('[data-fps]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const LEGS = [
  [0.28, 0, 1],
  [0.18, 0.7, 1],
  [-0.26, Math.PI, -1],
  [-0.16, Math.PI + 0.7, -1],
];
const SECTOR = TAU / CELLS;

let W = 1;
let H = 1;
let lastFrame = -1;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function drawHorse(g, ph, s) {
  const pitch = Math.sin(ph * TAU) * 0.1;
  const bob = Math.sin(ph * TAU * 2 + 1.2) * 0.05 * s;
  g.save();
  g.rotate(pitch);
  g.translate(0, bob);
  g.fillStyle = INK;
  g.strokeStyle = INK;
  g.lineCap = 'round';
  g.beginPath();
  g.ellipse(0, 0, 0.5 * s, 0.16 * s, 0, 0, TAU);
  g.fill();
  g.lineWidth = 0.13 * s;
  g.beginPath();
  g.moveTo(0.34 * s, -0.08 * s);
  g.quadraticCurveTo(0.56 * s, -0.34 * s, 0.72 * s, -0.4 * s);
  g.stroke();
  g.lineWidth = 0.1 * s;
  g.beginPath();
  g.moveTo(0.72 * s, -0.4 * s);
  g.lineTo(0.9 * s, -0.3 * s);
  g.stroke();
  g.lineWidth = 0.06 * s;
  g.beginPath();
  g.moveTo(-0.48 * s, -0.05 * s);
  g.quadraticCurveTo(-0.66 * s, -0.18 * s + Math.sin(ph * TAU) * 0.05 * s, -0.78 * s, -0.02 * s);
  g.stroke();
  g.lineWidth = 0.075 * s;
  for (let i = 0; i < LEGS.length; i++) {
    const hipX = LEGS[i][0] * s;
    const off = LEGS[i][1];
    const dir = LEGS[i][2];
    const swing = Math.sin(ph * TAU + off);
    const aU = swing * 0.95 * dir;
    const hipY = 0.08 * s;
    const kx = hipX + Math.sin(aU) * 0.34 * s;
    const ky = hipY + Math.cos(aU) * 0.34 * s;
    const aL = aU * 1.4 + dir * 0.3 * (swing < 0 ? 1 : 0.4);
    const fx = kx + Math.sin(aL) * 0.3 * s;
    const fy = ky + Math.cos(aL) * 0.3 * s;
    g.beginPath();
    g.moveTo(hipX, hipY);
    g.lineTo(kx, ky);
    g.lineTo(fx, fy);
    g.stroke();
  }
  g.restore();
}

function cellPath(g, cw, ch) {
  g.beginPath();
  g.rect(-cw / 2, -ch / 2, cw, ch);
}

function frame(nowMs) {
  const t = nowMs / 1000;
  ctx.clearRect(0, 0, W, H);

  const cx = W * CENTER[0];
  const cy = H * CENTER[1];
  const R0 = DISC_R * Math.min(W, H);
  const ang = t * TAU * RPS;

  ctx.save();
  ctx.translate(cx, cy);

  ctx.beginPath();
  ctx.arc(0, 0, R0 + 10, 0, TAU);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, R0, 0, TAU);
  ctx.fillStyle = DISC;
  ctx.fill();

  ctx.rotate(ang);

  ctx.beginPath();
  ctx.arc(0, 0, R0 * 0.97, 0, TAU);
  ctx.strokeStyle = BRASS_DIM;
  ctx.lineWidth = Math.max(2, R0 * 0.02);
  ctx.stroke();

  for (let k = 0; k < CELLS; k++) {
    ctx.save();
    ctx.rotate((k + 0.5) * SECTOR);
    ctx.fillStyle = BG;
    ctx.fillRect(R0 * 0.9, -R0 * 0.012, R0 * 0.085, R0 * 0.024);
    ctx.restore();
  }

  const cw = R0 * CELL_W;
  const ch = R0 * CELL_H;
  for (let k = 0; k < CELLS; k++) {
    ctx.save();
    ctx.rotate(k * SECTOR);
    ctx.translate(R0 * CELL_R, 0);
    ctx.rotate(Math.PI / 2);
    cellPath(ctx, cw, ch);
    ctx.fillStyle = CELL_BG;
    ctx.fill();
    ctx.save();
    cellPath(ctx, cw, ch);
    ctx.clip();
    drawHorse(ctx, k / CELLS, R0 * HORSE);
    ctx.restore();
    cellPath(ctx, cw, ch);
    ctx.strokeStyle = 'rgba(26, 18, 7, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  ctx.strokeStyle = 'rgba(201, 162, 90, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let k = 0; k < CELLS; k++) {
    const a = (k + 0.5) * SECTOR;
    ctx.moveTo(Math.cos(a) * R0 * 0.16, Math.sin(a) * R0 * 0.16);
    ctx.lineTo(Math.cos(a) * R0 * 0.44, Math.sin(a) * R0 * 0.44);
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, R0 * 0.16, 0, TAU);
  ctx.fillStyle = '#2a1d0b';
  ctx.fill();
  ctx.strokeStyle = BRASS_DIM;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, R0 * 0.055, 0, TAU);
  ctx.fillStyle = BRASS;
  ctx.fill();

  ctx.restore();

  // Stationary viewing bracket at the top of the wheel, plus the cell it currently frames.
  const atWindow = ((Math.round((-Math.PI / 2 - ang) / SECTOR) % CELLS) + CELLS) % CELLS;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(ang + atWindow * SECTOR);
  ctx.translate(R0 * CELL_R, 0);
  ctx.rotate(Math.PI / 2);
  cellPath(ctx, cw, ch);
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();

  const mx = cx;
  const my = cy - R0;
  ctx.fillStyle = BRASS;
  ctx.fillRect(mx - 16, my - 28, 32, 12);
  ctx.beginPath();
  ctx.moveTo(mx - 9, my - 16);
  ctx.lineTo(mx + 9, my - 16);
  ctx.lineTo(mx, my - 3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = BG;
  ctx.fillRect(mx - 12, my - 25, 4, 4);
  ctx.fillRect(mx + 8, my - 25, 4, 4);

  if (atWindow !== lastFrame) {
    lastFrame = atWindow;
    frameOut.textContent = String(atWindow + 1).padStart(2, '0');
  }
  if (fpsOut.textContent === '') fpsOut.textContent = (CELLS * RPS).toFixed(1);

  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
