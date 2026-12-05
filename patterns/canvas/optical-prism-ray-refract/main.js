/**
 * Interactive prism. A white beam leaves a fixed aperture, hits a glass triangle and is traced
 * edge by edge with Snell's law; seven wavelengths each get their own index of refraction, so
 * the exit fan disperses into a spectrum. The beam aims at the pointer with a soft ease, so
 * moving the cursor sweeps the whole fan across the bench, with total internal reflection
 * handled when an exit angle steepens past the critical angle.
 */

const TAU = Math.PI * 2;

// --- Tunables ---------------------------------------------------------------------------------
const IOR = 1.52;           // index of refraction at the middle of the spectrum
const DISPERSION = 0.1;     // how far the index spreads from red to violet
const BOUNCES = 4;          // edge interactions traced per wavelength
const AIM_MAX = 0.55;       // rad the aim may stray from the prism centre
const FOLLOW = 3.2;         // 1/s, how quickly the aim chases the pointer
const WOBBLE = 0.006;       // rad of ambient aim drift so the beam always breathes
const PRISM_R = 0.21;       // circumradius, share of the smaller viewport side
const PRISM_C = [0.64, 0.6];
const SOURCE = [0.09, 0.62];
const BG = '#07080c';
const COLORS = ['#ff3b1f', '#ff8a00', '#ffd400', '#54e34a', '#31d2ff', '#5a6cff', '#9a3bff'];
const PASSES = [
  [7, 0.1],
  [3, 0.26],
  [1.3, 0.85],
];
const DASH = [2, 7];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const incOut = document.querySelector('[data-inc]');
const devOut = document.querySelector('[data-dev]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let SX = 0;
let SY = 0;
let PX = 0;
let PY = 0;
let R0 = 1;
let verts = [];
let edges = [];
let aimX = 0;
let aimY = 0;
let targetX = 0;
let targetY = 0;
let last = -1;
let readoutTick = 0;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  R0 = PRISM_R * Math.min(W, H);
  PX = W * PRISM_C[0];
  PY = H * PRISM_C[1];
  SX = W * SOURCE[0];
  SY = H * SOURCE[1];
  verts = [];
  for (let k = 0; k < 3; k++) {
    const a = -Math.PI / 2 + (k * TAU) / 3;
    verts.push({ x: PX + Math.cos(a) * R0, y: PY + Math.sin(a) * R0 });
  }
  edges = [];
  for (let k = 0; k < 3; k++) {
    const a = verts[k];
    const b = verts[(k + 1) % 3];
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const len = Math.hypot(ex, ey) || 1;
    let nx = ey / len;
    let ny = -ex / len;
    const mx = (a.x + b.x) / 2 - PX;
    const my = (a.y + b.y) / 2 - PY;
    if (nx * mx + ny * my < 0) {
      nx = -nx;
      ny = -ny;
    }
    edges.push({ a, b, nx, ny });
  }
  if (aimX === 0 && aimY === 0) {
    aimX = PX;
    aimY = PY;
  }
}

function raySeg(ox, oy, dx, dy, edge) {
  const ex = edge.b.x - edge.a.x;
  const ey = edge.b.y - edge.a.y;
  const den = dx * ey - dy * ex;
  if (Math.abs(den) < 1e-9) return null;
  const wx = edge.a.x - ox;
  const wy = edge.a.y - oy;
  const t = (wx * ey - wy * ex) / den;
  const u = (wx * dy - wy * dx) / den;
  if (t > 1e-4 && u >= 0 && u <= 1) return t;
  return null;
}

let endDx = 1;
let endDy = 0;

function trace(ox, oy, dx, dy, shift, segs) {
  let px = ox;
  let py = oy;
  segs.length = 0;
  const LEN = Math.max(W, H) * 2;
  for (let b = 0; b < BOUNCES; b++) {
    let bestT = Infinity;
    let hit = -1;
    for (let e = 0; e < edges.length; e++) {
      const t = raySeg(px, py, dx, dy, edges[e]);
      if (t !== null && t < bestT) {
        bestT = t;
        hit = e;
      }
    }
    if (hit < 0) {
      segs.push(px, py, px + dx * LEN, py + dy * LEN);
      endDx = dx;
      endDy = dy;
      return false;
    }
    const qx = px + dx * bestT;
    const qy = py + dy * bestT;
    segs.push(px, py, qx, qy);
    const nx = dx * edges[hit].nx + dy * edges[hit].ny < 0 ? edges[hit].nx : -edges[hit].nx;
    const ny = dx * edges[hit].nx + dy * edges[hit].ny < 0 ? edges[hit].ny : -edges[hit].ny;
    const ci = -(dx * nx + dy * ny);
    const entering = dx * edges[hit].nx + dy * edges[hit].ny < 0;
    const ior = IOR + shift * DISPERSION * 0.6;
    const eta = entering ? 1 / ior : ior;
    const s2 = eta * eta * (1 - ci * ci);
    if (s2 > 1) {
      dx += 2 * ci * nx;
      dy += 2 * ci * ny;
      px = qx + dx * 1e-4;
      py = qy + dy * 1e-4;
      continue;
    }
    const ct = Math.sqrt(1 - s2);
    const f = eta * ci - ct;
    dx = eta * dx + f * nx;
    dy = eta * dy + f * ny;
    const inv = 1 / Math.hypot(dx, dy);
    dx *= inv;
    dy *= inv;
    px = qx + dx * 1e-4;
    py = qy + dy * 1e-4;
  }
  endDx = dx;
  endDy = dy;
  return true;
}

