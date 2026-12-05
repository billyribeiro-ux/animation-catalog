/**
 * Forge bellows: dragging the handle compresses the bag and drives a blast of air into the
 * ember bed. Every stroke raises the heat, so the coals flare, the glow widens and sparks
 * stream off the fire while the pointer is still moving; on release the bag springs open
 * and the heat slowly decays.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STROKE = 210; // px of handle travel for a full compression, at unit scale
const GRIP_SLIDE = 46; // px the handle itself slides at full compression
const HEAT_MIN = 0.3; // resting heat of the bed
const HEAT_PER_STROKE = 1.15; // heat gained per unit of compression
const HEAT_DECAY = 0.055; // heat lost per second at rest
const COALS = 26;
const SPARK_GRAVITY = 420;
// ----------------------------------------------------------------------------------------------

const stage = document.querySelector('.forge');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const grip = document.querySelector('[data-grip]');
const blastEl = document.querySelector('[data-blast]');
const heatEl = document.querySelector('[data-heat]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

const geo = {};
function layout() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const s = Math.max(0.6, Math.min(1.2, Math.min(width / 1280, height / 720)));
  geo.s = s;
  geo.left = Math.max(70, width * 0.12);
  geo.right = Math.max(geo.left + 320 * s, width * 0.42);
  geo.yB = height * 0.7; // top edge of the bottom board
  geo.gapOpen = 64 * s;
  geo.thick = 12 * s;
  geo.hearthX = geo.right + 28 * s;
  geo.hearthW = 215 * s;
  geo.hearthTop = height * 0.46;
  geo.hearthBase = height * 0.76;
  geo.coalY = geo.hearthBase - 22 * s;
  geo.coalCx = geo.hearthX + geo.hearthW / 2;
  grip.style.left = `${Math.round(geo.left - 66)}px`;
  grip.style.top = `${Math.round(geo.yB - geo.gapOpen * 0.55 - 20)}px`;
}
new ResizeObserver(layout).observe(stage);
layout();

// The ember bed: fixed cluster offsets, placed relative to the hearth.
const coals = [];
let seed = 11;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < COALS; i++) {
  coals.push({
    dx: (rand() - 0.5) * 150,
    dy: (rand() - 0.5) * 26,
    r: 3.5 + rand() * 4.5,
    phase: rand() * Math.PI * 2,
    rate: 4 + rand() * 5,
  });
}

// Heat colour ramp, from dead coal to white-hot.
const ramp = [];
for (let i = 0; i < 16; i++) {
  const f = i / 15;
  const a = [43, 15, 6];
  const b = [255, 90, 31];
  const c = [255, 217, 138];
  const mix = f < 0.6 ? 0 : (f - 0.6) / 0.4;
  const base = [];
  for (let j = 0; j < 3; j++) {
    const warm = a[j] + (b[j] - a[j]) * (f / 0.6);
    base.push(Math.round(warm + (c[j] - warm) * mix));
  }
  ramp.push(`rgb(${base[0]}, ${base[1]}, ${base[2]})`);
}

// One warm glow sprite, drawn once.
const glow = document.createElement('canvas');
glow.width = glow.height = 256;
{
  const g = glow.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 8, 128, 128, 128);
  grad.addColorStop(0, 'rgba(255, 140, 50, 0.85)');
  grad.addColorStop(0.45, 'rgba(255, 100, 30, 0.28)');
  grad.addColorStop(1, 'rgba(255, 80, 20, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
}

let p = 0; // compression, 0 open .. 1 closed
let pPrev = 0;
let heat = HEAT_MIN;
let holding = false;
let startX = 0;
let pStart = 0;
const sparks = [];
const gusts = [];

grip.addEventListener('pointerdown', (event) => {
  holding = true;
  grip.setPointerCapture(event.pointerId);
  startX = event.clientX;
  pStart = p;
});
grip.addEventListener('pointermove', (event) => {
  if (!holding) return;
  const raw = pStart + (startX - event.clientX) / (STROKE * geo.s);
  p = Math.max(0, Math.min(1, raw));
});
const release = () => {
  holding = false;
};
grip.addEventListener('pointerup', release);
grip.addEventListener('pointercancel', release);

let shownBlast = -1;
let shownHeat = -1;
let last = performance.now();

function frame(nowMs) {
  const t = nowMs / 1000;
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - last) / 1000));
  last = nowMs;
  const s = geo.s;

  if (!holding) p += (0 - p) * (1 - Math.exp(-dt * 6));
  const dp = p - pPrev;
  pPrev = p;
  if (dp > 0) heat = Math.min(1, heat + dp * HEAT_PER_STROKE);
  heat = Math.max(HEAT_MIN, heat - dt * HEAT_DECAY);
  grip.style.transform = `translateX(${(-p * GRIP_SLIDE * s).toFixed(1)}px)`;

  // Air through the nozzle while the bag is closing.
  if (dp > 0.0005 && gusts.length < 70) {
    for (let i = 0; i < 2; i++) {
      gusts.push({
        x: geo.hearthX + 4 * s,
        y: geo.yB - geo.gapOpen * 0.4 + (Math.random() - 0.5) * 18 * s,
        vx: 260 + Math.random() * 320,
        vy: (Math.random() - 0.5) * 36,
        life: 0.3,
      });
    }
  }
  // Sparks stream off the coals in proportion to blast and heat; a few pop at rest.
  const sparkRate = (0.15 + p * 0.9) * heat * 140 * dt;
  while (sparks.length < 150 && Math.random() < sparkRate) {
    sparks.push({
      x: geo.coalCx + (Math.random() - 0.5) * 140 * s,
      y: geo.coalY - 6 * s,
      vx: (Math.random() - 0.5) * 120,
      vy: -(110 + Math.random() * 260) * (0.5 + heat),
      life: 0.7 + Math.random() * 0.5,
      age: 0,
    });
  }

  // Backdrop, floor and hearth.
  ctx.fillStyle = '#0e0b09';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#141009';
  ctx.fillRect(0, geo.hearthBase - 4 * s, width, height - geo.hearthBase + 4 * s);

  const frameW = 26 * s;
  ctx.fillStyle = '#2b211a';
  ctx.beginPath();
  ctx.roundRect(geo.hearthX - frameW, geo.hearthTop, geo.hearthW + frameW * 2, geo.hearthBase - geo.hearthTop, [
    110 * s, 110 * s, 6 * s, 6 * s,
  ]);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.lineWidth = 1.5;
  for (let y = geo.hearthTop + 26 * s; y < geo.hearthBase - 10 * s; y += 26 * s) {
    ctx.beginPath();
    ctx.moveTo(geo.hearthX - frameW, y);
    ctx.lineTo(geo.hearthX + geo.hearthW + frameW, y);
    ctx.stroke();
  }
  ctx.fillStyle = '#120b08';
  ctx.beginPath();
  ctx.roundRect(geo.hearthX, geo.hearthTop + 52 * s, geo.hearthW, geo.hearthBase - geo.hearthTop - 52 * s, [
    64 * s, 64 * s, 4 * s, 4 * s,
  ]);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(geo.hearthX, geo.hearthTop + 52 * s, geo.hearthW, geo.hearthBase - geo.hearthTop - 52 * s, [
    64 * s, 64 * s, 4 * s, 4 * s,
  ]);
  ctx.clip();

  // Fire light: glow, coals, gusts of air.
  const flicker = 0.93 + 0.07 * Math.sin(t * 2.2) + 0.04 * Math.sin(t * 5.7);
  const glowSize = 340 * s * (0.7 + 0.8 * heat);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = (0.28 + 0.5 * heat) * flicker;
  ctx.drawImage(glow, geo.coalCx - glowSize / 2, geo.coalY - 14 * s - glowSize / 2, glowSize, glowSize);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  ctx.fillStyle = '#241a12';
  ctx.beginPath();
  ctx.ellipse(geo.coalCx, geo.coalY + 10 * s, geo.hearthW * 0.42, 16 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const coal of coals) {
    const b = Math.max(0, Math.min(1, heat * (0.62 + 0.38 * Math.sin(t * coal.rate + coal.phase))));
    ctx.fillStyle = ramp[Math.round(b * 15)];
    ctx.beginPath();
    ctx.arc(geo.coalCx + coal.dx * s, geo.coalY + coal.dy * s, coal.r * s, 0, Math.PI * 2);
    ctx.fill();
    if (b > 0.75) {
      ctx.fillStyle = `rgba(255, 232, 180, ${((b - 0.75) * 2).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(geo.coalCx + coal.dx * s, geo.coalY + coal.dy * s, coal.r * 0.45 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (let i = gusts.length - 1; i >= 0; i--) {
    const g = gusts[i];
    g.life -= dt;
    if (g.life <= 0) {
      gusts.splice(i, 1);
      continue;
    }
    g.x += g.vx * dt;
    g.y += g.vy * dt;
    ctx.strokeStyle = `rgba(190, 210, 225, ${(0.22 * (g.life / 0.3)).toFixed(3)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(g.x, g.y);
    ctx.lineTo(g.x - g.vx * 0.03, g.y - g.vy * 0.03);
    ctx.stroke();
  }
  ctx.restore();

  // Sparks fly free of the hearth.
  for (let i = sparks.length - 1; i >= 0; i--) {
    const sp = sparks[i];
    sp.age += dt;
    if (sp.age >= sp.life) {
      sparks.splice(i, 1);
      continue;
    }
    sp.vy += SPARK_GRAVITY * dt;
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;
    const f = 1 - sp.age / sp.life;
    ctx.strokeStyle = `rgba(255, ${180 + Math.round(60 * f)}, 90, ${f.toFixed(2)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(sp.x, sp.y);
    ctx.lineTo(sp.x - sp.vx * 0.02, sp.y - sp.vy * 0.02);
    ctx.stroke();
  }

  // The bellows: bottom board, compressed leather folds, top board, iron nozzle.
  const gap = geo.gapOpen * (1 - p);
  ctx.fillStyle = '#6f5138';
  ctx.fillRect(geo.left, geo.yB, geo.right - geo.left, geo.thick);
  ctx.fillStyle = '#7d5e40';
  ctx.fillRect(geo.left, geo.yB - gap - geo.thick, geo.right - geo.left, geo.thick);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(geo.left, geo.yB, geo.right - geo.left, geo.thick);
  ctx.strokeRect(geo.left, geo.yB - gap - geo.thick, geo.right - geo.left, geo.thick);
  const folds = 6;
  const foldTop = geo.yB - gap;
  ctx.strokeStyle = '#4a3221';
  ctx.lineWidth = 3.5 * s;
  ctx.beginPath();
  for (let i = 0; i <= folds; i++) {
    const x = geo.left + 14 * s + ((geo.right - geo.left - 28 * s) * i) / folds;
    const y = i % 2 === 0 ? foldTop : geo.yB;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.fillStyle = '#3d434b';
  ctx.fillRect(geo.right - 4 * s, geo.yB - gap * 0.55 - 8 * s, geo.hearthX - geo.right + 30 * s, 16 * s);

  const blast = p.toFixed(2);
  if (blast !== shownBlast) {
    shownBlast = blast;
    blastEl.textContent = blast;
  }
  const heatTxt = heat.toFixed(2);
  if (heatTxt !== shownHeat) {
    shownHeat = heatTxt;
    heatEl.textContent = heatTxt;
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
