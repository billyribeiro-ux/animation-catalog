/**
 * Dynamic quadtree. Three attractors sweep the panel while a scatter of ambient points sits
 * beneath them; every frame the tree is rebuilt, splitting any cell that holds more than
 * CAPACITY points down to MAX_DEPTH, so the subdivision crawls after the moving foci. Leaves
 * ink deeper with depth and the cell holding each attractor fills with the accent tint.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CAPACITY = 3; // points a cell may hold before it splits
const MAX_DEPTH = 7; // deepest split level
const SCATTER = 300; // ambient points spread over the panel
const JITTER = 3; // pixels of slow wander in the ambient points
const ATTRACTORS = 3; // moving focal points the partition chases
const SWARM = 0.6; // speed of the attractor dance
const WARMUP = 1.8; // seconds of age the scene starts with
const INK = '25, 22, 16';
const ACCENT = '184, 69, 26';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
// ---------------------------------------------------------------------------------------------

const panel = document.querySelector('[data-panel]');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-readout]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

let state = 97;
const random = () => {
  state = (state * 16807) % 2147483647;
  return state / 2147483647;
};

// Static scatter with a fraction anchor and a small personal wobble.
const scatter = [];
for (let i = 0; i < SCATTER; i++) {
  scatter.push({
    fx: 0.04 + random() * 0.92,
    fy: 0.05 + random() * 0.9,
    ph: random() * Math.PI * 2,
    sp: 0.25 + random() * 0.4,
    x: 0,
    y: 0,
  });
}
// Attractors ride slow Lissajous paths across the panel.
const foci = [];
for (let i = 0; i < ATTRACTORS; i++) {
  foci.push({
    f1: 0.5 + 0.21 * i,
    f2: 0.42 + 0.17 * i,
    p1: i * 2.1,
    p2: i * 1.3 + 0.7,
    x: 0,
    y: 0,
  });
}
const pool = scatter.concat(foci);

// Static chrome (paper, dot grid, frame, labels) is drawn once per layout to an offscreen
// sheet and blitted under the moving partition.
const sheet = document.createElement('canvas');
const sheetCtx = sheet.getContext('2d');

function layout() {
  width = Math.max(1, panel.clientWidth);
  height = Math.max(1, panel.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  sheet.width = canvas.width;
  sheet.height = canvas.height;
  sheetCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  sheetCtx.fillStyle = '#f8f4ea';
  sheetCtx.fillRect(0, 0, width, height);
  sheetCtx.fillStyle = `rgba(${INK}, 0.1)`;
  for (let y = 13; y < height; y += 26) {
    for (let x = 13; x < width; x += 26) sheetCtx.fillRect(x, y, 1, 1);
  }
  sheetCtx.strokeStyle = `rgba(${INK}, 0.55)`;
  sheetCtx.lineWidth = 1;
  sheetCtx.strokeRect(0.5, 0.5, width - 1, height - 1);
  sheetCtx.font = `500 10px ${MONO}`;
  sheetCtx.fillStyle = `rgba(${INK}, 0.6)`;
  sheetCtx.fillText('FIG. 02 · SPATIAL PARTITION', 12, 22);
  sheetCtx.textAlign = 'right';
  sheetCtx.fillText(`CAPACITY ${CAPACITY} · DEPTH ≤ ${MAX_DEPTH}`, width - 12, height - 12);
  sheetCtx.textAlign = 'left';
}

function build(x, y, s, depth, pts) {
  const node = { x, y, s, depth, pts, kids: null };
  if (pts.length > CAPACITY && depth < MAX_DEPTH) {
    const h = s / 2;
    const q0 = [];
    const q1 = [];
    const q2 = [];
    const q3 = [];
    for (const p of pts) {
      if (p.x < x + h) {
        if (p.y < y + h) q0.push(p);
        else q2.push(p);
      } else if (p.y < y + h) q1.push(p);
      else q3.push(p);
    }
    node.pts = null;
    node.kids = [
      build(x, y, h, depth + 1, q0),
      build(x + h, y, h, depth + 1, q1),
      build(x, y + h, h, depth + 1, q2),
      build(x + h, y + h, h, depth + 1, q3),
    ];
  }
  return node;
}

function drawNode(node) {
  if (!node.kids) {
    leaves += 1;
    if (node.depth > deepest) deepest = node.depth;
    const tint = Math.min(0.55, 0.16 + node.depth * 0.055);
    ctx.strokeStyle = `rgba(${INK}, ${tint.toFixed(3)})`;
    ctx.strokeRect(node.x + 0.5, node.y + 0.5, node.s - 1, node.s - 1);
    for (const a of foci) {
      if (a.x >= node.x && a.x < node.x + node.s && a.y >= node.y && a.y < node.y + node.s) {
        ctx.fillStyle = `rgba(${ACCENT}, 0.14)`;
        ctx.fillRect(node.x + 1, node.y + 1, node.s - 2, node.s - 2);
        break;
      }
    }
    return;
  }
  for (const kid of node.kids) drawNode(kid);
}

function render(time) {
  for (const p of scatter) {
    p.x = p.fx * width + Math.sin(time * p.sp + p.ph) * JITTER;
    p.y = p.fy * height + Math.cos(time * p.sp * 0.8 + p.ph) * JITTER;
  }
  for (const a of foci) {
    a.x = width * (0.5 + 0.36 * Math.sin(time * SWARM * a.f1 + a.p1));
    a.y = height * (0.5 + 0.34 * Math.sin(time * SWARM * a.f2 + a.p2));
  }

  const root = build(0, 0, Math.max(width, height), 0, pool.slice());

  ctx.drawImage(sheet, 0, 0, width, height);

  leaves = 0;
  deepest = 0;
  ctx.lineWidth = 1;
  drawNode(root);

  // Ambient points under the partition, then the tracked foci with crosshairs.
  ctx.fillStyle = `rgba(${INK}, 0.35)`;
  for (const p of scatter) ctx.fillRect(p.x - 1, p.y - 1, 2, 2);
  ctx.strokeStyle = `rgba(${ACCENT}, 0.1)`;
  ctx.beginPath();
  for (const a of foci) {
    ctx.moveTo(0, a.y);
    ctx.lineTo(width, a.y);
    ctx.moveTo(a.x, 0);
    ctx.lineTo(a.x, height);
  }
  ctx.stroke();
  for (const a of foci) {
    ctx.fillStyle = `rgb(${ACCENT})`;
    ctx.fillRect(a.x - 2.5, a.y - 2.5, 5, 5);
    ctx.strokeStyle = `rgba(${ACCENT}, 0.5)`;
    ctx.strokeRect(a.x - 7.5, a.y - 7.5, 15, 15);
  }

  readout.textContent = `LEAVES ${String(leaves).padStart(3, '0')} · DEEPEST d${deepest} · CAPACITY ${CAPACITY}`;
}

let leaves = 0;
let deepest = 0;

function frame(now) {
  render(now / 1000 + WARMUP);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(panel);
layout();
render(WARMUP);
requestAnimationFrame(frame);
