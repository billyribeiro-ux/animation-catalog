/**
 * Visibility polygon shadows. The room's wall segments are fixed; each frame the lamp casts
 * three rays at every wall corner — angle, a hair before and a hair after — keeps the nearest
 * hit of each ray and sorts the hits by angle into one polygon of guaranteed-visible floor,
 * filled with a warm gradient. The lamp eases toward the pointer and its halo breathes, so
 * the light is never quite still.
 */

const TAU = Math.PI * 2;

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 3.0;        // 1/s easing of the lamp toward the pointer
const RAY_EPS = 0.0004;    // rad offset for the corner-grazing rays
const PULSE = 0.05;        // lamp radius breathing, share
const INSET = 26;          // px of wall thickness inside the viewport
const BLOCKS = [           // pillars and furniture, viewport fractions [x, y, w, h]
  [0.3, 0.22, 0.1, 0.34],
  [0.52, 0.12, 0.07, 0.28],
  [0.66, 0.44, 0.17, 0.08],
  [0.36, 0.66, 0.22, 0.07],
  [0.78, 0.16, 0.09, 0.17],
  [0.14, 0.5, 0.06, 0.24],
  [0.58, 0.72, 0.13, 0.12],
];
const FLOOR = '#101318';
const GRID = 'rgba(148, 163, 184, 0.055)';
const WALL = '#1d222b';
const WALL_EDGE = 'rgba(255, 255, 255, 0.07)';
const WARM = '255, 196, 120';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const edgesOut = document.querySelector('[data-edges]');
const raysOut = document.querySelector('[data-rays]');
const lampOut = document.querySelector('[data-lamp]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

function makeGlow(size, inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}
const SPRITE = makeGlow(160, 'rgba(255, 232, 198, 0.95)', 'rgba(255, 232, 198, 0)');

let W = 1;
let H = 1;
let base = null;
const segs = [];
const ends = [];

function addSeg(ax, ay, bx, by) {
  segs.push({ ax, ay, bx, by });
  ends.push({ x: ax, y: ay });
  ends.push({ x: bx, y: by });
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  segs.length = 0;
  ends.length = 0;
  addSeg(INSET, INSET, W - INSET, INSET);
  addSeg(W - INSET, INSET, W - INSET, H - INSET);
  addSeg(W - INSET, H - INSET, INSET, H - INSET);
  addSeg(INSET, H - INSET, INSET, INSET);
  for (const [fx, fy, fw, fh] of BLOCKS) {
    const x = fx * W;
    const y = fy * H;
    const w = fw * W;
    const h = fh * H;
    addSeg(x, y, x + w, y);
    addSeg(x + w, y, x + w, y + h);
    addSeg(x + w, y + h, x, y + h);
    addSeg(x, y + h, x, y);
  }
  // Deduplicate shared corners so each unique point is shot once.
  const seen = new Map();
  for (let i = ends.length - 1; i >= 0; i--) {
    const key = `${Math.round(ends[i].x)},${Math.round(ends[i].y)}`;
    if (seen.has(key)) ends.splice(i, 1);
    else seen.set(key, true);
  }

  // Static floor: base colour plus a survey grid, prerendered once per resize.
  base = document.createElement('canvas');
  base.width = canvas.width;
  base.height = canvas.height;
  const g = base.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.fillStyle = FLOOR;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = GRID;
  g.lineWidth = 1;
  g.beginPath();
  for (let x = INSET + 52; x < W - INSET; x += 52) {
    g.moveTo(x, INSET);
    g.lineTo(x, H - INSET);
  }
  for (let y = INSET + 52; y < H - INSET; y += 52) {
    g.moveTo(INSET, y);
    g.lineTo(W - INSET, y);
  }
  g.stroke();

  edgesOut.textContent = String(segs.length);
  raysOut.textContent = String(ends.length * 3);
}

const PX = new Float64Array(320);
const PY = new Float64Array(320);
const PA = new Float64Array(320);
const ORDER = new Uint32Array(320);
let hits = 0;

function nearestHit(ox, oy, dx, dy) {
  let best = Infinity;
  for (let s = 0; s < segs.length; s++) {
    const seg = segs[s];
    const ex = seg.bx - seg.ax;
    const ey = seg.by - seg.ay;
    const den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-9) continue;
    const wx = seg.ax - ox;
    const wy = seg.ay - oy;
    const t = (wx * ey - wy * ex) / den;
    const u = (wx * dy - wy * dx) / den;
    if (t > 1e-4 && u >= 0 && u <= 1 && t < best) best = t;
  }
  return best;
}

