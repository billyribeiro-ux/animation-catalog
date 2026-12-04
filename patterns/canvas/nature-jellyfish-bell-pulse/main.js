/**
 * Bioluminescent jellyfish. Each medusa contracts its bell on an asymmetric pulse — a fast
 * squeeze that thrusts it upward, a slow relax that lets it sink — and its tentacles hang
 * from the rim on Verlet ropes: every node integrates its own velocity with drag, water
 * current and a little gravity, then the chain is length-constrained back to the moving
 * anchor. The bell and inner organ are pre-rendered sprites scaled by the pulse; tentacles
 * are stroked twice for a soft glow, with node shimmer supplying the bioluminescence.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PULSE_HZ = 0.72; // bell pulses per second
const SQUEEZE = 2.6; // how sharply the pulse peaks (higher = faster contraction)
const THRUST = 66; // upward acceleration at full contraction, px/s^2
const SINK = 7; // downward drift when relaxed, px/s^2
const TENTACLES = 9; // ropes per jelly
const NODES = 13; // points per rope
const ROPE_SEGS = 0.15; // rope segment length as a share of the bell radius
const JELLIES = [
  { x: 0.46, y: 0.4, r: 0.09, ph: 0 },
  { x: 0.72, y: 0.22, r: 0.062, ph: 2.4 },
  { x: 0.2, y: 0.6, r: 0.045, ph: 4.2 },
]; // position and radius as a share of the stage
const SNOW = 70; // marine snow motes
const STEP = 1 / 60; // fixed physics sub-step
const MAX_STEPS = 5;
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;

function makeSprite(draw) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  draw(g);
  return c;
}

// Bell dome: translucent gradient body, brighter rim, faint radial striations.
const bellSprite = makeSprite((g) => {
  const grad = g.createRadialGradient(128, 96, 6, 128, 120, 130);
  grad.addColorStop(0, 'rgba(196, 228, 255, 0.72)');
  grad.addColorStop(0.55, 'rgba(132, 160, 240, 0.32)');
  grad.addColorStop(1, 'rgba(90, 110, 205, 0.14)');
  g.beginPath();
  g.moveTo(8, 196);
  g.bezierCurveTo(8, 84, 70, 28, 128, 28);
  g.bezierCurveTo(186, 28, 248, 84, 248, 196);
  g.bezierCurveTo(210, 210, 46, 210, 8, 196);
  g.closePath();
  g.fillStyle = grad;
  g.fill();
  g.strokeStyle = 'rgba(200, 244, 255, 0.7)';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(8, 196);
  g.bezierCurveTo(60, 214, 196, 214, 248, 196);
  g.stroke();
  g.strokeStyle = 'rgba(200, 235, 255, 0.1)';
  g.lineWidth = 1.5;
  for (let i = 1; i < 7; i++) {
    const x = 8 + (i / 7) * 240;
    g.beginPath();
    g.moveTo(x, 198);
    g.quadraticCurveTo(x + (x - 128) * 0.12, 110, 128, 34);
    g.stroke();
  }
});

// Four-lobed gut glowing inside the bell.
const organSprite = makeSprite((g) => {
  const lobes = [
    [98, 96, 30],
    [158, 96, 30],
    [108, 132, 26],
    [148, 132, 26],
  ];
  for (const [x, y, r] of lobes) {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(214, 186, 255, 0.85)');
    grad.addColorStop(0.6, 'rgba(150, 122, 240, 0.3)');
    grad.addColorStop(1, 'rgba(120, 100, 220, 0)');
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
});

const tipSprite = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(160, 245, 255, 0.9)');
  grad.addColorStop(1, 'rgba(120, 210, 255, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  return c;
})();

let width = 1;
let height = 1;
let backdrop = null;
let rays = null;

const jellies = JELLIES.map((def, ji) => ({
  def,
  ji,
  x: 0,
  y: 0,
  vy: 0,
  R: 1,
  ph: def.ph,
  ropes: Array.from({ length: TENTACLES }, () => ({
    node: new Float32Array(NODES * 2),
    prev: new Float32Array(NODES * 2),
  })),
}));

const snow = Array.from({ length: SNOW }, (_, i) => ({
  x: ((i * 2657) % 1000) / 1000,
  y: ((i * 1409) % 1000) / 1000,
  spd: 0.008 + ((i * 7919) % 1000) / 1000 * 0.02,
  ph: i * 1.9,
  r: 0.8 + ((i * 31) % 10) / 10,
}));

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  backdrop = document.createElement('canvas');
  backdrop.width = canvas.width;
  backdrop.height = canvas.height;
  const g = backdrop.getContext('2d');
  g.scale(DPR, DPR);
  const deep = g.createLinearGradient(0, 0, 0, height);
  deep.addColorStop(0, '#07203a');
  deep.addColorStop(0.45, '#04132a');
  deep.addColorStop(1, '#010713');
  g.fillStyle = deep;
  g.fillRect(0, 0, width, height);

  // Diagonal god rays from the surface, faint even this far down.
  rays = document.createElement('canvas');
  rays.width = canvas.width;
  rays.height = canvas.height;
  const rg = rays.getContext('2d');
  rg.scale(DPR, DPR);
  rg.save();
  rg.translate(width * 0.3, -height * 0.1);
  rg.rotate(0.24);
  for (let i = 0; i < 4; i++) {
    const x = i * width * 0.24;
    const wRay = width * (0.07 + (i % 3) * 0.035);
    const beam = rg.createLinearGradient(x, 0, x + wRay, 0);
    beam.addColorStop(0, 'rgba(140, 200, 235, 0)');
    beam.addColorStop(0.5, 'rgba(140, 200, 235, 0.075)');
    beam.addColorStop(1, 'rgba(140, 200, 235, 0)');
    rg.fillStyle = beam;
    rg.fillRect(x, 0, wRay, height * 1.3);
  }
  rg.restore();
  // fade the beams out with depth so they read as light, not panels
  const fade = rg.createLinearGradient(0, 0, 0, height);
  fade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  fade.addColorStop(0.7, 'rgba(0, 0, 0, 0.72)');
  fade.addColorStop(1, 'rgba(0, 0, 0, 1)');
  rg.globalCompositeOperation = 'destination-out';
  rg.fillStyle = fade;
  rg.fillRect(0, 0, width, height);
  rg.globalCompositeOperation = 'source-over';

  // Seed jelly positions and rope chains hanging from each rim.
  const unit = Math.min(width / 1280, height / 720);
  for (const j of jellies) {
    j.R = j.def.r * Math.min(width, height) * (unit * 0.6 + 0.7);
    j.x = j.def.x * width;
    j.y = j.def.y * height;
    for (let ti = 0; ti < TENTACLES; ti++) {
      const rope = j.ropes[ti];
      const ax = j.x + ((ti / (TENTACLES - 1)) - 0.5) * j.R * 1.6;
      const ay = j.y + j.R * 0.8;
      for (let n = 0; n < NODES; n++) {
        rope.node[n * 2] = ax;
        rope.node[n * 2 + 1] = ay + n * j.R * ROPE_SEGS;
        rope.prev[n * 2] = rope.node[n * 2];
        rope.prev[n * 2 + 1] = rope.node[n * 2 + 1];
      }
    }
  }
}

function updateJelly(j, t, dt) {
  j.ph += dt * TAU * PULSE_HZ;
  const c = Math.pow(0.5 + 0.5 * Math.sin(j.ph), SQUEEZE);
  j.squeeze = c;
  j.w = j.R * (1.16 - 0.26 * c);
  j.h = j.R * (0.9 + 0.26 * c);
  j.vy += (SINK - THRUST * c) * dt;
  j.vy *= Math.exp(-0.85 * dt);
  j.y += j.vy * dt;
  j.x += Math.sin(t * 0.21 + j.ji * 2.1) * 7 * dt;
  const top = height * 0.14;
  const bottom = height * 0.85;
  if (j.y < top) {
    j.y = top;
    j.vy = Math.max(0, j.vy);
  }
  if (j.y > bottom) {
    j.y = bottom;
    j.vy = Math.min(0, j.vy);
  }

  // Verlet ropes from the rim through the water.
  const segLen = j.R * ROPE_SEGS;
  const dt2 = dt * dt;
  for (let ti = 0; ti < TENTACLES; ti++) {
    const rope = j.ropes[ti];
    const ax = j.x + ((ti / (TENTACLES - 1)) - 0.5) * j.w * 0.8;
    const ay = j.y + j.h * 0.52;
    rope.node[0] = ax;
    rope.node[1] = ay;
    for (let n = 1; n < NODES; n++) {
      const i = n * 2;
      let vx = (rope.node[i] - rope.prev[i]) * 0.965;
      let vy = (rope.node[i + 1] - rope.prev[i + 1]) * 0.965;
      rope.prev[i] = rope.node[i];
      rope.prev[i + 1] = rope.node[i + 1];
      const cur = Math.sin(t * 0.8 + ay * 0.012 + n * 0.7 + j.ji) * 40 * dt2;
      rope.node[i] += vx + cur;
      rope.node[i + 1] += vy + 26 * dt2;
    }
    for (let pass = 0; pass < 2; pass++) {
      for (let n = 1; n < NODES; n++) {
        const i = n * 2;
        const px = rope.node[(n - 1) * 2];
        const py = rope.node[(n - 1) * 2 + 1];
        let dx = rope.node[i] - px;
        let dy = rope.node[i + 1] - py;
        const d = Math.hypot(dx, dy) || 1;
        rope.node[i] = px + (dx / d) * segLen;
        rope.node[i + 1] = py + (dy / d) * segLen;
      }
    }
  }
}

function drawJelly(j, t) {
  const depthFade = 0.55 + 0.45 * (j.R / (0.09 * Math.min(width, height) * 1.3));

  // ropes first, so the bell overlaps them
  for (let ti = 0; ti < TENTACLES; ti++) {
    const rope = j.ropes[ti];
    ctx.globalAlpha = 0.34 * depthFade;
    ctx.strokeStyle = 'rgba(150, 220, 255, 1)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(rope.node[0], rope.node[1]);
    for (let n = 1; n < NODES; n++) ctx.lineTo(rope.node[n * 2], rope.node[n * 2 + 1]);
    ctx.stroke();
    ctx.globalAlpha = 0.5 * depthFade;
    ctx.strokeStyle = 'rgba(212, 246, 255, 1)';
    ctx.lineWidth = 0.7;
    ctx.stroke();

    // tip glow and bioluminescent shimmer travelling down each rope
    const lastX = rope.node[(NODES - 1) * 2];
    const lastY = rope.node[(NODES - 1) * 2 + 1];
    const tipA = (0.3 + 0.25 * Math.sin(t * 2.8 + ti * 1.3 + j.ji)) * depthFade;
    const ts = j.R * 0.5;
    ctx.globalAlpha = tipA;
    ctx.drawImage(tipSprite, lastX - ts / 2, lastY - ts / 2, ts, ts);
    for (let n = 2; n < NODES - 1; n++) {
      const b = Math.max(0, Math.sin(t * 1.9 + n * 1.7 + ti * 2.1 + j.ji * 2.4)) ** 12;
      if (b > 0.08) {
        ctx.globalAlpha = b * depthFade;
        const gs = j.R * 0.36;
        ctx.drawImage(tipSprite, rope.node[n * 2] - gs / 2, rope.node[n * 2 + 1] - gs / 2, gs, gs);
      }
    }
  }

  // oral arms: a few short ribbons from under the bell
  ctx.globalAlpha = 0.3 * depthFade;
  ctx.strokeStyle = 'rgba(196, 176, 255, 1)';
  ctx.lineWidth = 2.6;
  for (let a = 0; a < 4; a++) {
    const ax = j.x + (a / 3 - 0.5) * j.w * 0.34;
    const sway = Math.sin(t * 1.4 + a * 1.8 + j.ji) * j.R * 0.18;
    ctx.beginPath();
    ctx.moveTo(ax, j.y + j.h * 0.4);
    ctx.quadraticCurveTo(ax + sway, j.y + j.h * 0.4 + j.R * 0.7, ax + sway * 1.6, j.y + j.h * 0.4 + j.R * 1.1);
    ctx.stroke();
  }

  // halo behind the bell, brighter at contraction
  const halo = j.w * 3.1;
  ctx.globalAlpha = (0.15 + 0.1 * (j.squeeze || 0)) * depthFade;
  ctx.drawImage(tipSprite, j.x - halo / 2, j.y - halo * 0.42, halo, halo * 0.9);

  // organ, pulsing brighter at contraction
  const os = j.R * 1.05;
  ctx.globalAlpha = (0.45 + 0.25 * (j.squeeze || 0)) * depthFade;
  ctx.drawImage(organSprite, j.x - os / 2, j.y + j.h * 0.14 - os / 2, os, os);

  // bell
  const bw = (j.w * 256) / 240;
  const bh = (j.h * 256) / 166;
  ctx.globalAlpha = 0.95 * depthFade;
  ctx.drawImage(bellSprite, j.x - bw / 2, j.y + j.h * 0.52 - (196 / 256) * bh, bw, bh);
  ctx.globalAlpha = 1;
}

function frame(nowMs) {
  const t = nowMs / 1000;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(backdrop, 0, 0);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  ctx.globalAlpha = 0.6 + 0.18 * Math.sin(t * 0.22);
  ctx.drawImage(rays, 0, 0);
  ctx.globalAlpha = 1;

  // marine snow drifting down
  ctx.fillStyle = '#9ec4dd';
  for (let i = 0; i < SNOW; i++) {
    const s = snow[i];
    const y = (((s.y * height + s.spd * t * 60) % height) + height) % height;
    const x = (((s.x * width + Math.sin(t * 0.4 + s.ph) * 14) % width) + width) % width;
    ctx.globalAlpha = 0.1 + 0.14 * Math.sin(t * 0.8 + s.ph);
    ctx.fillRect(x, y, s.r, s.r);
  }
  ctx.globalAlpha = 1;

  let dt = frame.last === undefined ? STEP : (nowMs - frame.last) / 1000;
  frame.last = nowMs;
  dt = Math.min(0.12, dt);
  frame.acc = Math.min((frame.acc || 0) + dt, STEP * MAX_STEPS);
  while (frame.acc >= STEP) {
    for (const j of jellies) updateJelly(j, t, STEP);
    frame.acc -= STEP;
  }
  for (const j of jellies) drawJelly(j, t);

  if (frame.readoutAt === undefined || t - frame.readoutAt > 0.25) {
    frame.readoutAt = t;
    depthEl.textContent = String(Math.round(812 + 6 * Math.sin(t * 0.11)));
  }
  requestAnimationFrame(frame);
}

const depthEl = document.querySelector('[data-depth]');
const jellyEl = document.querySelector('[data-jelly]');

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
