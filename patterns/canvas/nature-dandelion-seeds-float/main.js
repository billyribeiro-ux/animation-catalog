/**
 * Dandelion pappus seeds detaching and floating on updrafts. Two pre-rendered seed heads
 * release achenes on a slow cadence; each seed climbs with inertia, hangs pendulum-still
 * under its filament crown, tilts into the crosswind and fades out near the top of the
 * frame before the next release. Pale meadow background, pre-rendered once.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SEED_SLOTS = 20;
const SPAWN_EVERY = 1.1; // seconds between releases
const SEED_LIFE = 9;     // seconds a seed stays airborne
const RISE = 52;         // px/s base climb
const GUST_CYCLE = 6.5;  // seconds from updraft crest to crest
const UPDRAFT = 70;      // extra px/s of climb at a gust crest
const LATERAL = 60;      // extra px/s of crosswind at a gust crest
const FILAMENTS = 12;    // filaments in each pappus crown
const CROWN = 1.5;       // crown radius as a multiple of seed size
const HEADS = [
  { x: 0.15, y: 0.62, s: 1.5 },
  { x: 0.63, y: 0.74, s: 1.05 },
];
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;

function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const aloftEl = document.querySelector('[data-aloft]');
const liftEl = document.querySelector('[data-lift]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
let bg = null;
let heads = null;
const seeds = {
  active: new Uint8Array(SEED_SLOTS),
  x: new Float32Array(SEED_SLOTS),
  y: new Float32Array(SEED_SLOTS),
  vx: new Float32Array(SEED_SLOTS),
  vy: new Float32Array(SEED_SLOTS),
  tilt: new Float32Array(SEED_SLOTS),
  age: new Float32Array(SEED_SLOTS),
  life: new Float32Array(SEED_SLOTS),
  size: new Float32Array(SEED_SLOTS),
  phase: new Float32Array(SEED_SLOTS),
  head: new Uint8Array(SEED_SLOTS),
};
const rand = mulberry(101);
let spawnClock = 0.6;
let nextHead = 0;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.3, Math.min(width / 1280, height / 720)));

  bg = document.createElement('canvas');
  bg.width = canvas.width;
  bg.height = canvas.height;
  const g = bg.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sky = g.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#f0f4e2');
  sky.addColorStop(0.62, '#e7eed6');
  sky.addColorStop(1, '#dbe7c6');
  g.fillStyle = sky;
  g.fillRect(0, 0, width, height);
  const haze = g.createRadialGradient(width * 0.82, height * 0.1, 0, width * 0.82, height * 0.1, width * 0.42);
  haze.addColorStop(0, 'rgba(255, 253, 236, 0.9)');
  haze.addColorStop(1, 'rgba(255, 253, 236, 0)');
  g.fillStyle = haze;
  g.fillRect(0, 0, width, height);
  g.fillStyle = '#d3e0b8';
  g.fillRect(0, height * 0.93, width, height * 0.07);
  const vig = g.createRadialGradient(width / 2, height * 0.44, height * 0.34, width / 2, height * 0.5, Math.max(width, height) * 0.8);
  vig.addColorStop(0, 'rgba(84, 104, 60, 0)');
  vig.addColorStop(1, 'rgba(84, 104, 60, 0.12)');
  g.fillStyle = vig;
  g.fillRect(0, 0, width, height);

  // Stems and seed heads, drawn once into their own canvas.
  heads = document.createElement('canvas');
  heads.width = canvas.width;
  heads.height = canvas.height;
  const q = heads.getContext('2d');
  q.setTransform(DPR, 0, 0, DPR, 0, 0);
  q.lineCap = 'round';
  const u = unit;
  HEADS.forEach((h, hi) => {
    const hx = h.x * width;
    const hy = h.y * height;
    const baseX = hx + (hi === 0 ? 90 : -60) * u;
    const n = 24;
    let px = baseX, py = height + 30;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const mt = 1 - t;
      const x = mt * mt * mt * baseX + 3 * mt * mt * t * (baseX + (hx - baseX) * 0.4) + 3 * mt * t * t * hx + t * t * t * hx;
      const y = mt * mt * mt * (height + 30) + 3 * mt * mt * t * (height * 0.9) + 3 * mt * t * t * (hy - height * 0.06) + t * t * t * hy;
      q.strokeStyle = '#7c8f56';
      q.lineWidth = (4.2 - 2.6 * t) * u * h.s;
      q.beginPath();
      q.moveTo(px, py);
      q.lineTo(x, y);
      q.stroke();
      px = x;
      py = y;
    }
    // A small peduncle bulb where the head sits.
    q.fillStyle = '#6d8049';
    q.beginPath();
    q.arc(hx, hy + 16 * u * h.s, 4.5 * u * h.s, 0, TAU);
    q.fill();
    // The pappus ball.
    const r = 34 * u * h.s;
    q.strokeStyle = 'rgba(214, 219, 196, 0.95)';
    q.lineWidth = 1;
    q.beginPath();
    for (let f = 0; f < 46; f++) {
      const a = (f / 46) * TAU;
      const rr = r * (0.72 + ((f * 37) % 10) / 34);
      q.moveTo(hx + Math.cos(a) * 3 * u, hy + Math.sin(a) * 3 * u);
      q.lineTo(hx + Math.cos(a) * rr, hy + Math.sin(a) * rr);
    }
    q.stroke();
    q.beginPath();
    q.arc(hx, hy, r, 0, TAU);
    q.strokeStyle = 'rgba(214, 219, 196, 0.35)';
    q.stroke();
    q.fillStyle = 'rgba(150, 158, 120, 0.9)';
    q.beginPath();
    q.arc(hx, hy, 4 * u * h.s, 0, TAU);
    q.fill();
  });

  if (seeds.age[0] === 0 && !seeds.active[0]) {
    // Warm start: a few seeds already mid-flight so the first frame shows the effect.
    for (let i = 0; i < 7; i++) {
      seeds.active[i] = 1;
      seeds.head[i] = i % 2;
      const h = HEADS[i % 2];
      seeds.x[i] = h.x * width + (rand() - 0.5) * 160;
      seeds.y[i] = h.y * height - rand() * height * 0.42;
      seeds.vx[i] = 10;
      seeds.vy[i] = -RISE;
      seeds.age[i] = rand() * SEED_LIFE * 0.6;
      seeds.life[i] = SEED_LIFE * (0.75 + rand() * 0.5);
      seeds.size[i] = (10.5 + rand() * 3) * unit * h.s * 0.8;
      seeds.phase[i] = rand() * TAU;
    }
  }
}

function spawnSeed(t) {
  for (let i = 0; i < SEED_SLOTS; i++) {
    if (seeds.active[i]) continue;
    const hi = nextHead;
    nextHead = 1 - nextHead;
    const h = HEADS[hi];
    seeds.active[i] = 1;
    seeds.head[i] = hi;
    seeds.x[i] = h.x * width + (rand() - 0.5) * 14 * unit;
    seeds.y[i] = h.y * height + 10 * unit;
    seeds.vx[i] = (rand() - 0.5) * 16;
    seeds.vy[i] = -RISE * 0.4;
    seeds.age[i] = 0;
    seeds.life[i] = SEED_LIFE * (0.75 + rand() * 0.5);
    seeds.size[i] = (10.5 + rand() * 3) * unit * h.s * 0.8;
    seeds.phase[i] = rand() * TAU;
    return;
  }
}

function windAt(t) {
  const gust = Math.pow(Math.max(0, Math.sin((t * TAU) / GUST_CYCLE)), 2.5);
  return { wx: 14 + gust * LATERAL + Math.sin(t * 0.5) * 10, up: gust * UPDRAFT, gust };
}

let last = 0;
let uiClock = 1;
let aloft = 0;

function render(now) {
  const t = now / 1000;
  const dt = Math.min(0.2, Math.max(0, t - last));
  last = t;

  ctx.drawImage(bg, 0, 0, width, height);
  ctx.drawImage(heads, 0, 0, width, height);

  spawnClock += dt;
  if (spawnClock > SPAWN_EVERY) {
    spawnClock = 0;
    spawnSeed(t);
  }

  const { wx, up } = windAt(t);
  aloft = 0;
  for (let i = 0; i < SEED_SLOTS; i++) {
    if (!seeds.active[i]) continue;
    seeds.age[i] += dt;
    if (seeds.age[i] >= seeds.life[i] || seeds.y[i] < -50) {
      seeds.active[i] = 0;
      continue;
    }
    const tx = wx * 0.85 + Math.sin(t * 0.7 + seeds.phase[i]) * 16;
    const ty = -(RISE * (0.85 + 0.3 * Math.sin(t * 0.4 + seeds.phase[i] * 3)) + up);
    seeds.vx[i] += (tx - seeds.vx[i]) * Math.min(1, dt * 1.1);
    seeds.vy[i] += (ty - seeds.vy[i]) * Math.min(1, dt * 1.1);
    seeds.x[i] += seeds.vx[i] * dt;
    seeds.y[i] += seeds.vy[i] * dt;
    if (seeds.x[i] < -60) seeds.x[i] += width + 120;
    else if (seeds.x[i] > width + 60) seeds.x[i] -= width + 120;
    seeds.tilt[i] = Math.max(-0.4, Math.min(0.4, seeds.vx[i] * 0.005)) + Math.sin(t * 1.2 + seeds.phase[i]) * 0.05;

    const age = seeds.age[i];
    const alpha = Math.min(1, age / 0.6) * Math.min(1, Math.max(0, (seeds.life[i] - age) / 1.4));
    const s = seeds.size[i];
    ctx.save();
    ctx.translate(seeds.x[i], seeds.y[i]);
    ctx.rotate(seeds.tilt[i]);
    ctx.globalAlpha = alpha * 0.9;
    ctx.strokeStyle = 'rgba(122, 132, 100, 0.85)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let f = 0; f < FILAMENTS; f++) {
      const a = Math.PI + (f / (FILAMENTS - 1)) * Math.PI;
      ctx.moveTo(0, -s * 0.1);
      ctx.lineTo(Math.cos(a) * s * CROWN, Math.sin(a) * s * CROWN);
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -s * 0.1, s * CROWN, Math.PI, TAU);
    ctx.strokeStyle = 'rgba(122, 132, 100, 0.4)';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.1);
    ctx.lineTo(0, s * 1.15);
    ctx.strokeStyle = 'rgba(110, 115, 90, 0.9)';
    ctx.stroke();
    ctx.fillStyle = '#4a4f38';
    ctx.beginPath();
    ctx.ellipse(0, s * 1.35, s * 0.2, s * 0.42, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    aloft++;
  }
  ctx.globalAlpha = 1;

  uiClock += dt;
  if (uiClock > 0.12) {
    uiClock = 0;
    aloftEl.textContent = String(aloft);
    liftEl.textContent = (up / 40).toFixed(1) + ' m/s';
  }
}

layout();
new ResizeObserver(layout).observe(hero);

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
