/**
 * Neon sign over a flooded street. The sign is baked once — glow included — into an
 * offscreen texture after the fonts load; the puddle below re-draws it in horizontal strips,
 * each strip sheared sideways by a sine that grows with depth, so the reflection wobbles
 * like water. Raindrops land on a timer, ring the surface with elliptical ripples, and add a
 * local disturbance to the strip shear. The tube occasionally buzzes and dips.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STRIPS = 46;         // horizontal strips in the reflection
const WOBBLE = 1;          // strip shear multiplier
const DROP_EVERY = 0.34;   // seconds between raindrops
const RIPPLE_LIFE = 0.95;  // seconds a ripple lives
const FLICKER_EVERY = 4.2; // seconds between tube buzzes
const STUTTER = 0.9;       // seconds a buzz lasts
const RAIN = 14;           // falling rain streaks
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseEl = document.querySelector('[data-phase]');
const readoutEl = document.querySelector('[data-readout]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let seed = 7712;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

function makeGlow(rgb) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, `rgba(${rgb},1)`);
  grad.addColorStop(0.3, `rgba(${rgb},0.4)`);
  grad.addColorStop(0.65, `rgba(${rgb},0.1)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return c;
}
const GLOW_PINK = makeGlow('255,64,160');

const RAINS = [];
for (let i = 0; i < RAIN; i++) {
  RAINS.push({ x: rnd(), sp: 420 + 380 * rnd(), len: 14 + 18 * rnd(), ph: rnd() * 1000 });
}
const RIPPLES = [];
for (let i = 0; i < 12; i++) RIPPLES.push({ age: 99, x: 0, y: 0, ph: rnd() * TAU });

let width = 1;
let height = 1;
let waterY = 1;
let signTex = null;
let wallGrad = null;
let waterGrad = null;
let dropT = 0.4;
let lastMs = 0;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  waterY = height * 0.46;
  wallGrad = ctx.createLinearGradient(0, 0, 0, waterY);
  wallGrad.addColorStop(0, '#0c0e13');
  wallGrad.addColorStop(1, '#080a0e');
  waterGrad = ctx.createLinearGradient(0, waterY, 0, height);
  waterGrad.addColorStop(0, '#0d1016');
  waterGrad.addColorStop(1, '#141923');
}

function buildSign() {
  const sw = Math.min(700, Math.max(280, Math.round(width * 0.5)));
  signTex = document.createElement('canvas');
  signTex.width = sw;
  signTex.height = Math.round(sw * 0.42);
  const g = signTex.getContext('2d');
  const fs1 = sw * 0.17;
  const fs2 = sw * 0.06;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `italic 700 ${fs1}px "Lora Var", Georgia, serif`;
  g.shadowColor = 'rgba(255,64,160,0.9)';
  g.shadowBlur = fs1 * 0.5;
  g.fillStyle = '#ffd7ec';
  g.fillText('Undertow', sw / 2, signTex.height * 0.4);
  g.fillText('Undertow', sw / 2, signTex.height * 0.4);
  g.strokeStyle = '#7defff';
  g.lineWidth = Math.max(2, fs2 * 0.3);
  g.shadowColor = 'rgba(60,220,255,0.9)';
  g.shadowBlur = fs2 * 0.9;
  g.beginPath();
  g.moveTo(sw * 0.16, signTex.height * 0.68);
  g.quadraticCurveTo(sw * 0.5, signTex.height * 0.8, sw * 0.84, signTex.height * 0.66);
  g.stroke();
  g.font = `600 ${fs2}px "Inter Var", sans-serif`;
  g.fillStyle = '#ffc36b';
  g.shadowColor = 'rgba(255,180,80,0.8)';
  g.shadowBlur = fs2 * 0.7;
  g.fillText('O P E N   T I L L   L A T E', sw / 2, signTex.height * 0.9);
}

function draw(nowMs) {
  const dt = Math.min(0.05, (nowMs - lastMs) / 1000);
  lastMs = nowMs;
  const wall = nowMs / 1000;
  if (!signTex) return;

  dropT -= dt;
  if (dropT <= 0) {
    const r = RIPPLES.find((q) => q.age >= RIPPLE_LIFE);
    if (r) {
      r.age = 0;
      r.x = width * (0.06 + 0.88 * rnd());
      r.y = waterY + rnd() * (height - waterY) * 0.9;
    }
    dropT = DROP_EVERY * (0.6 + 0.8 * rnd());
  }
  let active = 0;
  for (let i = 0; i < RIPPLES.length; i++) {
    const r = RIPPLES[i];
    if (r.age < RIPPLE_LIFE) {
      r.age += dt;
      active++;
    }
  }

  ctx.globalAlpha = 1;
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, width, waterY);
  ctx.globalAlpha = 0.05;
  ctx.strokeStyle = '#2a323e';
  ctx.lineWidth = 1;
  const course = Math.max(26, height * 0.05);
  for (let y = course; y < waterY - 10; y += course) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, waterY, width, height - waterY);
  ctx.globalAlpha = 0.14;
  ctx.strokeStyle = '#46586c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, waterY + 1);
  ctx.lineTo(width, waterY + 1);
  ctx.stroke();

  ctx.globalAlpha = 0.06;
  ctx.strokeStyle = '#5a7086';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < RAINS.length; i++) {
    const r = RAINS[i];
    const y = ((wall * r.sp + r.ph) % (waterY + 160)) - 40;
    ctx.beginPath();
    ctx.moveTo(r.x * width, y);
    ctx.lineTo(r.x * width, y + r.len);
    ctx.stroke();
  }

  const ph2 = wall % FLICKER_EVERY;
  const flick = ph2 < STUTTER ? (Math.sin(wall * 46) > -0.2 ? 1 : 0.3) : 1;
  const glow = (0.86 + 0.14 * Math.sin(wall * 2.1)) * (0.55 + 0.45 * flick);
  const sx = width * 0.62 - signTex.width / 2;
  const sy = waterY * 0.5 - signTex.height / 2;
  ctx.globalAlpha = glow;
  ctx.drawImage(signTex, sx, sy);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.1 * glow;
  ctx.drawImage(GLOW_PINK, width * 0.62 - signTex.width * 0.6, waterY - 40, signTex.width * 1.2, 130);
  ctx.restore();

  const reflH = height - waterY;
  const stripH = reflH / STRIPS;
  const srcH = signTex.height / STRIPS;
  for (let j = 0; j < STRIPS; j++) {
    const depth = j / STRIPS;
    const wob = (Math.sin(j * 0.55 + wall * 2.4) * (1 + depth * 7) + Math.sin(j * 0.21 - wall * 1.4) * (0.6 + depth * 4)) * WOBBLE;
    let extra = 0;
    const sy2 = waterY + j * stripH;
    for (let i = 0; i < RIPPLES.length; i++) {
      const r = RIPPLES[i];
      if (r.age >= RIPPLE_LIFE) continue;
      const dy2 = sy2 - r.y;
      if (dy2 > -90 && dy2 < 90) extra += Math.sin(wall * 22 + r.ph) * 6 * (1 - r.age / RIPPLE_LIFE) * Math.exp(-(dy2 * dy2) / 1200);
    }
    const srcY = signTex.height * (1 - (j + 1) / STRIPS);
    ctx.globalAlpha = Math.max(0, (0.5 - depth * 0.34)) * glow;
    ctx.drawImage(signTex, 0, srcY, signTex.width, srcH + 1, sx + wob + extra, sy2, signTex.width, stripH * 1.5);
  }

  for (let i = 0; i < RIPPLES.length; i++) {
    const r = RIPPLES[i];
    if (r.age >= RIPPLE_LIFE) continue;
    const p = r.age / RIPPLE_LIFE;
    const rr = 4 + r.age * 60;
    ctx.globalAlpha = (1 - p) * 0.32;
    ctx.strokeStyle = '#9fb4d0';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, rr, rr * 0.22, 0, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = (1 - p) * 0.2;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, rr * 0.55, rr * 0.12, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  phaseEl.textContent = flick < 0.5 ? 'flickering' : 'buzzing';
  readoutEl.textContent = `sign ${Math.round(glow * 100)}% · ripples ${active}`;
}

new ResizeObserver(layout).observe(hero);
layout();
Promise.allSettled([
  document.fonts.load('700 80px "Lora Var"'),
  document.fonts.load('600 28px "Inter Var"'),
]).then(() => {
  layout();
  buildSign();
  draw(performance.now());
  requestAnimationFrame(frame);
});
function frame(nowMs) {
  draw(nowMs);
  requestAnimationFrame(frame);
}
