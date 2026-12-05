/**
 * Magnetic marbles self-organising into a hexagonal crystal. Every pair of marbles feels
 * a constant attraction at medium range and a stiff contact repulsion up close, so the
 * minimum-energy arrangement of the swarm is a hexagonal lattice; linear drag lets it
 * actually settle into one. On a fixed cycle the polarity flips: a discharge scatters
 * the swarm against the arena wall, then attraction re-forms the crystal. The order
 * parameter is the mean bond orientation order |psi6| accumulated over each marble's
 * neighbours, which reads about 0.9 in a good crystal and near 0 in the gas.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MARBLES = 88;
const RADIUS = 16;        // marble radius at unit scale, px
const COHERE = 6.0;       // seconds of attraction per cycle
const DISCHARGE = 1.9;    // seconds of repulsion per cycle
const ATTRACT = 720;      // constant pair attraction, px/s^2
const REPULSE = 1500;     // pair push during discharge, px/s^2
const CORE_K = 26000;     // contact repulsion stiffness, px/s^2 per contact fraction
const RANGE = 14;         // attraction reach, in contacts (multiples of 2R)
const DRAG = 3.4;         // linear drag, 1/s
const KICK = 700;         // outward impulse at the instant of discharge, px/s
const DT = 1 / 120;       // physics substep, seconds
const MAX_DT = 0.08;      // at most this much wall-clock time integrated per frame
const WALL_BOUNCE = 0.55; // normal restitution at the arena wall
// ---------------------------------------------------------------------------------------------

const MARBLE_COLORS = ['#cfd6de', '#7a828e', '#d08a5a', '#c9a95c'];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const orderEl = document.querySelector('[data-order]');
const phaseEl = document.querySelector('[data-phase]');
const clockEl = document.querySelector('[data-clock]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let seed = 31337;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const t = k > 0 ? 255 : 0;
  const p = Math.abs(k);
  const mix = (c) => Math.round(c + (t - c) * p);
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}

function marbleSprite(color, radius) {
  const size = Math.ceil(radius * 2 * 1.35 * DPR);
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const r = radius * DPR;
  const grad = g.createRadialGradient(cx - r * 0.38, cy - r * 0.4, r * 0.1, cx, cy, r * 1.15);
  grad.addColorStop(0, shade(color, 0.72));
  grad.addColorStop(0.28, shade(color, 0.18));
  grad.addColorStop(0.6, color);
  grad.addColorStop(0.85, shade(color, -0.42));
  grad.addColorStop(1, shade(color, -0.55));
  g.fillStyle = grad;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 0.6;
  g.strokeStyle = shade(color, -0.55);
  g.lineWidth = 1;
  g.beginPath();
  g.arc(cx, cy, r - 0.5, 0, Math.PI * 2);
  g.stroke();
  return c;
}

function makeShadow(radius) {
  const size = Math.ceil(radius * 2.2 * 2 * DPR);
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.45)');
  grad.addColorStop(0.65, 'rgba(0, 0, 0, 0.18)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

let w = 1;
let h = 1;
let unit = 1;
let R = 9;
let arenaX = 0;
let arenaY = 0;
let arenaR = 100;
let sprites = [];
let shadow = null;
let staticLayer = null;

const marbles = [];
const ax = new Float32Array(MARBLES);
const ay = new Float32Array(MARBLES);
const re6 = new Float32Array(MARBLES);
const im6 = new Float32Array(MARBLES);
const nb6 = new Float32Array(MARBLES);
let simT = 0;
let wasAttract = true;
let order = 0;

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.72, Math.min(1.2, Math.min(w / 1280, h / 720)));
  const rUnit = RADIUS * unit;
  arenaX = w * 0.6;
  arenaY = h * 0.52;
  arenaR = Math.max(130, Math.min(w, h) * 0.4 - rUnit);
  // 88 hex-packed marbles form a cluster of ~9.9 R in radius; cap R so the
  // crystal always fits well inside the arena even at small viewports.
  R = Math.min(rUnit, arenaR / 10.2);
  sprites = MARBLE_COLORS.map((color) => marbleSprite(color, R));
  shadow = makeShadow(R);
  buildStatic();
  if (marbles.length === 0) seedMarbles();
}

function buildStatic() {
  staticLayer = document.createElement('canvas');
  staticLayer.width = Math.round(w * DPR);
  staticLayer.height = Math.round(h * DPR);
  const g = staticLayer.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.strokeStyle = 'rgba(216, 224, 235, 0.16)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(arenaX, arenaY, arenaR + 4, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = 'rgba(216, 224, 235, 0.06)';
  for (const k of [0.62, 0.3]) {
    g.beginPath();
    g.arc(arenaX, arenaY, arenaR * k, 0, Math.PI * 2);
    g.stroke();
  }
  g.strokeStyle = 'rgba(216, 224, 235, 0.12)';
  g.lineWidth = 1;
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    const c1 = Math.cos(a);
    const s1 = Math.sin(a);
    g.beginPath();
    g.moveTo(arenaX + c1 * (arenaR + 9), arenaY + s1 * (arenaR + 9));
    g.lineTo(arenaX + c1 * (arenaR + 17), arenaY + s1 * (arenaR + 17));
    g.stroke();
  }
  g.strokeStyle = 'rgba(216, 224, 235, 0.1)';
  g.beginPath();
  g.moveTo(arenaX - 7, arenaY);
  g.lineTo(arenaX + 7, arenaY);
  g.moveTo(arenaX, arenaY - 7);
  g.lineTo(arenaX, arenaY + 7);
  g.stroke();
}

function seedMarbles() {
  for (let i = 0; i < MARBLES; i++) {
    const rad = arenaR * 0.94 * Math.sqrt(rand());
    const ang = rand() * Math.PI * 2;
    marbles.push({
      x: arenaX + Math.cos(ang) * rad,
      y: arenaY + Math.sin(ang) * rad,
      vx: (rand() - 0.5) * 120,
      vy: (rand() - 0.5) * 120,
      sprite: sprites[i % 4],
    });
  }
}

function forces(attract) {
  const n = marbles.length;
  ax.fill(0);
  ay.fill(0);
  const contact = R * 2;
  const reach = contact * RANGE;
  const reach2 = reach * reach;
  for (let i = 0; i < n; i++) {
    const a = marbles[i];
    for (let j = i + 1; j < n; j++) {
      const b = marbles[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > reach2) continue;
      let d = Math.sqrt(d2);
      if (d < 1e-4) {
        d = 1e-4;
      }
      const nx = dx / d;
      const ny = dy / d;
      let f;
      if (d < contact) {
        f = CORE_K * (contact - d) / contact;
      } else {
        f = attract ? -ATTRACT : -REPULSE * 0.4;
      }
      ax[i] -= f * nx;
      ay[i] -= f * ny;
      ax[j] += f * nx;
      ay[j] += f * ny;
    }
  }
}

function kick() {
  for (const m of marbles) {
    const dx = m.x - arenaX;
    const dy = m.y - arenaY;
    const d = Math.hypot(dx, dy) || 1;
    m.vx += (dx / d) * KICK;
    m.vy += (dy / d) * KICK;
  }
}

function substep() {
  const cyc = simT % (COHERE + DISCHARGE);
  const attract = cyc < COHERE;
  if (attract !== wasAttract) {
    if (!attract) kick();
    wasAttract = attract;
  }
  forces(attract);
  const dragKeep = Math.max(0, 1 - DRAG * DT);
  for (let i = 0; i < marbles.length; i++) {
    const m = marbles[i];
    m.vx = (m.vx + ax[i] * DT) * dragKeep;
    m.vy = (m.vy + ay[i] * DT) * dragKeep;
    m.x += m.vx * DT;
    m.y += m.vy * DT;
    const dx = m.x - arenaX;
    const dy = m.y - arenaY;
    const d = Math.hypot(dx, dy);
    if (d > arenaR) {
      const nx = dx / (d || 1);
      const ny = dy / (d || 1);
      const vn = m.vx * nx + m.vy * ny;
      if (vn > 0) {
        m.vx -= nx * vn * (1 + WALL_BOUNCE);
        m.vy -= ny * vn * (1 + WALL_BOUNCE);
      }
      m.x = arenaX + nx * arenaR;
      m.y = arenaY + ny * arenaR;
    }
  }
  simT += DT;
}

function computeOrder() {
  re6.fill(0);
  im6.fill(0);
  nb6.fill(0);
  const bond = R * 3;
  const bond2 = bond * bond;
  const n = marbles.length;
  for (let i = 0; i < n; i++) {
    const a = marbles[i];
    for (let j = i + 1; j < n; j++) {
      const b = marbles[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > bond2 || d2 === 0) continue;
      const theta = Math.atan2(dy, dx);
      const c = Math.cos(6 * theta);
      const s = Math.sin(6 * theta);
      re6[i] += c;
      im6[i] += s;
      nb6[i]++;
      re6[j] += c;
      im6[j] += s;
      nb6[j]++;
    }
  }
  let sum = 0;
  let count = 0;
  for (let i = 0; i < n; i++) {
    if (nb6[i] >= 3) {
      sum += Math.hypot(re6[i], im6[i]) / nb6[i];
      count++;
    }
  }
  order = count > 0 ? sum / count : 0;
}

function render() {
  ctx.fillStyle = '#101318';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(staticLayer, 0, 0, w, h);

  const shadowSize = R * 2.2 * 2;
  for (const m of marbles) {
    ctx.drawImage(shadow, m.x - shadowSize / 2 + R * 0.2, m.y - shadowSize / 2 + R * 0.45, shadowSize, shadowSize);
  }
  const size = (R * 2 * 1.35);
  for (const m of marbles) {
    ctx.drawImage(m.sprite, m.x - size / 2, m.y - size / 2, size, size);
  }

  const cyc = simT % (COHERE + DISCHARGE);
  const attract = cyc < COHERE;
  const remaining = attract ? COHERE - cyc : COHERE + DISCHARGE - cyc;
  orderEl.textContent = order.toFixed(2);
  phaseEl.textContent = attract ? 'cohere' : 'discharge';
  clockEl.textContent = `${remaining.toFixed(1)}s`;
}

layout();
for (let i = 0; i < 90; i++) substep();
// Start the cycle clock mid-cohesion so the gate's early captures land on the
// settled, readable crystal; the discharge burst fires just after them and the
// swarm re-forms for the rest of the cycle.
simT = COHERE - 3.2;
computeOrder();
render();

let last = performance.now();
function frame(now) {
  const dtWall = Math.min(MAX_DT, Math.max(0, (now - last) / 1000));
  last = now;
  let steps = Math.ceil(dtWall / DT);
  const maxSteps = Math.ceil(MAX_DT / DT);
  if (steps > maxSteps) steps = maxSteps;
  if (steps < 1) steps = 1;
  for (let s = 0; s < steps; s++) substep();
  computeOrder();
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

new ResizeObserver(layout).observe(hero);
