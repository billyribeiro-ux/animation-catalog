/**
 * 1D spring-coupled water surface. The surface is a row of height springs: each tick
 * every spring is pulled toward rest and damped, then the height difference with its
 * neighbours is spread over several passes, which is what lets a local splash travel
 * outward as a wave. Stones fall from the sky, plunge at the surface, push the springs
 * down and throw ballistic spray droplets that ripple the surface again when they land.
 * Everything runs in fixed 1/60s ticks accumulated from the wall clock, and the sky,
 * sun and hills are pre-rendered once.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPRINGS = 176;      // columns along the surface
const TICK_RATE = 60;     // physics ticks per second
const MAX_TICKS = 5;      // ticks integrated per frame, at most
const TENSION = 0.022;    // spring pull toward rest, per tick
const DAMPING = 0.028;    // velocity damping, per tick
const SPREAD = 0.24;      // neighbour coupling, per pass
const PASSES = 5;         // spread passes per tick
const SWELL = 0.045;      // ambient swell forcing, velocity per tick
const WATERLINE = 0.56;   // share of the viewport height where the surface rests
const GRAVITY = 980;      // px/s^2 for stones and spray
const PUSH = 0.02;        // stone plunge: velocity added per px/s of impact
const RIPPLE = 0.007;     // spray landing: velocity added per px/s of impact
const FOAM_DECAY = 0.975; // foam energy kept per tick
const DROP_EVERY = 0.8;   // seconds between stones, plus a random fraction
const WARM_SECONDS = 0.9; // seconds simulated before the first paint
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const sprayEl = document.querySelector('[data-spray]');
const stonesEl = document.querySelector('[data-stones]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let seed = 4411;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const ys = new Float32Array(SPRINGS);
const vv = new Float32Array(SPRINGS);
const leftD = new Float32Array(SPRINGS);
const rightD = new Float32Array(SPRINGS);
const foam = new Float32Array(SPRINGS);

const stones = [];
const droplets = [];
const DROPLET_POOL = 96;
let dropletCursor = 0;
let stoneCount = 0;
let nextDropAt = 0.15;
let simT = 0;

let w = 1;
let h = 1;
let waterlinePx = 0;
let waterGrad = null;
let skyLayer = null;

function xAt(i) {
  return (i / (SPRINGS - 1)) * w;
}

function surfaceAt(x) {
  const f = Math.max(0, Math.min(SPRINGS - 1.001, (x / w) * (SPRINGS - 1)));
  const i = Math.floor(f);
  const frac = f - i;
  return waterlinePx + ys[i] * (1 - frac) + ys[i + 1] * frac;
}

function buildSky() {
  skyLayer = document.createElement('canvas');
  skyLayer.width = Math.round(w * DPR);
  skyLayer.height = Math.round(h * DPR);
  const g = skyLayer.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#f7eedd');
  sky.addColorStop(0.42, '#f4e3c4');
  sky.addColorStop(1, '#eccfa4');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  // Sun with a soft halo
  const sunX = w * 0.68;
  const sunY = h * 0.3;
  const halo = g.createRadialGradient(sunX, sunY, 0, sunX, sunY, h * 0.34);
  halo.addColorStop(0, 'rgba(255, 250, 230, 0.9)');
  halo.addColorStop(0.25, 'rgba(255, 238, 200, 0.4)');
  halo.addColorStop(1, 'rgba(255, 238, 200, 0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff7e2';
  g.beginPath();
  g.arc(sunX, sunY, Math.max(24, h * 0.055), 0, Math.PI * 2);
  g.fill();
  // Two ranges of low hills on the horizon
  g.fillStyle = 'rgba(74, 108, 96, 0.28)';
  g.beginPath();
  g.moveTo(0, waterlinePx);
  g.quadraticCurveTo(w * 0.2, waterlinePx - h * 0.07, w * 0.42, waterlinePx - h * 0.012);
  g.quadraticCurveTo(w * 0.62, waterlinePx + h * 0.02, w * 0.8, waterlinePx - h * 0.03);
  g.quadraticCurveTo(w * 0.92, waterlinePx - h * 0.055, w, waterlinePx - h * 0.02);
  g.lineTo(w, waterlinePx);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(46, 82, 72, 0.32)';
  g.beginPath();
  g.moveTo(0, waterlinePx);
  g.quadraticCurveTo(w * 0.12, waterlinePx - h * 0.035, w * 0.3, waterlinePx + h * 0.01);
  g.quadraticCurveTo(w * 0.52, waterlinePx + h * 0.035, w * 0.74, waterlinePx + h * 0.005);
  g.quadraticCurveTo(w * 0.9, waterlinePx - h * 0.02, w, waterlinePx + h * 0.02);
  g.lineTo(w, waterlinePx);
  g.closePath();
  g.fill();
}

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  waterlinePx = h * WATERLINE;
  waterGrad = ctx.createLinearGradient(0, waterlinePx - 10, 0, h);
  waterGrad.addColorStop(0, '#1d6a6d');
  waterGrad.addColorStop(0.5, '#0e454e');
  waterGrad.addColorStop(1, '#04222b');
  buildSky();
  ys.fill(0);
  vv.fill(0);
  foam.fill(0);
  stones.length = 0;
  droplets.length = 0;
  for (let i = 0; i < DROPLET_POOL; i++) droplets.push({ x: 0, y: 0, vx: 0, vy: 0, radius: 2, active: false });
  dropletCursor = 0;
  stoneCount = 0;
  nextDropAt = 0.25;
  for (let i = 0; i < Math.round(WARM_SECONDS * TICK_RATE); i++) tickSim();
}

function spawnDroplet(x, y, vx, vy, radius) {
  const d = droplets[dropletCursor];
  dropletCursor = (dropletCursor + 1) % droplets.length;
  d.x = x;
  d.y = y;
  d.vx = vx;
  d.vy = vy;
  d.radius = radius;
  d.active = true;
}

function tickSim() {
  simT += 1 / TICK_RATE;
  // Springs: pull to rest, damp, then spread to neighbours.
  for (let i = 0; i < SPRINGS; i++) {
    vv[i] += -TENSION * ys[i] - DAMPING * vv[i] + Math.sin(i * 0.22 - simT * 1.15) * SWELL;
  }
  for (let i = 0; i < SPRINGS; i++) ys[i] += vv[i];
  for (let pass = 0; pass < PASSES; pass++) {
    for (let i = 0; i < SPRINGS; i++) {
      if (i > 0) {
        leftD[i] = SPREAD * (ys[i] - ys[i - 1]);
        vv[i - 1] += leftD[i];
      }
      if (i < SPRINGS - 1) {
        rightD[i] = SPREAD * (ys[i] - ys[i + 1]);
        vv[i + 1] += rightD[i];
      }
    }
    for (let i = 0; i < SPRINGS; i++) {
      if (i > 0) ys[i - 1] += leftD[i];
      if (i < SPRINGS - 1) ys[i + 1] += rightD[i];
    }
  }
  for (let i = 0; i < SPRINGS; i++) foam[i] *= FOAM_DECAY;

  // Stones
  if (simT >= nextDropAt && stones.length < 5) {
    stones.push({
      x: w * (0.14 + rand() * 0.72),
      y: -30,
      vy: 40,
      r: (6 + rand() * 7) * Math.max(0.75, Math.min(1.2, w / 1280)),
    });
    stoneCount++;
    nextDropAt = simT + DROP_EVERY + rand() * 0.7;
  }
  for (let i = stones.length - 1; i >= 0; i--) {
    const s = stones[i];
    s.vy += GRAVITY / TICK_RATE;
    s.y += s.vy / TICK_RATE;
    if (s.y >= surfaceAt(s.x)) {
      const idx = Math.max(0, Math.min(SPRINGS - 1, Math.round((s.x / w) * (SPRINGS - 1))));
      const reach = Math.max(3, Math.round(s.r * 1.7 / w * SPRINGS));
      for (let k = -reach; k <= reach; k++) {
        const j = idx + k;
        if (j < 0 || j >= SPRINGS) continue;
        const fall = Math.cos((k / (reach + 1)) * Math.PI * 0.5);
        vv[j] += s.vy * PUSH * fall;
        foam[j] = Math.min(1, foam[j] + fall * 0.9);
      }
      const n = 6 + Math.floor(rand() * 5);
      for (let k = 0; k < n; k++) {
        spawnDroplet(
          s.x + (rand() - 0.5) * s.r * 3,
          surfaceAt(s.x) - 3,
          (rand() - 0.5) * 260,
          -(s.vy * (0.18 + rand() * 0.2) + 80 + rand() * 160),
          2.2 + rand() * 2.1
        );
      }
      stones.splice(i, 1);
    }
  }

  // Spray
  for (const d of droplets) {
    if (!d.active) continue;
    d.vy += GRAVITY / TICK_RATE;
    d.x += d.vx / TICK_RATE;
    d.y += d.vy / TICK_RATE;
    if (d.x < 0 || d.x > w || d.y > surfaceAt(d.x)) {
      if (d.x >= 0 && d.x <= w) {
        const idx = Math.max(0, Math.min(SPRINGS - 1, Math.round((d.x / w) * (SPRINGS - 1))));
        vv[idx] += Math.min(600, d.vy) * RIPPLE;
        foam[idx] = Math.min(1, foam[idx] + 0.5);
      }
      d.active = false;
    }
  }
}

function render() {
  ctx.drawImage(skyLayer, 0, 0, w, h);

  // Water body
  ctx.beginPath();
  ctx.moveTo(0, waterlinePx + ys[0]);
  for (let i = 1; i < SPRINGS; i++) ctx.lineTo(xAt(i), waterlinePx + ys[i]);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fillStyle = waterGrad;
  ctx.fill();

  // Surface line
  ctx.beginPath();
  ctx.moveTo(0, waterlinePx + ys[0]);
  for (let i = 1; i < SPRINGS; i++) ctx.lineTo(xAt(i), waterlinePx + ys[i]);
  ctx.strokeStyle = 'rgba(220, 246, 240, 0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Foam
  ctx.fillStyle = 'rgba(238, 252, 246, 0.9)';
  for (let i = 0; i < SPRINGS; i++) {
    const f = foam[i];
    if (f < 0.05) continue;
    const size = 2 + f * 5;
    ctx.globalAlpha = f * 0.8;
    ctx.fillRect(xAt(i) - size / 2, waterlinePx + ys[i] - 2, size, 2.5);
  }
  ctx.globalAlpha = 1;

  // Stones
  for (const s of stones) {
    ctx.fillStyle = '#463a2c';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 246, 226, 0.5)';
    ctx.beginPath();
    ctx.arc(s.x - s.r * 0.3, s.y - s.r * 0.35, s.r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Spray
  ctx.fillStyle = 'rgba(196, 234, 226, 0.95)';
  let active = 0;
  for (const d of droplets) {
    if (!d.active) continue;
    active++;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  sprayEl.textContent = String(active).padStart(2, '0');
  stonesEl.textContent = String(stoneCount).padStart(2, '0');
}

layout();
render();

let last = performance.now();
let carry = 0;
function frame(now) {
  const dtWall = Math.min(0.12, Math.max(0, (now - last) / 1000));
  last = now;
  carry += dtWall * TICK_RATE;
  let steps = Math.floor(carry);
  carry -= steps;
  if (steps > MAX_TICKS) steps = MAX_TICKS;
  for (; steps > 0; steps--) tickSim();
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

new ResizeObserver(layout).observe(hero);
