/**
 * Sakura petal drift. Petals fall with their own spin and a flip around their long axis
 * across a pale spring sky, and a soft travelling eddy sweeps through every few seconds,
 * gathering nearby petals into a swirl as it passes. The blossom branch framing the top
 * left corner is pre-rendered once.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PETAL_COUNT = 110;
const FALL = 36;       // px/s a petal sinks on its own
const SWAY = 14;       // px/s of wander added to the fall
const SWIRL_R = 200;   // px radius of the travelling eddy
const SWIRL_PUSH = 95; // tangential px/s at the eddy core
const EDDY_CYCLE = 12; // seconds for the eddy to cross the sky
const TINTS = ['#f3a7c1', '#ef9ab8', '#f6bdd1', '#ec8cae'];
const TINT_BACK = '#f9d7e2';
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
const countEl = document.querySelector('[data-count]');
const eddyEl = document.querySelector('[data-eddy]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
let bg = null;
let branch = null;
const petals = {
  x: new Float32Array(PETAL_COUNT),
  y: new Float32Array(PETAL_COUNT),
  vx: new Float32Array(PETAL_COUNT),
  vy: new Float32Array(PETAL_COUNT),
  rot: new Float32Array(PETAL_COUNT),
  spin: new Float32Array(PETAL_COUNT),
  flip: new Float32Array(PETAL_COUNT),
  flipSpd: new Float32Array(PETAL_COUNT),
  size: new Float32Array(PETAL_COUNT),
  tint: new Uint8Array(PETAL_COUNT),
  phase: new Float32Array(PETAL_COUNT),
};
const eddyPos = { x: 0, y: 0 };
const respawn = mulberry(99);

function petalPath(g, s) {
  g.moveTo(0, -s * 0.66);
  g.quadraticCurveTo(s * 0.22, -s * 1.05, s * 0.34, -s * 0.72);
  g.bezierCurveTo(s * 0.62, -s * 0.18, s * 0.5, s * 0.42, 0, s * 0.92);
  g.bezierCurveTo(-s * 0.5, s * 0.42, -s * 0.62, -s * 0.18, -s * 0.34, -s * 0.72);
  g.quadraticCurveTo(-s * 0.22, -s * 1.05, 0, -s * 0.66);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.3, Math.min(width / 1280, height / 720)));

  // Pale spring sky with a warm haze where the branch hangs.
  bg = document.createElement('canvas');
  bg.width = canvas.width;
  bg.height = canvas.height;
  const g = bg.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sky = g.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#f6e9ec');
  sky.addColorStop(0.6, '#efe4ea');
  sky.addColorStop(1, '#e0e4ec');
  g.fillStyle = sky;
  g.fillRect(0, 0, width, height);
  const haze = g.createRadialGradient(width * 0.12, height * 0.08, 0, width * 0.12, height * 0.08, width * 0.5);
  haze.addColorStop(0, 'rgba(255, 246, 238, 0.9)');
  haze.addColorStop(1, 'rgba(255, 246, 238, 0)');
  g.fillStyle = haze;
  g.fillRect(0, 0, width, height);
  const vig = g.createRadialGradient(width / 2, height * 0.45, height * 0.35, width / 2, height * 0.5, Math.max(width, height) * 0.8);
  vig.addColorStop(0, 'rgba(90, 70, 82, 0)');
  vig.addColorStop(1, 'rgba(90, 70, 82, 0.1)');
  g.fillStyle = vig;
  g.fillRect(0, 0, width, height);

  // Blossom branch, drawn once into its own canvas.
  const bw = Math.round(width * 0.54);
  const bh = Math.round(height * 0.46);
  branch = document.createElement('canvas');
  branch.width = Math.round(bw * DPR);
  branch.height = Math.round(bh * DPR);
  const q = branch.getContext('2d');
  q.setTransform(DPR, 0, 0, DPR, 0, 0);
  const rand = mulberry(5);
  q.strokeStyle = '#533a43';
  q.lineCap = 'round';
  const stem = (x0, y0, c1x, c1y, c2x, c2y, x1, y1, w0, w1) => {
    const n = 22;
    let px = x0, py = y0;
    for (let i = 1; i <= n; i++) {
      const t = i / n, mt = 1 - t;
      const x = mt * mt * mt * x0 + 3 * mt * mt * t * c1x + 3 * mt * t * t * c2x + t * t * t * x1;
      const y = mt * mt * mt * y0 + 3 * mt * mt * t * c1y + 3 * mt * t * t * c2y + t * t * t * y1;
      q.lineWidth = w0 + (w1 - w0) * t;
      q.beginPath();
      q.moveTo(px, py);
      q.lineTo(x, y);
      q.stroke();
      px = x;
      py = y;
    }
  };
  const u = unit;
  stem(-bw * 0.06, bh * 0.18, bw * 0.22, bh * 0.02, bw * 0.34, bh * 0.3, bw * 0.56, bh * 0.26, 9 * u, 2.4 * u);
  stem(bw * 0.3, bh * 0.12, bw * 0.4, bh * 0.3, bw * 0.42, bh * 0.42, bw * 0.5, bh * 0.54, 4 * u, 1.6 * u);
  stem(bw * 0.42, bh * 0.2, bw * 0.52, bh * 0.06, bw * 0.62, bh * 0.16, bw * 0.76, bh * 0.12, 4 * u, 1.4 * u);
  stem(bw * 0.16, bh * 0.1, bw * 0.2, bh * 0.24, bw * 0.28, bh * 0.3, bw * 0.31, bh * 0.46, 3 * u, 1.2 * u);
  const tips = [
    [bw * 0.56, bh * 0.26], [bw * 0.5, bh * 0.54], [bw * 0.76, bh * 0.12],
    [bw * 0.31, bh * 0.46], [bw * 0.64, bh * 0.14], [bw * 0.4, bh * 0.18],
  ];
  for (const [tx, ty] of tips) {
    const cluster = 4 + Math.floor(rand() * 4);
    for (let c = 0; c < cluster; c++) {
      const ang = rand() * TAU;
      const rad = rand() * 26 * u;
      const s = (4.5 + rand() * 3.5) * u;
      q.save();
      q.translate(tx + Math.cos(ang) * rad, ty + Math.sin(ang) * rad);
      q.rotate(rand() * TAU);
      q.fillStyle = TINTS[Math.floor(rand() * TINTS.length)];
      q.beginPath();
      petalPath(q, s);
      q.fill();
      q.restore();
    }
  }

  const rand2 = mulberry(13);
  for (let i = 0; i < PETAL_COUNT; i++) {
    petals.x[i] = rand2() * width;
    petals.y[i] = rand2() * height;
    petals.vx[i] = 0;
    petals.vy[i] = FALL;
    petals.rot[i] = rand2() * TAU;
    petals.spin[i] = (rand2() - 0.5) * 2.4;
    petals.flip[i] = rand2() * TAU;
    petals.flipSpd[i] = 0.7 + rand2() * 1.5;
    petals.size[i] = (6.5 + rand2() * 5.5) * unit;
    petals.tint[i] = Math.floor(rand2() * TINTS.length);
    petals.phase[i] = rand2() * TAU;
  }
}

let last = 0;
let uiClock = 1;

function render(now) {
  const t = now / 1000;
  const dt = Math.min(0.2, Math.max(0, t - last));
  last = t;

  const p = (t / EDDY_CYCLE) % 1;
  eddyPos.x = width * (0.16 + p * 0.68);
  eddyPos.y = height * 0.44 + Math.sin(t * 0.42) * height * 0.07;
  const r2 = SWIRL_R * SWIRL_R;

  ctx.drawImage(bg, 0, 0, width, height);
  ctx.drawImage(branch, 0, 0, width * 0.54, height * 0.46);

  let adrift = 0;
  for (let i = 0; i < PETAL_COUNT; i++) {
    const dx = petals.x[i] - eddyPos.x;
    const dy = petals.y[i] - eddyPos.y;
    const d2 = dx * dx + dy * dy;
    const fall = Math.exp(-d2 / r2);
    const d = Math.sqrt(d2) + 1;
    let vx = petals.vx[i];
    let vy = petals.vy[i];
    vx += ((-dy / d) * SWIRL_PUSH * fall - (dx / d) * 26 * fall - vx * 1.1) * dt;
    vy += ((dx / d) * SWIRL_PUSH * fall - vy * 1.1) * dt;
    vy += (FALL * (0.85 + 0.3 * Math.sin(t * 0.5 + petals.phase[i])) - vy) * dt * 1.4;
    let px = petals.x[i] + (vx + Math.sin(t * 0.6 + petals.phase[i] * 2) * SWAY) * dt;
    let py = petals.y[i] + vy * dt;
    petals.vx[i] = vx;
    petals.vy[i] = vy;
    if (py > height + 24) {
      py = -24;
      px = respawn() * width;
      petals.vx[i] = 0;
      petals.vy[i] = FALL;
    }
    if (px < -30) px += width + 60;
    else if (px > width + 30) px -= width + 60;
    petals.x[i] = px;
    petals.y[i] = py;
    petals.rot[i] += petals.spin[i] * (1 + fall * 3) * dt;
    petals.flip[i] += petals.flipSpd[i] * dt;
    if (py < height) adrift++;

    const c = Math.cos(petals.flip[i]);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(petals.rot[i]);
    ctx.scale(Math.max(0.22, Math.abs(c)), 1);
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = c >= 0 ? TINTS[petals.tint[i]] : TINT_BACK;
    ctx.beginPath();
    petalPath(ctx, petals.size[i]);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  uiClock += dt;
  if (uiClock > 0.12) {
    uiClock = 0;
    countEl.textContent = String(adrift);
    eddyEl.textContent = String(Math.round((eddyPos.x / width) * 100)).padStart(2, '0') + '%';
  }
}

layout();
new ResizeObserver(layout).observe(hero);

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
