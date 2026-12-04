/**
 * Velocity-tapered chalk on a blackboard.
 *
 * Every pointer segment is laid down as a soft binder line plus a run of grain dots
 * scattered across the segment's normal. The dot cloud's half-width is the current chalk
 * width, and that width tapers with pointer speed: hurry and the chalk pulls thin, slow
 * down and it goes broad and dusty, like pressing harder. Slow specks shed below the
 * stroke as settled dust; eraser smudges and crumbs are baked into the board once.
 */

const board = document.querySelector('[data-board]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

// --- Tunables ---------------------------------------------------------------------------------
const CHALK_MIN = 2.5; // thinnest stroke, laid down at speed
const CHALK_MAX = 16; // thickest stroke, laid down slowly
const TAPER_SPEED = 2.4; // px/ms of pointer speed at which the chalk runs thinnest
const WIDTH_SMOOTH = 0.35; // how quickly width glides toward the taper target
const GRAIN_STEP = 3; // px between grain clusters along a segment
const DUST_CHANCE = 0.07; // chance per cluster of shedding a static dust speck
// ---------------------------------------------------------------------------------------------

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = CHALK_MAX * 0.55;
let last = null;

function sizeCanvas() {
  const rect = board.getBoundingClientRect();
  const snapshot = document.createElement('canvas');
  snapshot.width = canvas.width;
  snapshot.height = canvas.height;
  if (snapshot.width > 0) snapshot.getContext('2d').drawImage(canvas, 0, 0);
  canvas.width = Math.max(1, Math.round(rect.width * DPR));
  canvas.height = Math.max(1, Math.round(rect.height * DPR));
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (snapshot.width > 0) {
    ctx.drawImage(snapshot, 0, 0, snapshot.width, snapshot.height, 0, 0, rect.width, rect.height);
  }
}

// Eraser smudges and crumbs so the board reads as used.
function seasonBoard() {
  const w = canvas.width / DPR;
  const h = canvas.height / DPR;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const start = Math.random() * Math.PI;
    ctx.beginPath();
    ctx.arc(Math.random() * w, h * 0.15 + Math.random() * h * 0.7, 40 + Math.random() * 90, start, start + Math.PI);
    ctx.strokeStyle = `rgba(238, 235, 224, ${(0.015 + Math.random() * 0.02).toFixed(3)})`;
    ctx.lineWidth = 30 + Math.random() * 50;
    ctx.stroke();
  }
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = `rgba(238, 235, 224, ${(0.04 + Math.random() * 0.08).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(Math.random() * w, Math.random() * h, 0.4 + Math.random() * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function stroke(x0, y0, x1, y1, dtMs) {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  if (dist < 0.5) return;
  const speed = dist / Math.max(dtMs, 1);
  const taper = Math.max(0, 1 - speed / TAPER_SPEED);
  const target = CHALK_MIN + (CHALK_MAX - CHALK_MIN) * taper;
  width += (target - width) * WIDTH_SMOOTH;

  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(238, 235, 224, 0.15)';
  ctx.lineWidth = Math.max(1, width * 0.5);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();

  const nx = -(y1 - y0) / dist;
  const ny = (x1 - x0) / dist;
  for (let s = 0; s < dist; s += GRAIN_STEP) {
    const t = s / dist;
    const bx = x0 + (x1 - x0) * t;
    const by = y0 + (y1 - y0) * t;
    const grains = 1 + (Math.random() < 0.6 ? 1 : 0) + (width > 8 && Math.random() < 0.4 ? 1 : 0);
    for (let g = 0; g < grains; g++) {
      const off = (Math.random() * 2 - 1) * width * 0.5;
      ctx.fillStyle = `rgba(240, 237, 226, ${(0.05 + Math.random() * 0.22).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(
        bx + nx * off + (Math.random() - 0.5) * 2,
        by + ny * off + (Math.random() - 0.5) * 2,
        0.4 + Math.random() * width * 0.2,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    if (Math.random() < DUST_CHANCE) {
      const off = (Math.random() * 2 - 1) * width * 0.6;
      ctx.fillStyle = 'rgba(240, 237, 226, 0.1)';
      ctx.beginPath();
      ctx.arc(bx + nx * off, by + ny * off + 3 + Math.random() * 8, 0.5 + Math.random() * 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

board.addEventListener('pointermove', (e) => {
  const rect = board.getBoundingClientRect();
  const p = { x: e.clientX - rect.left, y: e.clientY - rect.top, t: e.timeStamp };
  if (!last) {
    last = p;
    return;
  }
  stroke(last.x, last.y, p.x, p.y, p.t - last.t);
  last = p;
});
board.addEventListener('pointerdown', (e) => {
  const rect = board.getBoundingClientRect();
  last = { x: e.clientX - rect.left, y: e.clientY - rect.top, t: e.timeStamp };
});
board.addEventListener('pointerleave', () => {
  last = null;
});
window.addEventListener('resize', () => {
  sizeCanvas();
  last = null;
});

sizeCanvas();
seasonBoard();
