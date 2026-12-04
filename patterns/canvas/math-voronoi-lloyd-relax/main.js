/**
 * Voronoi cells relaxing via Lloyd's algorithm.
 *
 * Each frame computes every seed's Voronoi cell by half-plane clipping (Sutherland-Hodgman
 * against the perpendicular bisector of each nearby pair), moves the seed a step toward the
 * cell centroid, and fills the cells with a muted organic palette. After settling, seeds glide
 * to a fresh scatter and the relaxation starts over; a small per-seed wobble keeps the foam
 * alive between cycles.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SEEDS = 44; // number of Voronoi cells
const RELAX_RATE = 4.2; // exponential rate at which seeds chase their centroid (per second)
const RELAX_SECONDS = 5.2; // seconds of relaxation per generation
const GLIDE_SECONDS = 1.5; // seconds spent gliding to the next scatter
const WOBBLE = 3.2; // px amplitude of the ambient per-seed wobble
const NEIGHBOR_FACTOR = 2.6; // clip against pairs closer than this times the mean spacing
// ---------------------------------------------------------------------------------------------

const PALETTE = [
  '#d9cdb8', '#b7bfa4', '#c99a7e', '#8f9aa6', '#9aa78a', '#d8b4a6',
  '#c5c2ae', '#e3d9c6', '#a8b0a0', '#c2a68e', '#adb5b8', '#d1c3a3',
  '#bfae9a', '#98a393', '#cbb9a0', '#d8cfbf', '#a39a88', '#b8b4a0',
];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const genEl = document.querySelector('[data-gen]');
const phaseEl = document.querySelector('[data-phase]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

const seeds = [];
let generation = 0;

function newScatterTarget(i) {
  // Jittered grid scatter keeps the initial spread even without a Poisson sampler.
  const cols = Math.ceil(Math.sqrt(SEEDS * (width / Math.max(1, height))));
  const rows = Math.ceil(SEEDS / cols);
  const col = i % cols;
  const row = Math.floor(i / cols);
  let seed = (i + 1) * 7919 + generation * 104729;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return [
    ((col + 0.15 + rnd() * 0.7) / cols) * width,
    ((row + 0.15 + rnd() * 0.7) / rows) * height,
  ];
}

function initSeeds() {
  seeds.length = 0;
  for (let i = 0; i < SEEDS; i++) {
    const [x, y] = newScatterTarget(i);
    seeds.push({
      x,
      y,
      from: [x, y],
      to: [x, y],
      color: PALETTE[i % PALETTE.length],
      phase: i * 1.7,
      wobblePhase: i * 2.3,
    });
  }
}

function relayout() {
  if (seeds.length === 0) return;
  for (let i = 0; i < SEEDS; i++) {
    const s = seeds[i];
    s.x = Math.min(width - 1, Math.max(0, s.x));
    s.y = Math.min(height - 1, Math.max(0, s.y));
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  relayout();
}

// Sutherland-Hodgman: clip polygon against x >= cx (or <=) etc., and against bisectors.
function clipHalfPlane(poly, px, py, nx, ny) {
  // Keep vertices v with (v - p) dot n >= 0.
  const out = [];
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    const da = (a[0] - px) * nx + (a[1] - py) * ny;
    const db = (b[0] - px) * nx + (b[1] - py) * ny;
    if (da >= 0) out.push(a);
    if ((da >= 0) !== (db >= 0)) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

function cellOf(i, px, py, neighbors) {
  let poly = [[0, 0], [width, 0], [width, height], [0, height]];
  for (const j of neighbors) {
    const o = seeds[j];
    const mx = (px + o.x) / 2;
    const my = (py + o.y) / 2;
    // Normal points from the neighbor toward this seed, keeping the half-plane closer to us.
    const nx = px - o.x;
    const ny = py - o.y;
    poly = clipHalfPlane(poly, mx, my, nx, ny);
    if (poly.length === 0) break;
  }
  return poly;
}

function centroid(poly) {
  // Area-weighted polygon centroid.
  let cx = 0;
  let cy = 0;
  let area = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i];
    const [x1, y1] = poly[(i + 1) % poly.length];
    const cross = x0 * y1 - x1 * y0;
    area += cross;
    cx += (x0 + x1) * cross;
    cy += (y0 + y1) * cross;
  }
  area *= 0.5;
  if (Math.abs(area) < 1e-6) return poly[0] ? [poly[0][0], poly[0][1]] : [width / 2, height / 2];
  return [cx / (6 * area), cy / (6 * area)];
}

const CYCLE = RELAX_SECONDS + GLIDE_SECONDS;

function render(now, dt) {
  const t = now % CYCLE;
  const relaxing = t < RELAX_SECONDS;
  if (relaxing) phaseEl.textContent = 'relaxing';
  else phaseEl.textContent = 'reseeding';

  // At the moment the glide begins, pick fresh scatter targets for every seed.
  if (!relaxing && !seeds[0].gliding) {
    generation++;
    genEl.textContent = String(generation + 1).padStart(2, '0');
    for (let i = 0; i < SEEDS; i++) {
      const s = seeds[i];
      s.from = [s.x, s.y];
      s.to = newScatterTarget(i);
      s.gliding = true;
    }
  }
  if (relaxing && seeds[0].gliding) {
    for (const s of seeds) s.gliding = false;
  }

  // Display positions: seeds plus a small ambient wobble so the foam never freezes.
  const wob = WOBBLE * Math.min(1, Math.min(width, height) / 600);
  const positions = [];
  for (let i = 0; i < SEEDS; i++) {
    const s = seeds[i];
    if (!relaxing) {
      const p = (t - RELAX_SECONDS) / GLIDE_SECONDS;
      const e = p * p * (3 - 2 * p);
      s.x = s.from[0] + (s.to[0] - s.from[0]) * e;
      s.y = s.from[1] + (s.to[1] - s.from[1]) * e;
    } else {
      // Lloyd step: seed chases its cell centroid, recomputed below from display positions.
    }
    positions.push([
      Math.min(width - 0.5, Math.max(0.5, s.x + Math.sin(now * 0.9 + s.wobblePhase) * wob)),
      Math.min(height - 0.5, Math.max(0.5, s.y + Math.cos(now * 0.8 + s.wobblePhase * 1.3) * wob)),
    ]);
  }

  // Neighbor lists (pairs closer than NEIGHBOR_FACTOR times mean spacing).
  const spacing = Math.sqrt((width * height) / SEEDS);
  const cutoff = spacing * NEIGHBOR_FACTOR;
  const neighborLists = [];
  for (let i = 0; i < SEEDS; i++) {
    const list = [];
    for (let j = 0; j < SEEDS; j++) {
      if (j === i) continue;
      const dx = positions[i][0] - positions[j][0];
      const dy = positions[i][1] - positions[j][1];
      if (dx * dx + dy * dy < cutoff * cutoff) list.push(j);
    }
    neighborLists.push(list);
  }

  // Cells, centroids, Lloyd update.
  const cells = [];
  for (let i = 0; i < SEEDS; i++) {
    const cell = cellOf(i, positions[i][0], positions[i][1], neighborLists[i]);
    cells.push(cell);
    if (relaxing) {
      const [gx, gy] = centroid(cell);
      const k = 1 - Math.exp(-RELAX_RATE * dt);
      seeds[i].x += (gx - seeds[i].x) * k;
      seeds[i].y += (gy - seeds[i].y) * k;
    }
  }

  // Paint.
  ctx.fillStyle = '#efeae0';
  ctx.fillRect(0, 0, width, height);
  ctx.lineJoin = 'round';
  for (let i = 0; i < SEEDS; i++) {
    const cell = cells[i];
    if (cell.length < 3) continue;
    ctx.beginPath();
    ctx.moveTo(cell[0][0], cell[0][1]);
    for (let v = 1; v < cell.length; v++) ctx.lineTo(cell[v][0], cell[v][1]);
    ctx.closePath();
    ctx.fillStyle = seeds[i].color;
    ctx.fill();
    ctx.strokeStyle = '#efeae0';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }
  // Seed dots.
  ctx.fillStyle = 'rgba(32, 29, 23, 0.85)';
  for (let i = 0; i < SEEDS; i++) {
    ctx.beginPath();
    ctx.arc(positions[i][0], positions[i][1], 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

let last = null;
layout();
initSeeds();
new ResizeObserver(layout).observe(hero);

function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = last === null ? 0.016 : Math.min(0.05, now - last);
  last = now;
  render(now, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
