/**
 * Flock Predator Evasion.
 * A school of cyan fish-like boids steers with alignment, cohesion, and separation forces
 * while parting smoothly around a slow-cruising amber predator cruising a wide figure-eight.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BOID_COUNT = 210; // number of cyan schooling boids
const PERCEPTION = 74; // neighbor radius for alignment and cohesion
const SEPARATION_DIST = 26; // personal space radius between boids
const MAX_SPEED = 235; // cruising speed in px/s
const FLEE_SPEED = 360; // sprint speed when evading the predator
const AVOID_RADIUS = 148; // radius around the amber predator that scatters the flock
const PREDATOR_SPEED = 0.62; // angular speed of the predator's Lissajous patrol
const COLORS = {
  bgTop: '#040b14',
  bgBot: '#091a2a',
  boid: '#3ef0ff',
  boidTail: 'rgba(62, 240, 255, 0.36)',
  predator: '#ffa63a',
  predatorCore: '#fff3d6',
};
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let rng = 3071;
const rand = () => {
  rng = (rng * 16807) % 2147483647;
  return (rng - 1) / 2147483646;
};

let width = 1280;
let height = 720;
let bgGrad = null;
let predSprite = null;
let simTime = 0;
let lastMs = performance.now();

const bx = new Float32Array(BOID_COUNT);
const by = new Float32Array(BOID_COUNT);
const bvx = new Float32Array(BOID_COUNT);
const bvy = new Float32Array(BOID_COUNT);
const bSize = new Float32Array(BOID_COUNT);
const bTone = new Float32Array(BOID_COUNT);

const predator = { x: 640, y: 360, vx: 0, vy: 0 };

function makePredatorSprite() {
  const s = document.createElement('canvas');
  s.width = 160;
  s.height = 160;
  const g = s.getContext('2d');
  const grad = g.createRadialGradient(80, 80, 4, 80, 80, 78);
  grad.addColorStop(0, 'rgba(255, 210, 120, 0.95)');
  grad.addColorStop(0.24, 'rgba(255, 148, 36, 0.45)');
  grad.addColorStop(0.6, 'rgba(255, 110, 20, 0.12)');
  grad.addColorStop(1, 'rgba(255, 110, 20, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 160, 160);
  return s;
}
predSprite = makePredatorSprite();

function updatePredator(t) {
  const prevX = predator.x;
  const prevY = predator.y;
  predator.x = width * 0.56 + Math.sin(t * PREDATOR_SPEED) * width * 0.28;
  predator.y = height * 0.52 + Math.sin(t * PREDATOR_SPEED * 2) * height * 0.24;
  predator.vx = predator.x - prevX;
  predator.vy = predator.y - prevY;
}

function initBoids() {
  for (let i = 0; i < BOID_COUNT; i++) {
    const a = rand() * Math.PI * 2;
    bx[i] = width * (0.12 + rand() * 0.8);
    by[i] = height * (0.14 + rand() * 0.74);
    const spd = MAX_SPEED * (0.7 + rand() * 0.4);
    bvx[i] = Math.cos(a) * spd;
    bvy[i] = Math.sin(a) * spd;
    bSize[i] = 6.5 + rand() * 4.5;
    bTone[i] = 0.65 + rand() * 0.35;
  }
  updatePredator(simTime);
}

function step(dt) {
  simTime += dt;
  updatePredator(simTime);

  const percSq = PERCEPTION * PERCEPTION;
  const sepSq = SEPARATION_DIST * SEPARATION_DIST;
  const avoidSq = AVOID_RADIUS * AVOID_RADIUS;
  const margin = 68;

  for (let i = 0; i < BOID_COUNT; i++) {
    const x = bx[i];
    const y = by[i];
    let aliX = 0;
    let aliY = 0;
    let cohX = 0;
    let cohY = 0;
    let sepX = 0;
    let sepY = 0;
    let count = 0;

    for (let j = 0; j < BOID_COUNT; j++) {
      if (i === j) continue;
      const dx = bx[j] - x;
      const dy = by[j] - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < percSq && d2 > 0.01) {
        aliX += bvx[j];
        aliY += bvy[j];
        cohX += bx[j];
        cohY += by[j];
        count++;
        if (d2 < sepSq) {
          const inv = 1 / Math.sqrt(d2);
          sepX -= dx * inv;
          sepY -= dy * inv;
        }
      }
    }

    let ax = 0;
    let ay = 0;
    if (count > 0) {
      aliX = aliX / count - bvx[i];
      aliY = aliY / count - bvy[i];
      cohX = cohX / count - x;
      cohY = cohY / count - y;
      ax += aliX * 1.45 + cohX * 0.85 + sepX * 115;
      ay += aliY * 1.45 + cohY * 0.85 + sepY * 115;
    }

    // Gentle attraction toward the patrol zone so the school always engages the predator
    ax += (width * 0.56 - x) * 0.16;
    ay += (height * 0.52 - y) * 0.16;

    // Soft viewport edge steering
    if (x < margin) ax += (margin - x) * 14;
    else if (x > width - margin) ax -= (x - (width - margin)) * 14;
    if (y < margin) ay += (margin - y) * 14;
    else if (y > height - margin) ay -= (y - (height - margin)) * 14;

    // Strong predator evasion impulse
    let speedCap = MAX_SPEED;
    const pdx = x - predator.x;
    const pdy = y - predator.y;
    const pd2 = pdx * pdx + pdy * pdy;
    if (pd2 < avoidSq && pd2 > 0.1) {
      const dist = Math.sqrt(pd2);
      const strength = Math.pow(1 - dist / AVOID_RADIUS, 1.4);
      ax += (pdx / dist) * 2100 * strength;
      ay += (pdy / dist) * 2100 * strength;
      speedCap = MAX_SPEED + (FLEE_SPEED - MAX_SPEED) * strength;
    }

    let nvx = bvx[i] + ax * dt;
    let nvy = bvy[i] + ay * dt;
    const spd = Math.hypot(nvx, nvy) || 1;
    const minSpd = MAX_SPEED * 0.52;
    if (spd > speedCap) {
      nvx = (nvx / spd) * speedCap;
      nvy = (nvy / spd) * speedCap;
    } else if (spd < minSpd) {
      nvx = (nvx / spd) * minSpd;
      nvy = (nvy / spd) * minSpd;
    }
    bvx[i] = nvx;
    bvy[i] = nvy;
  }

  for (let i = 0; i < BOID_COUNT; i++) {
    bx[i] += bvx[i] * dt;
    by[i] += bvy[i] * dt;
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, COLORS.bgTop);
  bgGrad.addColorStop(1, COLORS.bgBot);
}

function render() {
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Predator detection aura and glowing amber body
  const pulse = 1 + Math.sin(simTime * 4) * 0.06;
  ctx.strokeStyle = 'rgba(255, 166, 58, 0.18)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.arc(predator.x, predator.y, AVOID_RADIUS * 0.82 * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.drawImage(predSprite, predator.x - 84, predator.y - 84, 168, 168);

  // School of sleek cyan fish-like boids
  for (let i = 0; i < BOID_COUNT; i++) {
    const x = bx[i];
    const y = by[i];
    const angle = Math.atan2(bvy[i], bvx[i]);
    const sz = bSize[i];
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    // Subtle motion wake behind each fish
    ctx.strokeStyle = COLORS.boidTail;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x - cos * sz * 0.8, y - sin * sz * 0.8);
    ctx.lineTo(x - cos * sz * 2.5, y - sin * sz * 2.5);
    ctx.stroke();

    // Fish body chevron
    ctx.fillStyle = COLORS.boid;
    ctx.globalAlpha = bTone[i];
    ctx.beginPath();
    ctx.moveTo(x + cos * sz * 1.25, y + sin * sz * 1.25);
    ctx.lineTo(x - cos * sz * 0.7 - sin * sz * 0.48, y - sin * sz * 0.7 + cos * sz * 0.48);
    ctx.lineTo(x - cos * sz * 0.35, y - sin * sz * 0.35);
    ctx.lineTo(x - cos * sz * 0.7 + sin * sz * 0.48, y - sin * sz * 0.7 - cos * sz * 0.48);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Crisp amber predator core on top
  ctx.fillStyle = COLORS.predator;
  ctx.beginPath();
  ctx.arc(predator.x, predator.y, 11.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.predatorCore;
  ctx.beginPath();
  ctx.arc(predator.x, predator.y, 5.2, 0, Math.PI * 2);
  ctx.fill();
}

new ResizeObserver(layout).observe(hero);
layout();
initBoids();
for (let k = 0; k < 120; k++) step(1 / 60);
render();

function frame(now) {
  const rawDt = Math.min(0.4, Math.max(0.001, (now - lastMs) / 1000));
  lastMs = now;
  const substeps = Math.max(1, Math.min(18, Math.ceil(rawDt / (1 / 60))));
  const dt = rawDt / substeps;
  for (let s = 0; s < substeps; s++) step(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
