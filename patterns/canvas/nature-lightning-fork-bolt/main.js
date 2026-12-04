/**
 * Branching lightning by dielectric breakdown. A leader channel grows from the cloud base
 * by iterative midpoint displacement and spawns stepped branches; the finished channel
 * flickers on a held envelope and decays, while slanted rain and drifting clouds keep the
 * sky alive between strikes. Everything but the rain is a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GROW = 0.34;          // seconds for the leader to finish branching
const HOLD = 1.05;          // seconds the channel flickers at full strength
const DECAY = 0.55;         // seconds to fade the channel out
const REST = 1.0;           // base seconds of dark sky between strikes
const ROUGHNESS = 0.38;     // midpoint displacement as a share of segment length
const BRANCH_CHANCE = 0.17; // chance a channel vertex spawns a branch
const BRANCH_MAX = 6;       // branches per bolt
const RAIN_COUNT = 300;
const WIND = -0.18;         // rain slant, x per y
const FLASH_LIFT = 0.55;    // how strongly a strike lights the clouds
// ---------------------------------------------------------------------------------------------

const LIFE = GROW + HOLD + DECAY;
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
const strikesEl = document.querySelector('[data-strikes]');
const peakEl = document.querySelector('[data-peak]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
let cloudH = 1;
let bg = null;
let cloudDark = null;
let cloudLit = null;
let glow = null;
let ridge = [];
const drops = {
  x: new Float32Array(RAIN_COUNT),
  y: new Float32Array(RAIN_COUNT),
  s: new Float32Array(RAIN_COUNT),
  l: new Float32Array(RAIN_COUNT),
};

const SLOTS = [
  { salt: 11, offset: 0.25, period: LIFE + REST, scale: 1, alpha: 1 },
  { salt: 53, offset: 1.75, period: (LIFE + REST) * 1.31, scale: 0.55, alpha: 0.55 },
];
for (const slot of SLOTS) slot.cache = { idx: -1, geo: null, ka: 0 };

function ridgeY(x) {
  const step = 96;
  const i = Math.max(0, Math.min(ridge.length - 2, Math.floor(x / step)));
  const f = Math.max(0, Math.min(1, x / step - i));
  return ridge[i] + (ridge[i + 1] - ridge[i]) * f;
}

function displaceLine(x0, y0, x1, y1, iterations, rand) {
  let pts = [x0, y0, x1, y1];
  for (let it = 0; it < iterations; it++) {
    const out = [pts[0], pts[1]];
    for (let i = 2; i < pts.length; i += 2) {
      const px = pts[i - 2], py = pts[i - 1];
      const qx = pts[i], qy = pts[i + 1];
      const dx = qx - px, dy = qy - py;
      const len = Math.hypot(dx, dy) || 1;
      const off = (rand() - 0.5) * 2 * ROUGHNESS * len;
      out.push((px + qx) / 2 - (dy / len) * off, (py + qy) / 2 + (dx / len) * off, qx, qy);
    }
    pts = out;
  }
  return pts;
}

function buildBolt(rand, scale) {
  const topX = width * (0.14 + rand() * 0.72);
  const topY = height * (0.16 + rand() * 0.1);
  const endX = Math.min(width * 0.96, Math.max(width * 0.04, topX + (rand() - 0.5) * width * 0.34));
  const endY = ridgeY(endX) - 6;
  const baseW = 3.4 * scale * unit;
  const polys = [{ pts: displaceLine(topX, topY, endX, endY, 6, rand), w: baseW, delay: 0, span: 0.42 }];
  const main = polys[0].pts;
  const n = main.length / 2;
  let branches = 0;
  for (let i = 5; i < n - 3 && branches < BRANCH_MAX; i += 3) {
    if (rand() > BRANCH_CHANCE) continue;
    const ax = main[i * 2], ay = main[i * 2 + 1];
    const bx = main[(i + 1) * 2], by = main[(i + 1) * 2 + 1];
    const ang = Math.atan2(by - ay, bx - ax) + (rand() < 0.5 ? -1 : 1) * (0.35 + rand() * 0.55);
    const len = ((n - i) / n) * height * 0.32 * (0.4 + rand() * 0.6);
    polys.push({
      pts: displaceLine(ax, ay, ax + Math.cos(ang) * len, ay + Math.sin(ang) * len, 4, rand),
      w: baseW * 0.42,
      delay: 0.1 + (i / n) * 0.34,
      span: 0.3,
    });
    branches++;
  }
  return { polys, flashX: topX, flashY: topY };
}

function envelope(age) {
  if (age <= 0 || age >= LIFE) return 0;
  const grow = Math.min(1, age / GROW);
  const decay = age < GROW + HOLD ? 1 : Math.max(0, 1 - (age - GROW - HOLD) / DECAY);
  const flick = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(age * 43.7) * Math.sin(age * 19.3 + 1.7));
  return grow * grow * decay * flick;
}

function addPolyline(pts, frac) {
  const n = pts.length / 2;
  const full = Math.min(n - 1, Math.floor(frac * (n - 1)));
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 1; i <= full; i++) ctx.lineTo(pts[i * 2], pts[i * 2 + 1]);
  if (full < n - 1) {
    const t = frac * (n - 1) - full;
    const ax = pts[full * 2], ay = pts[full * 2 + 1];
    ctx.lineTo(ax + (pts[full * 2 + 2] - ax) * t, ay + (pts[full * 2 + 3] - ay) * t);
  }
}

const PASSES = [
  { w: 7.5, a: 0.12, c: '#8fb0ee' },
  { w: 3.4, a: 0.32, c: '#c9dcff' },
  { w: 1.5, a: 0.95, c: '#f5f9ff' },
];

function drawBolt(geo, env, slot, age) {
  const p = Math.min(1, age / GROW);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const pass of PASSES) {
    ctx.beginPath();
    for (const poly of geo.polys) {
      const frac = (p - poly.delay) / poly.span;
      if (frac <= 0) continue;
      addPolyline(poly.pts, Math.min(1, frac));
    }
    ctx.globalAlpha = pass.a * env * slot.alpha;
    ctx.lineWidth = pass.w * slot.scale * unit;
    ctx.strokeStyle = pass.c;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.3, Math.min(width / 1280, height / 720)));
  cloudH = height * 0.5;

  ridge = [];
  const jitter = mulberry(7);
  const count = Math.ceil(width / 96) + 2;
  for (let i = 0; i <= count; i++) {
    const x = i * 96;
    ridge.push(height * (0.855 + 0.035 * Math.sin(x * 0.004 + 1.3) + 0.02 * Math.sin(x * 0.011 + 4.1) + (jitter() - 0.5) * 0.02));
  }

  bg = document.createElement('canvas');
  bg.width = canvas.width;
  bg.height = canvas.height;
  const g = bg.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sky = g.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#0a0e15');
  sky.addColorStop(0.55, '#141b28');
  sky.addColorStop(1, '#233145');
  g.fillStyle = sky;
  g.fillRect(0, 0, width, height);
  g.beginPath();
  g.moveTo(0, height);
  for (let i = 0; i < ridge.length; i++) g.lineTo(i * 96, ridge[i]);
  g.lineTo(width, height);
  g.closePath();
  g.fillStyle = '#070a10';
  g.fill();
  const vig = g.createRadialGradient(width / 2, height * 0.42, height * 0.3, width / 2, height * 0.5, Math.max(width, height) * 0.75);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(2, 4, 8, 0.55)');
  g.fillStyle = vig;
  g.fillRect(0, 0, width, height);

  const blobs = [];
  const cr = mulberry(21);
  for (let i = 0; i < 46; i++) blobs.push({ x: cr(), y: cr() * 0.42, r: 0.05 + cr() * 0.13, a: 0.09 + cr() * 0.15 });
  const makeClouds = (color) => {
    const c = document.createElement('canvas');
    c.width = canvas.width;
    c.height = Math.max(2, Math.round(cloudH * DPR));
    const q = c.getContext('2d');
    q.setTransform(DPR, 0, 0, DPR, 0, 0);
    for (const b of blobs) {
      const x = b.x * width, y = b.y * height, r = b.r * width;
      const grad = q.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, color.replace('$', b.a.toFixed(3)));
      grad.addColorStop(1, color.replace('$', '0'));
      q.fillStyle = grad;
      q.beginPath();
      q.arc(x, y, r, 0, TAU);
      q.fill();
    }
    return c;
  };
  cloudDark = makeClouds('rgba(43, 55, 76, $)');
  cloudLit = makeClouds('rgba(134, 163, 208, $)');

  glow = document.createElement('canvas');
  glow.width = 256;
  glow.height = 256;
  const q2 = glow.getContext('2d');
  const grad = q2.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, 'rgba(205, 222, 255, 0.9)');
  grad.addColorStop(0.4, 'rgba(150, 180, 240, 0.32)');
  grad.addColorStop(1, 'rgba(120, 150, 220, 0)');
  q2.fillStyle = grad;
  q2.fillRect(0, 0, 256, 256);

  for (const slot of SLOTS) slot.cache.idx = -1;

  const dr = mulberry(31);
  for (let i = 0; i < RAIN_COUNT; i++) {
    drops.x[i] = dr() * width;
    drops.y[i] = dr() * height;
    drops.s[i] = (520 + dr() * 420) * unit;
    drops.l[i] = (11 + dr() * 16) * unit;
  }
}

let last = 0;
let uiClock = 1;
let strikes = 0;

function render(now) {
  const t = now / 1000;
  const dt = Math.min(0.25, Math.max(0, t - last));
  last = t;

  ctx.drawImage(bg, 0, 0, width, height);

  const drift = (t * 5 * unit) % width;
  ctx.globalAlpha = 0.92;
  ctx.drawImage(cloudDark, -drift, 0, width, cloudH);
  ctx.drawImage(cloudDark, width - drift, 0, width, cloudH);
  ctx.globalAlpha = 1;

  // Rain: one batched path.
  ctx.beginPath();
  for (let i = 0; i < RAIN_COUNT; i++) {
    let x = drops.x[i] + WIND * drops.s[i] * dt;
    let y = drops.y[i] + drops.s[i] * dt;
    if (y > height + 20) {
      y -= height + 40;
      x = (((x / width) % 1) + 1) % 1 * width;
    }
    if (x < -20) x += width + 40;
    else if (x > width + 20) x -= width + 40;
    drops.x[i] = x;
    drops.y[i] = y;
    const dx = WIND * drops.l[i];
    ctx.moveTo(x - dx, y - drops.l[i]);
    ctx.lineTo(x, y);
  }
  ctx.strokeStyle = 'rgba(176, 192, 216, 0.3)';
  ctx.lineWidth = 1;
  ctx.stroke();

  let lit = 0;
  for (const slot of SLOTS) {
    const local = t - slot.offset;
    const idx = Math.floor(local / slot.period);
    if (idx < 0) continue;
    const age = local - idx * slot.period;
    const env = envelope(age) * slot.alpha;
    if (env <= 0.01) continue;
    lit += env;
    if (slot.cache.idx !== idx) {
      const rand = mulberry(idx * 2657 + slot.salt);
      slot.cache.idx = idx;
      slot.cache.geo = buildBolt(rand, slot.scale);
      slot.cache.ka = (9 + rand() * 26) * slot.scale;
      strikes++;
    }
    const pop = Math.max(0, 1 - age * 6);
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = Math.min(1, env * 0.5 + pop * 0.4);
    const gs = height * (0.75 + pop * 0.25) * slot.scale;
    ctx.drawImage(glow, slot.cache.geo.flashX - gs / 2, slot.cache.geo.flashY - gs / 2, gs, gs);
    ctx.globalCompositeOperation = 'source-over';
    drawBolt(slot.cache.geo, env, slot, age);
  }

  lit = Math.min(1, lit);
  if (lit > 0.02) {
    ctx.globalAlpha = lit * FLASH_LIFT;
    ctx.drawImage(cloudLit, -drift, 0, width, cloudH);
    ctx.drawImage(cloudLit, width - drift, 0, width, cloudH);
    ctx.globalAlpha = 1;
  }

  uiClock += dt;
  if (uiClock > 0.12) {
    uiClock = 0;
    strikesEl.textContent = String(Math.min(999, strikes)).padStart(3, '0');
    peakEl.textContent = SLOTS[0].cache.ka.toFixed(1) + ' kA';
  }
}

layout();
new ResizeObserver(layout).observe(hero);

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
