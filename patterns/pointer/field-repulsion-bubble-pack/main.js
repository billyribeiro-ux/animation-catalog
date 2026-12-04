/**
 * Repulsion bubble over a packed circle field. The field is packed once at load with a
 * relaxation pass; every frame the cells spring back toward their layout while the pointer's
 * bubble shoves overlapping cells aside and neighbours keep each other out, so the pack
 * jostles and then heals. Pure 2D canvas, no library; integration runs in fixed sub-steps so
 * a slow software-rendered frame never skips the physics.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BIG = 14;            // large cells
const MID = 32;            // medium cells
const SMALL = 190;         // small cells
const BUBBLE_RADIUS = 64;  // px radius of the pointer's bubble at rest
const BUBBLE_BREATH = 4;   // px the bubble radius breathes
const PAD = 8;             // px of air kept between the bubble and a cell
const GAP = 3;             // px of air between neighbouring cells
const SPRING = 52;         // pull back to the layout position (1/s^2)
const DAMP = 6.4;          // velocity damping (1/s)
const REPEL = 3200;        // strength of the bubble's push (px/s^2)
const SEP = 150;           // neighbour separation stiffness (1/s^2 per px of overlap)
const CHASE = 7;           // how fast the bubble follows the pointer
// ----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-field]');
const ctx = canvas.getContext('2d');
const displacedOut = document.querySelector('[data-displaced]');

const TAU = Math.PI * 2;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;

function resize() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
new ResizeObserver(resize).observe(hero);
resize();

let seed = 7;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const FILLS = [null, '#c26b45', '#7f8e70', '#d9a441', '#557078'];

function build() {
  const margin = 14;
  const defs = [];
  for (let i = 0; i < BIG; i++) defs.push(48 + rnd() * 22);
  for (let i = 0; i < MID; i++) defs.push(24 + rnd() * 16);
  for (let i = 0; i < SMALL; i++) defs.push(10 + rnd() * 12);
  const cells = defs.map((r) => ({
    r,
    lx: 0,
    ly: 0,
    x: margin + rnd() * (W - margin * 2),
    y: margin + rnd() * (H - margin * 2),
    vx: 0,
    vy: 0,
    kind: rnd() < 0.22 ? 1 + Math.floor(rnd() * 4) : 0,
  }));
  // Relaxation packing: push overlaps apart, clamp to the stage, repeat.
  for (let iter = 0; iter < 460; iter++) {
    for (let i = 0; i < cells.length; i++) {
      const a = cells[i];
      for (let j = i + 1; j < cells.length; j++) {
        const b = cells[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let d = Math.sqrt(dx * dx + dy * dy);
        const min = a.r + b.r + GAP;
        if (d < 0.0001) {
          dx = 1;
          dy = 0;
          d = 1;
        }
        if (d < min) {
          const push = ((min - d) / d) * 0.5;
          a.x -= dx * push;
          a.y -= dy * push;
          b.x += dx * push;
          b.y += dy * push;
        }
      }
      const c = cells[i];
      if (c.x < margin + c.r) c.x = margin + c.r;
      if (c.x > W - margin - c.r) c.x = W - margin - c.r;
      if (c.y < margin + c.r) c.y = margin + c.r;
      if (c.y > H - margin - c.r) c.y = H - margin - c.r;
    }
  }
  for (const c of cells) {
    c.lx = c.x;
    c.ly = c.y;
  }
  return cells;
}

let cells = build();

new ResizeObserver(() => {
  cells = build();
}).observe(hero);

const bubble = { x: 0, y: 0, init: false };
const raw = { x: 0, y: 0 };
window.addEventListener('pointermove', (event) => {
  raw.x = event.clientX;
  raw.y = event.clientY;
  if (!bubble.init) {
    bubble.x = raw.x;
    bubble.y = raw.y;
    bubble.init = true;
  }
});

let last = performance.now();
let shown = -1;

function physicsStep(dt, R) {
  // Bubble repulsion plus the spring back to the packed layout.
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    let ax = (c.lx - c.x) * SPRING - c.vx * DAMP;
    let ay = (c.ly - c.y) * SPRING - c.vy * DAMP;
    const dx = c.x - bubble.x;
    const dy = c.y - bubble.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    const min = R + c.r + PAD;
    if (d < min && d > 0.001) {
      const f = (min - d) / min;
      const push = f * f * REPEL;
      ax += (dx / d) * push;
      ay += (dy / d) * push;
    }
    c.vx += ax * dt;
    c.vy += ay * dt;
  }
  // Neighbour separation so displaced cells jostle instead of interpenetrating.
  for (let i = 0; i < cells.length; i++) {
    const a = cells[i];
    for (let j = i + 1; j < cells.length; j++) {
      const b = cells[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      const min = a.r + b.r + GAP;
      if (d2 < min * min && d2 > 0.0001) {
        const d = Math.sqrt(d2);
        const accel = (min - d) * SEP * dt * 0.5;
        const ux = (dx / d) * accel;
        const uy = (dy / d) * accel;
        a.vx -= ux;
        a.vy -= uy;
        b.vx += ux;
        b.vy += uy;
      }
    }
  }
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    c.x += c.vx * dt;
    c.y += c.vy * dt;
  }
}

function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  const time = now / 1000;

  let tx = raw.x;
  let ty = raw.y;
  if (!bubble.init) {
    // No pointer yet: the bubble drifts on its own so the field still breathes.
    tx = W * 0.62 + Math.sin(time * 0.5) * 90;
    ty = H * 0.46 + Math.cos(time * 0.37) * 60;
  }
  const k = 1 - Math.exp(-dt * CHASE);
  bubble.x += (tx - bubble.x) * k;
  bubble.y += (ty - bubble.y) * k;
  const R = BUBBLE_RADIUS + Math.sin(time * 1.4) * BUBBLE_BREATH;

  const clamped = Math.min(0.4, Math.max(0.001, dt));
  const steps = Math.max(1, Math.min(4, Math.ceil(clamped / 0.033)));
  for (let s = 0; s < steps; s++) physicsStep(clamped / steps, R);

  ctx.fillStyle = '#f2ecdf';
  ctx.fillRect(0, 0, W, H);

  let displaced = 0;
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    const off = Math.abs(c.x - c.lx) + Math.abs(c.y - c.ly);
    if (off > 10) displaced++;
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r, 0, TAU);
    if (c.kind) {
      ctx.fillStyle = FILLS[c.kind];
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = 'rgba(33, 29, 24, 0.4)';
      ctx.stroke();
    } else {
      ctx.fillStyle = '#ece4d2';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = 'rgba(33, 29, 24, 0.32)';
      ctx.stroke();
    }
  }

  // The pointer's bubble: a ringed soap bubble with a slowly turning seam.
  ctx.beginPath();
  ctx.arc(bubble.x, bubble.y, R, 0, TAU);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(33, 29, 24, 0.9)';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(bubble.x, bubble.y, R + 7, 0, TAU);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(33, 29, 24, 0.28)';
  ctx.stroke();
  ctx.save();
  ctx.translate(bubble.x, bubble.y);
  ctx.rotate(time * 0.5);
  ctx.setLineDash([4, 9]);
  ctx.beginPath();
  ctx.arc(0, 0, R - 10, 0, TAU);
  ctx.strokeStyle = 'rgba(33, 29, 24, 0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(bubble.x - R * 0.32, bubble.y - R * 0.38, R * 0.16, 0, TAU);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.fill();

  if (displaced !== shown) {
    shown = displaced;
    displacedOut.textContent = String(Math.min(999, displaced)).padStart(3, '0');
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
