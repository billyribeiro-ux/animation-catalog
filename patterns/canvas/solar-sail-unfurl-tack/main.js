/**
 * Solar sail.
 *
 * Four quadrant membranes unfurl from a central hub one after another (a staggered ease-out
 * on each corner, with an overshoot bow on the outer edge). Once the sheet is open, radiation
 * pressure takes over: the sail tilts into the light and drifts across the frame on a constant
 * acceleration (position proportional to t squared). Photon streaks stream out of the sun;
 * each one that reaches the sail dies in a tiny glint, and the sail answers with billow.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 11;            // seconds: unfurl, tack, reset
const QUAD_DELAY = 0.15;    // seconds before the first quadrant opens
const QUAD_STAGGER = 0.5;   // seconds between quadrant unfurls
const QUAD_DUR = 0.9;       // seconds for one quadrant to open
const TACK_START = 4.0;     // seconds when the sail begins to move
const TACK_END = 9.6;       // seconds when the sail leaves the frame
const SAIL = 150;           // quadrant size (half-diagonal), px at 720p scale
const HUB = [0.46, 0.52];   // where the sail unfurls, fraction of the frame
const TACK_TO = [1.28, 0.24]; // where it drifts to, fraction of the frame
const TACK_TILT = -0.42;    // radians the sail rotates into the light while tacking
const BILLOW = 0.34;        // how far membranes bow, fraction of quadrant size
const SUN = [0.1, 0.3];     // sun position, fraction of the frame
const PHOTON_RATE = 40;     // photon streaks per second
const PHOTON_SPEED = [240, 420];
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const DIRS = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let w = 1;
let h = 1;
let u = 1;
let skyGrad = null;

function makeGlow(size, stops) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

const SUN_SPRITE = makeGlow(360, [
  [0, 'rgba(255, 236, 190, 0.95)'],
  [0.2, 'rgba(255, 196, 110, 0.5)'],
  [0.55, 'rgba(255, 170, 80, 0.14)'],
  [1, 'rgba(255, 170, 80, 0)'],
]);
const GLINT_SPRITE = makeGlow(64, [
  [0, 'rgba(255, 236, 190, 0.98)'],
  [0.35, 'rgba(232, 150, 60, 0.5)'],
  [1, 'rgba(232, 150, 60, 0)'],
]);

const PHOTON_MAX = 60;
const GLINT_MAX = 20;
const photons = new Float32Array(PHOTON_MAX * 5); // x, y, vx, len, age (age<0 dead)
const glints = new Float32Array(GLINT_MAX * 3); // x, y, age
photons.fill(-1);
glints.fill(-1);
let photonDebt = 0;
let pCur = 0;
let gCur = 0;

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.65, Math.min(1.3, Math.min(w / 1280, h / 720)));
  skyGrad = ctx.createLinearGradient(0, 0, 0, h);
  skyGrad.addColorStop(0, '#d7e4ee');
  skyGrad.addColorStop(0.6, '#e9e4d6');
  skyGrad.addColorStop(1, '#f3ecdd');
}

function sailOpen(t, q) {
  const f = (t - (QUAD_DELAY + q * QUAD_STAGGER)) / QUAD_DUR;
  const p = Math.max(0, Math.min(1, f));
  return 1 - (1 - p) ** 3;
}

function draw(t, dt) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  const sunX = SUN[0] * w;
  const sunY = SUN[1] * h;
  const ss = (380 + Math.sin(t * 1.2) * 14) * u;
  ctx.drawImage(SUN_SPRITE, sunX - ss / 2, sunY - ss / 2, ss, ss);
  ctx.fillStyle = '#fff3d2';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 30 * u, 0, TAU);
  ctx.fill();

  // Sail state.
  const s = Math.max(0, Math.min(1, (t - TACK_START) / (TACK_END - TACK_START)));
  const drift = s * s; // constant acceleration: distance grows with t squared
  const hx = (HUB[0] + (TACK_TO[0] - HUB[0]) * drift) * w;
  const hy = (HUB[1] + (TACK_TO[1] - HUB[1]) * drift) * h;
  const angle = -0.12 + TACK_TILT * s + 0.05 * Math.sin(t * 1.4);
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const size = SAIL * u;
  const openAll = sailOpen(t, 3);
  const sailLive = openAll > 0.02 && t < TACK_END;
  const hitR = size * 1.3 * Math.max(0.2, openAll);

  // Photon streaks out of the sun.
  photonDebt += PHOTON_RATE * dt;
  while (photonDebt >= 1) {
    photonDebt -= 1;
    const k = pCur * 5;
    photons[k] = -20;
    photons[k + 1] = Math.random() * h * 0.85;
    photons[k + 2] = PHOTON_SPEED[0] + Math.random() * (PHOTON_SPEED[1] - PHOTON_SPEED[0]);
    photons[k + 3] = 26 + Math.random() * 34;
    photons[k + 4] = 0;
    pCur = (pCur + 1) % PHOTON_MAX;
  }
  ctx.strokeStyle = '#d9822e';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < PHOTON_MAX; i++) {
    const k = i * 5;
    if (photons[k + 4] < 0) continue;
    photons[k] += photons[k + 2] * dt;
    const px = photons[k];
    const py = photons[k + 1];
    if (px > w + 60) {
      photons[k + 4] = -1;
      continue;
    }
    if (sailLive && Math.abs(px - hx) < hitR && Math.abs(py - hy) < hitR) {
      photons[k + 4] = -1;
      const g = gCur * 3;
      glints[g] = px;
      glints[g + 1] = py;
      glints[g + 2] = 0;
      gCur = (gCur + 1) % GLINT_MAX;
      continue;
    }
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px - photons[k + 3], py);
    ctx.stroke();
  }

  // Quadrant membranes.
  const breathe = 1 + 0.12 * Math.sin(t * 1.8);
  for (let q = 0; q < 4; q++) {
    const ease = sailOpen(t, q);
    if (ease <= 0.001) continue;
    const bill = ease * (1 + 0.3 * Math.sin(ease * Math.PI)) * breathe;
    const d1x = DIRS[q][0];
    const d1y = DIRS[q][1];
    const d2x = DIRS[(q + 1) % 4][0];
    const d2y = DIRS[(q + 1) % 4][1];
    const r1x = d1x * size * ease;
    const r1y = d1y * size * ease;
    const r2x = d2x * size * ease;
    const r2y = d2y * size * ease;
    const mx = ((d1x + d2x) / 2) * size * ease;
    const my = ((d1y + d2y) / 2) * size * ease;
    const ml = Math.hypot(mx, my) || 1;
    const tip1x = hx + r1x * cosA - r1y * sinA;
    const tip1y = hy + r1x * sinA + r1y * cosA;
    const tip2x = hx + r2x * cosA - r2y * sinA;
    const tip2y = hy + r2x * sinA + r2y * cosA;
    const cxl = mx + (mx / ml) * BILLOW * size * bill;
    const cyl = my + (my / ml) * BILLOW * size * bill;
    const ctrlx = hx + cxl * cosA - cyl * sinA;
    const ctrly = hy + cxl * sinA + cyl * cosA;

    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(tip1x, tip1y);
    ctx.quadraticCurveTo(ctrlx, ctrly, tip2x, tip2y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(228, 236, 246, 0.97)';
    ctx.fill();
    if (d1x + d2x < 0) {
      ctx.fillStyle = 'rgba(255, 200, 130, 0.3)';
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(128, 148, 180, 0.3)';
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(84, 108, 140, 0.8)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // A batten from the hub toward the outer edge.
    ctx.strokeStyle = 'rgba(120, 140, 165, 0.35)';
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx + cxl * 0.55 * cosA - cyl * 0.55 * sinA, hy + cxl * 0.55 * sinA + cyl * 0.55 * cosA);
    ctx.stroke();
  }

  // Booms and hub once some sheet is open.
  if (openAll > 0.05) {
    ctx.strokeStyle = 'rgba(90, 110, 135, 0.8)';
    ctx.lineWidth = 2.5 * u;
    for (let q = 0; q < 4; q++) {
      const bx = DIRS[q][0] * size * openAll;
      const by = DIRS[q][1] * size * openAll;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx + bx * cosA - by * sinA, hy + bx * sinA + by * cosA);
      ctx.stroke();
    }
    ctx.fillStyle = '#e0a83f';
    ctx.beginPath();
    ctx.arc(hx, hy, 9 * u, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(70, 90, 115, 0.8)';
    ctx.lineWidth = 2 * u;
    ctx.stroke();
  }

  // Glints where photons met the sail.
  for (let i = 0; i < GLINT_MAX; i++) {
    const g = i * 3;
    if (glints[g + 2] < 0) continue;
    glints[g + 2] += dt;
    const age = glints[g + 2];
    if (age > 0.45) {
      glints[g + 2] = -1;
      continue;
    }
    const p = age / 0.45;
    const sz = (34 + p * 46) * u;
    ctx.globalAlpha = (1 - p) * 0.9;
    ctx.drawImage(GLINT_SPRITE, glints[g] - sz / 2, glints[g + 1] - sz / 2, sz, sz);
  }

  ctx.globalAlpha = 1;
}

let last = 0;
function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.05, Math.max(0.001, t - last));
  last = t;
  draw(t % LOOP, dt);
  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
