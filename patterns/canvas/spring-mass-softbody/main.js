/**
 * Spring-Mass Softbody.
 * A bouncy 2D polygon soft-body held together by perimeter springs, cross-bracing, and
 * internal gas pressure tumbles and squashes inside a framed arena.
 */

// --- Tunables ---------------------------------------------------------------------------------
const VERTICES = 18; // perimeter mass points
const RADIUS = 98; // rest radius of the soft-body in px
const STIFFNESS = 420; // perimeter spring stiffness
const PRESSURE = 280000; // internal gas pressure constant
const GRAVITY = 720; // downward acceleration in px/s^2
const DAMPING = 0.994; // velocity damping per substep
const IMPULSE_EVERY = 2.6; // seconds between playful upward bounce impulses
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;

const px = new Float32Array(VERTICES);
const py = new Float32Array(VERTICES);
const vx = new Float32Array(VERTICES);
const vy = new Float32Array(VERTICES);
const fx = new Float32Array(VERTICES);
const fy = new Float32Array(VERTICES);

const restEdge = 2 * RADIUS * Math.sin(Math.PI / VERTICES);
const restSkip = 2 * RADIUS * Math.sin((2 * Math.PI) / VERTICES);
let simTime = 0;
let nextImpulse = 1.6;

function initBody() {
  const cx = width * 0.64;
  const cy = height * 0.34;
  for (let i = 0; i < VERTICES; i++) {
    const a = (i / VERTICES) * Math.PI * 2;
    px[i] = cx + Math.cos(a) * RADIUS;
    py[i] = cy + Math.sin(a) * RADIUS;
    vx[i] = 150 - Math.sin(a) * 90;
    vy[i] = -60 + Math.cos(a) * 90;
  }
}

function applySpring(a, b, rest, k) {
  const dx = px[b] - px[a];
  const dy = py[b] - py[a];
  const dist = Math.hypot(dx, dy) || 0.0001;
  const force = (dist - rest) * k;
  const nx = (dx / dist) * force;
  const ny = (dy / dist) * force;
  fx[a] += nx;
  fy[a] += ny;
  fx[b] -= nx;
  fy[b] -= ny;
}

function step(dt) {
  simTime += dt;
  fx.fill(0);
  fy.fill(GRAVITY);

  // Perimeter + bending springs
  for (let i = 0; i < VERTICES; i++) {
    applySpring(i, (i + 1) % VERTICES, restEdge, STIFFNESS);
    applySpring(i, (i + 2) % VERTICES, restSkip, STIFFNESS * 0.35);
  }

  // Signed polygon area for ideal-gas internal pressure
  let area = 0;
  for (let i = 0; i < VERTICES; i++) {
    const j = (i + 1) % VERTICES;
    area += px[i] * py[j] - px[j] * py[i];
  }
  area = Math.max(4000, Math.abs(area) * 0.5);
  const pForce = PRESSURE / area;

  for (let i = 0; i < VERTICES; i++) {
    const j = (i + 1) % VERTICES;
    const dx = px[j] - px[i];
    const dy = py[j] - py[i];
    // Outward normal for clockwise screen-space polygon
    const nx = dy;
    const ny = -dx;
    fx[i] += nx * pForce * 0.5;
    fy[i] += ny * pForce * 0.5;
    fx[j] += nx * pForce * 0.5;
    fy[j] += ny * pForce * 0.5;
  }

  // Periodic bounce impulse so the soft-body stays lively
  if (simTime >= nextImpulse) {
    nextImpulse += IMPULSE_EVERY;
    const dir = Math.sin(simTime * 1.7) >= 0 ? 1 : -1;
    for (let i = 0; i < VERTICES; i++) {
      vx[i] += dir * 210;
      vy[i] -= 360;
    }
  }

  const minX = width * 0.38;
  const maxX = width - 48;
  const minY = 48;
  const maxY = height - 56;

  for (let i = 0; i < VERTICES; i++) {
    vx[i] = (vx[i] + fx[i] * dt) * DAMPING;
    vy[i] = (vy[i] + fy[i] * dt) * DAMPING;
    px[i] += vx[i] * dt;
    py[i] += vy[i] * dt;

    if (px[i] < minX) {
      px[i] = minX;
      vx[i] = Math.abs(vx[i]) * 0.78;
    } else if (px[i] > maxX) {
      px[i] = maxX;
      vx[i] = -Math.abs(vx[i]) * 0.78;
    }
    if (py[i] < minY) {
      py[i] = minY;
      vy[i] = Math.abs(vy[i]) * 0.78;
    } else if (py[i] > maxY) {
      py[i] = maxY;
      vy[i] = -Math.abs(vy[i]) * 0.72;
      vx[i] *= 0.94;
    }
  }
}

function draw() {
  ctx.fillStyle = '#eeebe3';
  ctx.fillRect(0, 0, width, height);

  // Subtle arena floor line
  const minX = width * 0.38;
  const maxX = width - 48;
  const maxY = height - 56;
  ctx.strokeStyle = 'rgba(25, 24, 21, 0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(minX, 48, maxX - minX, maxY - 48);

  // Compute centroid for internal spokes
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < VERTICES; i++) {
    cx += px[i];
    cy += py[i];
  }
  cx /= VERTICES;
  cy /= VERTICES;

  // Smooth closed quadratic curve body
  ctx.beginPath();
  for (let i = 0; i < VERTICES; i++) {
    const j = (i + 1) % VERTICES;
    const mx = (px[i] + px[j]) * 0.5;
    const my = (py[i] + py[j]) * 0.5;
    if (i === 0) ctx.moveTo(mx, my);
    else ctx.quadraticCurveTo(px[i], py[i], mx, my);
  }
  const mx0 = (px[0] + px[1]) * 0.5;
  const my0 = (py[0] + py[1]) * 0.5;
  ctx.quadraticCurveTo(px[0], py[0], mx0, my0);
  ctx.closePath();

  ctx.fillStyle = '#e85d3f';
  ctx.fill();
  ctx.strokeStyle = '#191815';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Internal pressure spokes & mass nodes
  ctx.strokeStyle = 'rgba(255, 245, 238, 0.32)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < VERTICES; i++) {
    ctx.moveTo(cx, cy);
    ctx.lineTo(px[i], py[i]);
  }
  ctx.stroke();

  ctx.fillStyle = '#191815';
  for (let i = 0; i < VERTICES; i++) {
    ctx.beginPath();
    ctx.arc(px[i], py[i], 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  initBody();
  for (let i = 0; i < 30; i++) step(1 / 120);
  draw();
}

resize();
new ResizeObserver(resize).observe(hero);

let last = performance.now();
function frame(now) {
  const elapsed = Math.min(0.14, Math.max(0.008, (now - last) / 1000));
  last = now;
  const sub = Math.max(2, Math.ceil(elapsed / 0.006));
  const dt = elapsed / sub;
  for (let k = 0; k < sub; k++) step(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
