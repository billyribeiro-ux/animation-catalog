/**
 * Boids Flocking Swarm.
 * 120 triangular agents follow Reynolds' separation, alignment, and cohesion rules with
 * soft motion trails and gentle center-keeping steering.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BOID_COUNT = 120; // number of agents in the flock
const PERCEPTION = 76; // neighbor sensing radius in px
const SEPARATION_DIST = 26; // minimum comfortable spacing in px
const MAX_SPEED = 240; // pixels per second
const MAX_FORCE = 560; // steering acceleration limit
const CENTER_PULL = 0.55; // spring toward the roost, keeps the flock framed
const TRAIL_FADE = 0.12; // canvas fade alpha per frame for soft trails
const WARMUP_STEPS = 90; // simulation ticks before first paint
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;

const x = new Float32Array(BOID_COUNT);
const y = new Float32Array(BOID_COUNT);
const vx = new Float32Array(BOID_COUNT);
const vy = new Float32Array(BOID_COUNT);
const hue = new Float32Array(BOID_COUNT);
const size = new Float32Array(BOID_COUNT);

let seed = 4219;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function initBoids() {
  const cx = width * 0.56;
  const cy = height * 0.46;
  for (let i = 0; i < BOID_COUNT; i++) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * Math.min(width, height) * 0.3;
    x[i] = cx + Math.cos(a) * r;
    y[i] = cy + Math.sin(a) * r;
    const dir = rand() * Math.PI * 2;
    const spd = MAX_SPEED * (0.65 + rand() * 0.35);
    vx[i] = Math.cos(dir) * spd;
    vy[i] = Math.sin(dir) * spd;
    hue[i] = 198 + rand() * 28;
    size[i] = 6.5 + rand() * 4.5;
  }
}

function step(dt) {
  const percSq = PERCEPTION * PERCEPTION;
  const sepSq = SEPARATION_DIST * SEPARATION_DIST;
  const margin = 80;

  for (let i = 0; i < BOID_COUNT; i++) {
    let sepX = 0;
    let sepY = 0;
    let aliX = 0;
    let aliY = 0;
    let cohX = 0;
    let cohY = 0;
    let count = 0;
    let sepCount = 0;

    const xi = x[i];
    const yi = y[i];

    for (let j = 0; j < BOID_COUNT; j++) {
      if (i === j) continue;
      const dx = x[j] - xi;
      const dy = y[j] - yi;
      const dSq = dx * dx + dy * dy;
      if (dSq > 0 && dSq < percSq) {
        aliX += vx[j];
        aliY += vy[j];
        cohX += x[j];
        cohY += y[j];
        count++;
        if (dSq < sepSq) {
          const inv = 1 / Math.sqrt(dSq);
          sepX -= dx * inv;
          sepY -= dy * inv;
          sepCount++;
        }
      }
    }

    let ax = 0;
    let ay = 0;

    if (count > 0) {
      aliX /= count;
      aliY /= count;
      ax += (aliX - vx[i]) * 1.45;
      ay += (aliY - vy[i]) * 1.45;

      cohX = cohX / count - xi;
      cohY = cohY / count - yi;
      ax += cohX * 1.1;
      ay += cohY * 1.1;
    }

    if (sepCount > 0) {
      ax += (sepX / sepCount) * 320;
      ay += (sepY / sepCount) * 320;
    }

    // Gentle roost spring keeps the murmuration centered on the stage
    ax += (width * 0.56 - xi) * CENTER_PULL;
    ay += (height * 0.46 - yi) * CENTER_PULL;

    // Soft boundary turn-back so the flock stays framed
    if (xi < margin) ax += (margin - xi) * 4.5;
    else if (xi > width - margin) ax -= (xi - (width - margin)) * 4.5;
    if (yi < margin) ay += (margin - yi) * 4.5;
    else if (yi > height - margin) ay -= (yi - (height - margin)) * 4.5;

    const fMag = Math.hypot(ax, ay);
    if (fMag > MAX_FORCE) {
      const s = MAX_FORCE / fMag;
      ax *= s;
      ay *= s;
    }

    vx[i] += ax * dt;
    vy[i] += ay * dt;

    const spd = Math.hypot(vx[i], vy[i]) || 1;
    const clamped = Math.max(MAX_SPEED * 0.55, Math.min(MAX_SPEED, spd));
    vx[i] = (vx[i] / spd) * clamped;
    vy[i] = (vy[i] / spd) * clamped;
  }

  for (let i = 0; i < BOID_COUNT; i++) {
    x[i] += vx[i] * dt;
    y[i] += vy[i] * dt;
  }
}

function draw() {
  ctx.fillStyle = `rgba(9, 13, 22, ${TRAIL_FADE})`;
  ctx.fillRect(0, 0, width, height);

  for (let i = 0; i < BOID_COUNT; i++) {
    const angle = Math.atan2(vy[i], vx[i]);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const s = size[i];
    const xi = x[i];
    const yi = y[i];

    ctx.beginPath();
    ctx.moveTo(xi + cos * s * 1.7, yi + sin * s * 1.7);
    ctx.lineTo(xi - cos * s * 0.9 - sin * s * 0.65, yi - sin * s * 0.9 + cos * s * 0.65);
    ctx.lineTo(xi - cos * s * 0.45, yi - sin * s * 0.45);
    ctx.lineTo(xi - cos * s * 0.9 + sin * s * 0.65, yi - sin * s * 0.9 - cos * s * 0.65);
    ctx.closePath();
    ctx.fillStyle = `hsla(${hue[i]}, 85%, 76%, 0.92)`;
    ctx.fill();
  }
}

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, width, height);
}

resize();
initBoids();
for (let i = 0; i < WARMUP_STEPS; i++) {
  step(1 / 60);
  if (i >= WARMUP_STEPS - 18) draw();
}

new ResizeObserver(resize).observe(hero);

let last = performance.now();
function frame(now) {
  const elapsed = Math.min(0.18, Math.max(0.008, (now - last) / 1000));
  last = now;
  const sub = Math.max(1, Math.ceil(elapsed / 0.02));
  const dt = elapsed / sub;
  for (let k = 0; k < sub; k++) {
    step(dt);
    draw();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