function visibility(ox, oy) {
  hits = 0;
  for (let i = 0; i < ends.length; i++) {
    const baseAng = Math.atan2(ends[i].y - oy, ends[i].x - ox);
    for (let k = -1; k <= 1; k++) {
      const a = baseAng + k * RAY_EPS;
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      const t = nearestHit(ox, oy, dx, dy);
      if (t === Infinity) continue;
      PA[hits] = a;
      PX[hits] = ox + dx * t;
      PY[hits] = oy + dy * t;
      hits++;
    }
  }
  for (let i = 0; i < hits; i++) ORDER[i] = i;
  const view = ORDER.subarray(0, hits);
  view.sort((a, b) => PA[a] - PA[b]);
  return view;
}

let lampX = 0;
let lampY = 0;
let targetX = 0;
let targetY = 0;
let last = -1;
let tick = 0;

hero.addEventListener('pointermove', (event) => {
  const rect = hero.getBoundingClientRect();
  targetX = event.clientX - rect.left;
  targetY = event.clientY - rect.top;
});

function frame(nowMs) {
  const t = nowMs / 1000;
  const dt = last < 0 ? 0.016 : Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;

  const ease = 1 - Math.exp(-FOLLOW * dt);
  lampX += (targetX - lampX) * ease;
  lampY += (targetY - lampY) * ease;

  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(base, 0, 0, W, H);

  const pulse = 1 + PULSE * (Math.sin(t * 6.1) * 0.6 + Math.sin(t * 11.3) * 0.4);
  const order = visibility(lampX, lampY);

  // The visible patch of floor: gradient light clipped to the visibility polygon.
  const radius = Math.min(W, H) * 0.85 * pulse;
  const grad = ctx.createRadialGradient(lampX, lampY, 0, lampX, lampY, radius);
  grad.addColorStop(0, `rgba(${WARM}, 0.3)`);
  grad.addColorStop(0.45, `rgba(${WARM}, 0.1)`);
  grad.addColorStop(1, `rgba(${WARM}, 0)`);
  ctx.globalCompositeOperation = 'screen';
  ctx.beginPath();
  ctx.moveTo(PX[order[0]], PY[order[0]]);
  for (let i = 1; i < hits; i++) ctx.lineTo(PX[order[i]], PY[order[i]]);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.fillStyle = `rgba(${WARM}, 0.05)`;
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';

  // Walls: solid blocks with a lit rim and a faint top highlight.
  for (const [fx, fy, fw, fh] of BLOCKS) {
    const x = fx * W;
    const y = fy * H;
    const w = fw * W;
    const h = fh * H;
    ctx.fillStyle = WALL;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = WALL_EDGE;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.strokeStyle = `rgba(${WARM}, 0.14)`;
    ctx.strokeRect(x + 2.5, y + 2.5, w - 5, h - 5);
  }
  ctx.fillStyle = WALL;
  ctx.fillRect(0, 0, W, INSET);
  ctx.fillRect(0, H - INSET, W, INSET);
  ctx.fillRect(0, 0, INSET, H);
  ctx.fillRect(W - INSET, 0, INSET, H);
  ctx.strokeStyle = WALL_EDGE;
  ctx.strokeRect(INSET + 0.5, INSET + 0.5, W - INSET * 2 - 1, H - INSET * 2 - 1);

  // The lamp.
  const glow = 220 * pulse;
  ctx.globalAlpha = 0.9;
  ctx.drawImage(SPRITE, lampX - glow / 2, lampY - glow / 2, glow, glow);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgb(255, 236, 200)';
  ctx.beginPath();
  ctx.arc(lampX, lampY, 3.5, 0, TAU);
  ctx.fill();

  if (++tick % 8 === 0) {
    lampOut.textContent = `${String(Math.round(lampX)).padStart(4, '0')},${String(Math.round(lampY)).padStart(4, '0')}`;
  }

  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
lampX = targetX = W * 0.46;
lampY = targetY = H * 0.5;
requestAnimationFrame(frame);
