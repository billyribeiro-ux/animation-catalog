/**
 * Campfire with flames and sparks.
 *
 * Combines a static midnight treeline backdrop, charred crossed logs over glowing embers,
 * organic flickering flame tongues, additive glow plumes and turbulent rising sparks with
 * velocity streaks. All radial glows are pre-baked onto small offscreen sprites for fast
 * software rendering.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FLAME_PARTICLES = 68; // glowing additive fire puffs forming the core flame body
const SPARK_COUNT = 64; // bright rising embers drifting upward in convection currents
const SMOKE_COUNT = 16; // faint warm smoke wisps rising above the flames
const WIND_STRENGTH = 24; // horizontal breeze sway in px/s
const WARMUP_SECONDS = 2.6; // seconds simulated before the initial capture
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let fx = 840;
let fy = 520;
let scale = 1;
let simTime = 0;

let seed = 3307;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Pre-bake soft radial sprites once to keep per-frame cost minimal.
function makeRadialSprite(size, stops) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  for (const [offset, color] of stops) grad.addColorStop(offset, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

const glowOuter = makeRadialSprite(128, [
  [0, 'rgba(255, 118, 28, 0.55)'],
  [0.42, 'rgba(218, 62, 12, 0.22)'],
  [1, 'rgba(180, 30, 0, 0)'],
]);
const flameSprite = makeRadialSprite(64, [
  [0, 'rgba(255, 246, 200, 0.92)'],
  [0.32, 'rgba(255, 174, 48, 0.78)'],
  [0.68, 'rgba(232, 68, 16, 0.34)'],
  [1, 'rgba(180, 20, 0, 0)'],
]);
const sparkSprite = makeRadialSprite(24, [
  [0, 'rgba(255, 252, 224, 1)'],
  [0.45, 'rgba(255, 166, 48, 0.72)'],
  [1, 'rgba(255, 80, 12, 0)'],
]);
const smokeSprite = makeRadialSprite(64, [
  [0, 'rgba(128, 108, 98, 0.22)'],
  [0.6, 'rgba(72, 62, 58, 0.08)'],
  [1, 'rgba(40, 36, 34, 0)'],
]);

// Offscreen static night sky, stars, treeline and ground.
const bgCanvas = document.createElement('canvas');
const bgCtx = bgCanvas.getContext('2d');

const flames = [];
const sparks = [];
const smokes = [];

function resetFlame(p, randomAge = false) {
  const spread = (rand() - 0.5) * 86 * scale;
  p.x = fx + spread;
  p.y = fy - (2 + rand() * 16) * scale;
  p.vx = -spread * 0.65 + (rand() - 0.5) * 18;
  p.vy = -(95 + rand() * 115) * scale;
  p.life = 0.52 + rand() * 0.55;
  p.age = randomAge ? rand() * p.life : 0;
  p.size = (26 + rand() * 34) * scale;
  p.phase = rand() * Math.PI * 2;
}

function resetSpark(p, randomAge = false) {
  p.x = fx + (rand() - 0.5) * 88 * scale;
  p.y = fy - (8 + rand() * 28) * scale;
  p.px = p.x;
  p.py = p.y;
  p.vx = (rand() - 0.5) * 75 * scale;
  p.vy = -(105 + rand() * 140) * scale;
  p.life = 1.1 + rand() * 1.7;
  p.age = randomAge ? rand() * p.life : 0;
  p.size = (2.2 + rand() * 3.4) * scale;
  p.freq = 2.5 + rand() * 4.5;
  p.phase = rand() * Math.PI * 2;
}

function resetSmoke(p, randomAge = false) {
  p.x = fx + (rand() - 0.5) * 44 * scale;
  p.y = fy - 135 * scale;
  p.vx = (rand() - 0.5) * 16 * scale;
  p.vy = -(38 + rand() * 28) * scale;
  p.life = 2.4 + rand() * 2.0;
  p.age = randomAge ? rand() * p.life : 0;
  p.size = (48 + rand() * 52) * scale;
}

function initParticles() {
  flames.length = 0;
  sparks.length = 0;
  smokes.length = 0;
  for (let i = 0; i < FLAME_PARTICLES; i++) {
    const p = {};
    resetFlame(p, true);
    flames.push(p);
  }
  for (let i = 0; i < SPARK_COUNT; i++) {
    const p = {};
    resetSpark(p, true);
    sparks.push(p);
  }
  for (let i = 0; i < SMOKE_COUNT; i++) {
    const p = {};
    resetSmoke(p, true);
    smokes.push(p);
  }
}

function paintBackdrop() {
  bgCanvas.width = Math.max(1, Math.round(width));
  bgCanvas.height = Math.max(1, Math.round(height));

  // Clear mountain night sky gradient.
  const sky = bgCtx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#07080d');
  sky.addColorStop(0.54, '#0f1017');
  sky.addColorStop(0.74, '#18120f');
  sky.addColorStop(1, '#0b0807');
  bgCtx.fillStyle = sky;
  bgCtx.fillRect(0, 0, width, height);

  // Quiet starfield in the upper sky.
  let starSeed = 109;
  const srand = () => {
    starSeed = (starSeed * 16807) % 2147483647;
    return (starSeed - 1) / 2147483646;
  };
  for (let i = 0; i < 85; i++) {
    const sx = srand() * width;
    const sy = srand() * height * 0.52;
    const sr = 0.6 + srand() * 1.25;
    bgCtx.fillStyle = `rgba(235, 232, 224, ${0.18 + srand() * 0.52})`;
    bgCtx.beginPath();
    bgCtx.arc(sx, sy, sr, 0, Math.PI * 2);
    bgCtx.fill();
  }

  // Distant pine treeline silhouette.
  const horizon = fy - 42 * scale;
  bgCtx.fillStyle = '#09090b';
  bgCtx.beginPath();
  bgCtx.moveTo(0, height);
  bgCtx.lineTo(0, horizon);
  for (let x = 0; x <= width + 30; x += 26) {
    const treeH = 18 + ((Math.sin(x * 0.043) * 0.5 + 0.5) * 44 + (Math.cos(x * 0.11) * 0.5 + 0.5) * 26) * scale;
    bgCtx.lineTo(x + 13, horizon - treeH);
    bgCtx.lineTo(x + 26, horizon - 4 * scale);
  }
  bgCtx.lineTo(width, height);
  bgCtx.closePath();
  bgCtx.fill();

  // Dark forest floor clearing.
  const ground = bgCtx.createLinearGradient(0, horizon, 0, height);
  ground.addColorStop(0, '#0f0c0a');
  ground.addColorStop(1, '#080605');
  bgCtx.fillStyle = ground;
  bgCtx.fillRect(0, horizon + 12 * scale, width, height - horizon);
}

function stepPhysics(dt) {
  simTime += dt;
  const gust = Math.sin(simTime * 2.1) * WIND_STRENGTH + Math.cos(simTime * 4.7) * (WIND_STRENGTH * 0.45);

  for (let i = 0; i < flames.length; i++) {
    const p = flames[i];
    p.age += dt;
    if (p.age >= p.life) {
      resetFlame(p, false);
      continue;
    }
    const t = p.age / p.life;
    // Pull inward toward the flame tip while swaying in the breeze.
    p.vx += ((fx - p.x) * 2.4 + gust * (0.4 + t * 1.4)) * dt;
    p.vx *= Math.max(0, 1 - dt * 1.8);
    p.vy -= 42 * scale * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }

  for (let i = 0; i < sparks.length; i++) {
    const p = sparks[i];
    p.age += dt;
    if (p.age >= p.life) {
      resetSpark(p, false);
      continue;
    }
    p.px = p.x;
    p.py = p.y;
    const swirl = Math.sin(simTime * p.freq + p.phase) * 78 * scale;
    p.vx += (gust * 0.8 + swirl) * dt;
    p.vx *= Math.max(0, 1 - dt * 1.5);
    p.vy *= Math.max(0, 1 - dt * 0.25);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }

  for (let i = 0; i < smokes.length; i++) {
    const p = smokes[i];
    p.age += dt;
    if (p.age >= p.life) {
      resetSmoke(p, false);
      continue;
    }
    p.vx += gust * 0.35 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
}

function drawFlameTongue(offsetX, widthMul, heightMul, phase, fill) {
  const sway1 = Math.sin(simTime * 5.6 + phase) * 18 * scale + Math.sin(simTime * 11.2 + phase) * 7 * scale;
  const sway2 = Math.cos(simTime * 7.1 + phase * 1.4) * 12 * scale;
  const h = (148 + Math.sin(simTime * 8.4 + phase) * 22) * heightMul * scale;
  const w = 56 * widthMul * scale;
  const bx = fx + offsetX * scale;
  const by = fy + 4 * scale;

  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(bx - w, by);
  ctx.bezierCurveTo(bx - w * 1.05, by - h * 0.38, bx - w * 0.35 + sway2, by - h * 0.72, bx + sway1, by - h);
  ctx.bezierCurveTo(bx + w * 0.35 + sway2, by - h * 0.72, bx + w * 1.05, by - h * 0.38, bx + w, by);
  ctx.closePath();
  ctx.fill();
}

function drawLogsAndStones(flicker) {
  // Warm firelight pool on the ground around the pit.
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.72 + flicker * 0.25;
  const poolW = 540 * scale;
  const poolH = 220 * scale;
  ctx.drawImage(glowOuter, fx - poolW * 0.5, fy - poolH * 0.32, poolW, poolH);
  ctx.restore();

  // Ring of river stones around the hearth.
  const stones = [
    [-112, 16, 26, 14], [-86, 28, 30, 16], [-48, 36, 32, 17],
    [0, 39, 34, 17], [46, 35, 31, 16], [84, 27, 29, 15], [112, 14, 25, 14],
  ];
  for (const [sx, sy, rx, ry] of stones) {
    ctx.fillStyle = '#1f1916';
    ctx.beginPath();
    ctx.ellipse(fx + sx * scale, fy + sy * scale, rx * scale, ry * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    // Warm firelight rim on the inner face of each stone.
    ctx.strokeStyle = `rgba(255, 134, 52, ${0.26 + flicker * 0.18})`;
    ctx.lineWidth = 1.6 * scale;
    ctx.beginPath();
    ctx.ellipse(fx + sx * scale, fy + sy * scale, rx * scale * 0.92, ry * scale * 0.88, 0, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
  }

  // Glowing bed of coals under the logs.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.78 + flicker * 0.22;
  ctx.drawImage(flameSprite, fx - 92 * scale, fy - 18 * scale, 184 * scale, 56 * scale);
  ctx.restore();

  // Crossed seasoned logs with glowing charred edges.
  const drawLog = (x1, y1, x2, y2, thickness) => {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineWidth = thickness * scale;
    ctx.strokeStyle = '#231610';
    ctx.beginPath();
    ctx.moveTo(fx + x1 * scale, fy + y1 * scale);
    ctx.lineTo(fx + x2 * scale, fy + y2 * scale);
    ctx.stroke();

    // Inner incandescent edge facing the fire.
    ctx.lineWidth = thickness * 0.28 * scale;
    ctx.strokeStyle = `rgba(255, 118, 32, ${0.58 + flicker * 0.34})`;
    ctx.beginPath();
    ctx.moveTo(fx + (x1 * 0.65) * scale, fy + (y1 - 3) * scale);
    ctx.lineTo(fx + (x2 * 0.65) * scale, fy + (y2 - 3) * scale);
    ctx.stroke();
    ctx.restore();
  };

  drawLog(-98, 20, 74, -8, 22);
  drawLog(96, 22, -72, -6, 22);
  drawLog(-62, 26, 68, 16, 19);
}

function render() {
  const flicker = 0.5 + 0.3 * Math.sin(simTime * 9.3) + 0.2 * Math.cos(simTime * 16.7);

  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(bgCanvas, 0, 0, width, height);

  // Ambient firelight glow illuminating the night air.
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = 0.56 + flicker * 0.24;
  const aura = (480 + flicker * 55) * scale;
  ctx.drawImage(glowOuter, fx - aura * 0.5, fy - aura * 0.64, aura, aura);
  ctx.restore();

  // Soft rising smoke behind the flames.
  for (let i = 0; i < smokes.length; i++) {
    const p = smokes[i];
    const t = p.age / p.life;
    const s = p.size * (0.7 + t * 1.6);
    ctx.globalAlpha = Math.sin(t * Math.PI) * 0.52;
    ctx.drawImage(smokeSprite, p.x - s * 0.5, p.y - s * 0.5, s, s);
  }
  ctx.globalAlpha = 1;

  // Stones, glowing embers and crossed logs.
  drawLogsAndStones(flicker);

  // Sculpted flickering flame tongues + additive fire plumes.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  drawFlameTongue(-24, 0.85, 0.92, 0.4, 'rgba(225, 58, 12, 0.72)');
  drawFlameTongue(22, 0.88, 0.96, 2.2, 'rgba(232, 66, 14, 0.72)');
  drawFlameTongue(0, 1.05, 1.18, 1.1, 'rgba(255, 126, 24, 0.82)');
  drawFlameTongue(-8, 0.62, 0.78, 3.6, 'rgba(255, 204, 68, 0.86)');
  drawFlameTongue(6, 0.42, 0.55, 5.1, 'rgba(255, 248, 206, 0.90)');

  for (let i = 0; i < flames.length; i++) {
    const p = flames[i];
    const t = p.age / p.life;
    const s = p.size * (1.15 - t * 0.72);
    ctx.globalAlpha = (1 - t) * (0.52 + 0.28 * Math.sin(t * Math.PI));
    ctx.drawImage(flameSprite, p.x - s * 0.5, p.y - s * 0.62, s, s * 1.28);
  }

  // Bright sparks with motion streaks.
  for (let i = 0; i < sparks.length; i++) {
    const p = sparks[i];
    const t = p.age / p.life;
    const alpha = Math.max(0, 1 - t * t);
    const tailX = p.x - p.vx * 0.042;
    const tailY = p.y - p.vy * 0.042;

    ctx.globalAlpha = alpha * 0.9;
    ctx.strokeStyle = t < 0.45 ? '#ffe39a' : '#ff7b24';
    ctx.lineWidth = Math.max(1, p.size * 0.42 * (1 - t * 0.5));
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();

    const haloSize = p.size * 3.4 * (1 - t * 0.45);
    ctx.globalAlpha = alpha;
    ctx.drawImage(sparkSprite, p.x - haloSize * 0.5, p.y - haloSize * 0.5, haloSize, haloSize);
  }
  ctx.restore();
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  scale = Math.max(0.68, Math.min(1.25, Math.min(width / 1280, height / 720)));
  fx = width >= 900 ? width * 0.67 : width * 0.5;
  fy = height * 0.74;

  paintBackdrop();
  initParticles();
  const steps = Math.round(WARMUP_SECONDS / 0.02);
  for (let i = 0; i < steps; i++) stepPhysics(0.02);
  render();
}

new ResizeObserver(layout).observe(hero);
layout();

let lastTime = performance.now();
function frame(now) {
  const elapsed = Math.min(0.45, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const substeps = Math.max(1, Math.min(18, Math.ceil(elapsed / 0.02)));
  const dt = elapsed / substeps;
  for (let i = 0; i < substeps; i++) stepPhysics(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