hero.addEventListener('pointermove', (event) => {
  const rect = hero.getBoundingClientRect();
  targetX = event.clientX - rect.left;
  targetY = event.clientY - rect.top;
});

function strokeSegs(segs, color, width, alpha) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  for (let i = 0; i < segs.length; i += 4) {
    ctx.moveTo(segs[i], segs[i + 1]);
    ctx.lineTo(segs[i + 2], segs[i + 3]);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function frame(nowMs) {
  const t = nowMs / 1000;
  const dt = last < 0 ? 0.016 : Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;

  const ease = 1 - Math.exp(-FOLLOW * dt);
  aimX += (targetX - aimX) * ease;
  aimY += (targetY - aimY) * ease;

  const nomAng = Math.atan2(PY - SY, PX - SX);
  let aimAng = Math.atan2(aimY - SY, aimX - SX);
  let da = aimAng - nomAng;
  while (da > Math.PI) da -= TAU;
  while (da < -Math.PI) da += TAU;
  da = Math.max(-AIM_MAX, Math.min(AIM_MAX, da)) + Math.sin(t * 0.7) * WOBBLE;
  // The glass only opens the fan for beams that land mid-face: outside this band the
  // ray grazes a vertex (local wedge thins, spectrum folds back into white) or misses
  // the prism entirely, so hold the aim inside the band that keeps seven rays out.
  da = Math.max(-0.155, Math.min(0.028, da));
  const dirA = nomAng + da;
  let dx = Math.cos(dirA);
  let dy = Math.sin(dirA);

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);

  // Optical bench axis and the glass body.
  ctx.setLineDash(DASH);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(SX, SY);
  ctx.lineTo(PX + Math.cos(nomAng) * R0 * 1.6, PY + Math.sin(nomAng) * R0 * 1.6);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.beginPath();
  ctx.moveTo(verts[0].x, verts[0].y);
  ctx.lineTo(verts[1].x, verts[1].y);
  ctx.lineTo(verts[2].x, verts[2].y);
  ctx.closePath();
  ctx.fillStyle = 'rgba(120, 160, 220, 0.09)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(190, 215, 250, 0.85)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.globalCompositeOperation = 'lighter';

  const segs = [];
  trace(SX, SY, dx, dy, 0, segs);
  for (const p of PASSES) strokeSegs([segs[0], segs[1], segs[2], segs[3]], '#ffffff', p[0], p[1] * 0.9);
  for (let c = 0; c < COLORS.length; c++) {
    const shift = c / (COLORS.length - 1) - 0.5;
    trace(SX, SY, dx, dy, shift, segs);
    for (const p of PASSES) strokeSegs(segs.slice(4), COLORS[c], p[0], p[1]);
  }

  // Aperture.
  ctx.fillStyle = 'rgba(255, 244, 224, 0.9)';
  ctx.beginPath();
  ctx.arc(SX, SY, 2.6, 0, TAU);
  ctx.fill();

  ctx.globalCompositeOperation = 'source-over';

  if (++readoutTick % 3 === 0) {
    let hitN = null;
    let bestT = Infinity;
    for (const e of edges) {
      const tt = raySeg(SX, SY, dx, dy, e);
      if (tt !== null && tt < bestT) {
        bestT = tt;
        hitN = e;
      }
    }
    if (hitN) {
      const cosi = Math.abs(dx * hitN.nx + dy * hitN.ny);
      incOut.textContent = `${((Math.acos(Math.min(1, cosi)) * 180) / Math.PI).toFixed(1)}°`;
      const dot = Math.max(-1, Math.min(1, dx * endDx + dy * endDy));
      devOut.textContent = `${((Math.acos(dot) * 180) / Math.PI).toFixed(1)}°`;
    }
  }

  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
targetX = PX;
targetY = PY;
requestAnimationFrame(frame);
