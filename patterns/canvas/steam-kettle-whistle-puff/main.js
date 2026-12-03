/**
 * Stovetop steam kettle emitting rhythmic whistle puffs on 2D canvas.
 *
 * A matte-charcoal and brushed-copper kettle sits over a warm induction ring, pulsing
 * distinct rhythmic puffs of pressurized white steam from its angled spout whistle.
 * Between surges the whistle lid settles while detached clouds billow and dissipate skyward.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PUFF_PERIOD = 1.7; // seconds between rhythmic whistle steam surges
const MAX_PUFFS = 190; // pooled steam cloud sprites
const JET_SPEED = 410; // exit velocity from the spout whistle in px/s at 1280x720
const BUOYANCY = 165; // upward lift accelerating steam clouds skyward
const AIR_DRAG = 1.65; // rapid aerodynamic braking turning the jet into billowing clouds
const EXPAND_RATE = 52; // cloud radius growth per second as steam mixes with cool air
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const pulseOut = document.querySelector('[data-pulse]');

// Pre-bake luminous sunlit steam cloud sprite (zero gradients in the frame loop).
const steamSprite = (() => {
  const s = document.createElement('canvas');
  s.width = 96;
  s.height = 96;
  const gctx = s.getContext('2d');
  const grad = gctx.createRadialGradient(44, 42, 4, 48, 48, 48);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.94)');
  grad.addColorStop(0.4, 'rgba(248, 246, 242, 0.56)');
  grad.addColorStop(0.75, 'rgba(232, 229, 224, 0.16)');
  grad.addColorStop(1, 'rgba(220, 218, 214, 0)');
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, 96, 96);
  return s;
})();

let width = 1280;
let height = 720;
let scale = 1;
let simTime = 0;

let seed = 88321;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

const puffs = Array.from({ length: MAX_PUFFS }, () => ({
  active: false,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  r: 12,
  age: 0,
  life: 2.2,
  phase: 0,
}));

const rings = Array.from({ length: 10 }, () => ({
  active: false,
  x: 0,
  y: 0,
  age: 0,
  life: 0.72,
}));

let puffCursor = 0;
let ringCursor = 0;
let emitCarry = 0;
let lastRingStep = -1;

function kettleLayout() {
  const cx = width * 0.62;
  const baseY = height * 0.82;
  return {
    cx,
    baseY,
    spoutX: cx + 114 * scale,
    spoutY: baseY - 122 * scale,
  };
}

function pulseEnvelope(t) {
  // Distinct rhythmic chug-and-pause whistle puffs so detached steam clouds separate visibly.
  const phase = (t % PUFF_PERIOD) / PUFF_PERIOD;
  if (phase > 0.52) return 0;
  return Math.pow(Math.sin((phase / 0.52) * Math.PI), 1.6);
}

function step(dt) {
  simTime += dt;
  const { spoutX, spoutY } = kettleLayout();
  const pulse = pulseEnvelope(simTime);

  // Trigger crisp acoustic whistle rings during active steam bursts.
  const ringStep = Math.floor(simTime / 0.24);
  if (pulse > 0.35 && ringStep !== lastRingStep) {
    lastRingStep = ringStep;
    const rg = rings[ringCursor];
    ringCursor = (ringCursor + 1) % rings.length;
    rg.active = true;
    rg.x = spoutX + 10 * scale;
    rg.y = spoutY - 8 * scale;
    rg.age = 0;
    rg.life = 0.7;
  }

  emitCarry += (3 + pulse * 145) * dt;
  const count = Math.min(22, Math.floor(emitCarry));
  emitCarry -= count;

  const jetAngle = -0.86;
  for (let i = 0; i < count; i++) {
    const p = puffs[puffCursor];
    puffCursor = (puffCursor + 1) % MAX_PUFFS;
    const a = jetAngle + (rand() - 0.5) * (0.24 + pulse * 0.2);
    const spd = JET_SPEED * (0.35 + pulse * 0.95) * (0.78 + rand() * 0.42) * scale;
    p.active = true;
    p.x = spoutX + (rand() - 0.5) * 6 * scale;
    p.y = spoutY + (rand() - 0.5) * 6 * scale;
    p.vx = Math.cos(a) * spd;
    p.vy = Math.sin(a) * spd;
    p.r = (8 + rand() * 7 + pulse * 8) * scale;
    p.age = 0;
    p.life = 1.55 + rand() * 1.1;
    p.phase = rand() * Math.PI * 2;
  }

  const damp = Math.exp(-AIR_DRAG * dt);
  for (let i = 0; i < MAX_PUFFS; i++) {
    const p = puffs[i];
    if (!p.active) continue;
    p.age += dt;
    if (p.age >= p.life) {
      p.active = false;
      continue;
    }
    p.vx *= damp;
    p.vy *= damp;
    const swirl = Math.sin(simTime * 2.6 + p.phase + p.age * 3.4) * 58 * scale;
    p.vx += (swirl + 22 * scale) * dt;
    p.vy -= BUOYANCY * dt * scale;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.r += EXPAND_RATE * (0.72 + p.age * 0.35) * dt * scale;
  }

  for (let i = 0; i < rings.length; i++) {
    const rg = rings[i];
    if (!rg.active) continue;
    rg.age += dt;
    if (rg.age >= rg.life) rg.active = false;
  }
}

function drawKettle(cx, baseY, pulse) {
  const s = scale;
  const rattle = pulse > 0.2 ? Math.sin(simTime * 74) * pulse * 2.4 * s : 0;

  ctx.fillStyle = 'rgba(28, 26, 24, 0.16)';
  ctx.beginPath();
  ctx.ellipse(cx + 6 * s, baseY + 6 * s, 118 * s, 16 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = `rgba(218, 74, 34, ${0.18 + pulse * 0.28})`;
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 2 * s, 96 * s, 10 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, baseY + rattle * 0.45);

  ctx.strokeStyle = '#1d1b19';
  ctx.lineWidth = 13 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, -108 * s, 88 * s, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();

  ctx.strokeStyle = '#8b5736';
  ctx.lineWidth = 10 * s;
  ctx.beginPath();
  ctx.arc(0, -108 * s, 88 * s, Math.PI * 1.32, Math.PI * 1.68);
  ctx.stroke();

  ctx.fillStyle = '#252321';
  ctx.beginPath();
  ctx.moveTo(64 * s, -36 * s);
  ctx.quadraticCurveTo(106 * s, -68 * s, 118 * s, -118 * s);
  ctx.lineTo(103 * s, -126 * s);
  ctx.quadraticCurveTo(86 * s, -90 * s, 54 * s, -72 * s);
  ctx.closePath();
  ctx.fill();

  // Hinged copper whistle cap lifts noticeably during each rhythmic steam puff.
  ctx.save();
  ctx.translate(107 * s, -124 * s);
  ctx.rotate(-0.68 - pulse * 0.52 + rattle * 0.05);
  ctx.fillStyle = '#c87749';
  ctx.fillRect(-4 * s, -5 * s, 22 * s, 7 * s);
  ctx.fillStyle = '#e7a97e';
  ctx.fillRect(-2 * s, -4 * s, 10 * s, 2.5 * s);
  ctx.restore();

  const bodyGrad = ctx.createLinearGradient(-102 * s, 0, 102 * s, 0);
  bodyGrad.addColorStop(0, '#181716');
  bodyGrad.addColorStop(0.28, '#3d3a37');
  bodyGrad.addColorStop(0.45, '#524e4a');
  bodyGrad.addColorStop(0.78, '#232120');
  bodyGrad.addColorStop(1, '#121110');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-98 * s, 0);
  ctx.bezierCurveTo(-104 * s, -68 * s, -66 * s, -122 * s, -34 * s, -126 * s);
  ctx.lineTo(34 * s, -126 * s);
  ctx.bezierCurveTo(66 * s, -122 * s, 104 * s, -68 * s, 98 * s, 0);
  ctx.closePath();
  ctx.fill();

  const copper = ctx.createLinearGradient(-98 * s, 0, 98 * s, 0);
  copper.addColorStop(0, '#6e3b22');
  copper.addColorStop(0.35, '#d48556');
  copper.addColorStop(0.55, '#f0b68b');
  copper.addColorStop(0.85, '#824628');
  copper.addColorStop(1, '#4f2815');
  ctx.fillStyle = copper;
  ctx.fillRect(-95 * s, -13 * s, 190 * s, 13 * s);

  ctx.fillStyle = 'rgba(255, 250, 242, 0.14)';
  ctx.beginPath();
  ctx.ellipse(-38 * s, -62 * s, 14 * s, 44 * s, 0.18, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#2d2a28';
  ctx.beginPath();
  ctx.ellipse(0, -126 * s, 38 * s, 9 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c87749';
  ctx.beginPath();
  ctx.arc(0, -138 * s, 9 * s, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function render() {
  const { cx, baseY } = kettleLayout();
  const pulse = pulseEnvelope(simTime);

  ctx.fillStyle = '#dfd8cd';
  ctx.fillRect(0, 0, width, height);

  const panelX = width * 0.43;
  const panelW = width * 0.53;
  const panelGrad = ctx.createLinearGradient(panelX, 0, panelX, baseY);
  panelGrad.addColorStop(0, '#4f585e');
  panelGrad.addColorStop(0.68, '#6a7276');
  panelGrad.addColorStop(1, '#85837c');
  ctx.fillStyle = panelGrad;
  ctx.fillRect(panelX, height * 0.06, panelW, baseY - height * 0.06);

  ctx.fillStyle = '#cfc7ba';
  ctx.fillRect(0, baseY, width, height - baseY);
  ctx.fillStyle = 'rgba(28, 26, 24, 0.16)';
  ctx.fillRect(0, baseY, width, 1.5);

  for (let i = 0; i < rings.length; i++) {
    const rg = rings[i];
    if (!rg.active) continue;
    const f = rg.age / rg.life;
    const rad = (14 + f * 78) * scale;
    ctx.strokeStyle = `rgba(255, 252, 246, ${(1 - f) * 0.65})`;
    ctx.lineWidth = (2.4 - f * 1.4) * scale;
    ctx.beginPath();
    ctx.arc(rg.x, rg.y, rad, -1.65, -0.05);
    ctx.stroke();
  }

  for (let i = 0; i < MAX_PUFFS; i++) {
    const p = puffs[i];
    if (!p.active) continue;
    const frac = p.age / p.life;
    const fadeIn = Math.min(1, frac * 6);
    const fadeOut = Math.pow(1 - frac, 1.35);
    ctx.globalAlpha = fadeIn * fadeOut * 0.82;
    ctx.drawImage(steamSprite, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
  }
  ctx.globalAlpha = 1;

  drawKettle(cx, baseY, pulse);

  pulseOut.textContent = pulse > 0.3 ? 'WHISTLE PUFF' : 'PRESSURE BUILD';
}

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.min(width / 1280, height / 720);
}

new ResizeObserver(resize).observe(hero);
resize();

for (let i = 0; i < 45; i++) step(0.03);
render();

let lastMs = performance.now();
function frame(nowMs) {
  const wallDt = Math.min(0.45, Math.max(0.001, (nowMs - lastMs) / 1000));
  lastMs = nowMs;

  const subSteps = Math.max(1, Math.min(10, Math.ceil(wallDt / 0.025)));
  const subDt = wallDt / subSteps;
  for (let s = 0; s < subSteps; s++) step(subDt);

  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
