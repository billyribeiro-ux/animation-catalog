/**
 * Penny-farthing courier. The great wheel rolls toward the cursor's x with angular rim blur
 * (ghosted spoke passes), the whole rig leans into acceleration, and a click rings the brass
 * bell and sends the tweed rider into a short sprint before he coasts to rest. Pure canvas 2D.
 */

// --- Tunables --------------------------------------------------------------------------------
const WHEEL_R = 0.32;      // great wheel radius, as a share of frame height
const FOLLOW_K = 9;        // spring: how hard he pedals toward the cursor's x
const FOLLOW_D = 6;        // spring damping
const SPRINT_BOOST = 1.6;  // pedal surge multiplier while the bell rings
const SPRINT_TIME = 0.9;   // seconds the surge lasts
const BELL_TIME = 1.5;     // seconds the bell keeps ringing
const LEAN_ACC = 0.00012;  // radians of lean per px/s2 of acceleration
const LEAN_SPD = 0.00042;  // radians of lean per px/s of speed
const MAX_LEAN = 0.16;     // lean clamp, radians
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipPace = document.querySelector('[data-pace]');
const chipBell = document.querySelector('[data-bell]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let w = 1;
let h = 1;
let u = 1;
let Rw = 100;
let contactY = 0;
let roadTop = 0;
let town = [];
let chimneyX = 0;
let chimneyY = 0;

let bikeX = 0;
let bikeV = 0;
let targetX = 0;
let wheelA = 0;
let lean = 0;
let bellT = 1e9;
let sprintT = 0;
let started = false;
const dust = [];
const smoke = [];
let smokeAcc = 0;
let dustAcc = 0;

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.min(1.35, Math.max(0.7, Math.min(w / 1280, h / 720)));
  Rw = h * WHEEL_R;
  contactY = h * 0.87;
  roadTop = h * 0.68;

  town = [];
  let x = -40;
  let i = 0;
  while (x < w + 80) {
    const bw = 96 + ((i * 73) % 92);
    const bh = h * (0.115 + ((i * 41) % 5) * 0.02);
    town.push({ x, bw, bh, i });
    if (i === 2) {
      chimneyX = x + bw * 0.72 + 6;
      chimneyY = roadTop - bh - 30 * u;
    }
    x += bw + 10;
    i++;
  }

  if (!targetX) {
    bikeX = w * 0.24;
    targetX = w * 0.5;
  }
}
new ResizeObserver(layout).observe(hero);
layout();

hero.addEventListener('pointermove', (e) => {
  const box = hero.getBoundingClientRect();
  targetX = e.clientX - box.left;
  started = true;
});

hero.addEventListener('pointerdown', (e) => {
  const box = hero.getBoundingClientRect();
  targetX = e.clientX - box.left;
  started = true;
  bellT = 0;
  sprintT = SPRINT_TIME;
});

function step(dt, t) {
  sprintT = Math.max(0, sprintT - dt);
  bellT += dt;
  const boost = sprintT > 0 ? SPRINT_BOOST : 1;
  // He stands at his mark until the first pointer touch; the spring is the "go".
  const a = started ? (targetX - bikeX) * FOLLOW_K * boost - bikeV * FOLLOW_D : 0;
  bikeV += a * dt;
  bikeX += bikeV * dt;
  wheelA += (bikeV / Rw) * dt;
  const leanGoal = Math.max(-MAX_LEAN, Math.min(MAX_LEAN, a * LEAN_ACC + bikeV * LEAN_SPD));
  lean += (leanGoal - lean) * (1 - Math.exp(-dt / 0.18));

  // dust off the rear wheel while he moves
  dustAcc += dt * (Math.abs(bikeV) > 240 ? 26 : 0);
  while (dustAcc > 1 && dust.length < 30) {
    dustAcc -= 1;
    dust.push({
      x: bikeX - Rw * 0.66 + (Math.random() - 0.5) * 14 * u,
      y: contactY - 4 * u,
      vx: (-40 - Math.random() * 60) * u,
      vy: (-20 - Math.random() * 40) * u,
      age: 0,
      life: 0.5 + Math.random() * 0.3,
      r: (3 + Math.random() * 4) * u,
    });
  }
  for (let i = dust.length - 1; i >= 0; i--) {
    const p = dust[i];
    p.age += dt;
    if (p.age > p.life) {
      dust.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }

  // chimney smoke, so the standing scene breathes
  smokeAcc += dt * 1.6;
  while (smokeAcc > 1 && smoke.length < 12) {
    smokeAcc -= 1;
    smoke.push({
      x: chimneyX + (Math.random() - 0.5) * 6 * u,
      y: chimneyY,
      vx: (8 + Math.random() * 14) * u,
      vy: (-22 - Math.random() * 14) * u,
      age: 0,
      life: 2.6 + Math.random() * 1.2,
      r: (5 + Math.random() * 5) * u,
    });
  }
  for (let i = smoke.length - 1; i >= 0; i--) {
    const p = smoke[i];
    p.age += dt;
    if (p.age > p.life) {
      smoke.splice(i, 1);
      continue;
    }
    p.x += (p.vx + Math.sin(t * 1.2 + p.age * 2) * 6 * u) * dt;
    p.y += p.vy * dt;
  }

  chipPace.textContent = Math.round(Math.abs(bikeV) / 26) + ' mph';
  chipBell.textContent = bellT < BELL_TIME ? 'ringing' : 'ready';
}

function drawTown() {
  const bandTop = h * 0.4;
  const bandBot = h * 0.635;
  ctx.fillStyle = '#e6dac0';
  ctx.fillRect(0, bandTop, w, bandBot - bandTop);
  for (let k = 0; k < town.length; k++) {
    const b = town[k];
    const by = bandBot - b.bh;
    ctx.fillStyle = b.i % 2 ? '#dbcdae' : '#d3c3a2';
    ctx.fillRect(b.x, by, b.bw, b.bh);
    ctx.fillStyle = '#b3a284';
    ctx.beginPath();
    ctx.moveTo(b.x - 6, by);
    ctx.lineTo(b.x + b.bw * 0.5, by - 16 * u - (b.i % 3) * 4 * u);
    ctx.lineTo(b.x + b.bw + 6, by);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a08e70';
    ctx.fillRect(b.x + b.bw * 0.72, by - 30 * u - (b.i % 3) * 4 * u, 12 * u, 24 * u);
    ctx.fillStyle = '#a9987a';
    const cols = Math.max(2, Math.floor(b.bw / 34));
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillRect(b.x + 12 + c * 30, by + 16 + r * 34, 14, 20);
      }
    }
    if (b.i === 5) {
      // a striped awning over the shopfront
      const ay = bandBot - 34 * u;
      for (let s = 0; s < 6; s++) {
        ctx.fillStyle = s % 2 ? '#f2e9d6' : '#b3542e';
        ctx.beginPath();
        ctx.moveTo(b.x + 4 + s * ((b.bw - 8) / 6), ay);
        ctx.lineTo(b.x + 4 + (s + 1) * ((b.bw - 8) / 6), ay);
        ctx.lineTo(b.x + 2 + (s + 1) * ((b.bw - 8) / 6), ay + 14 * u);
        ctx.lineTo(b.x + 2 + s * ((b.bw - 8) / 6), ay + 14 * u);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#4a3c2c';
      ctx.fillRect(b.x + 8, ay + 14 * u, b.bw - 16, 20 * u);
    }
  }
}

function drawStreet() {
  ctx.fillStyle = '#e0d3b4';
  ctx.fillRect(0, h * 0.635, w, roadTop - h * 0.635);
  ctx.fillStyle = '#a2947a';
  ctx.fillRect(0, roadTop - 3 * u, w, 3 * u);
  ctx.fillStyle = '#b3a486';
  ctx.fillRect(0, roadTop, w, h - roadTop);
  const stoneW = 34 * u;
  const stoneH = 24 * u;
  for (let row = 0; row * stoneH < h - roadTop; row++) {
    const y = roadTop + row * stoneH + stoneH / 2;
    const off = (row % 2) * stoneW * 0.5;
    for (let x0 = -stoneW + off; x0 < w + stoneW; x0 += stoneW) {
      ctx.fillStyle = (row + Math.round(x0 / stoneW)) % 2 ? '#c8ba9c' : '#bfaf90';
      ctx.beginPath();
      ctx.ellipse(x0, y, stoneW * 0.46, stoneH * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawProps() {
  // postbox on the pavement, left
  const px = w * 0.07;
  ctx.fillStyle = '#7d2d20';
  ctx.fillRect(px - 26 * u, roadTop - 8 * u, 52 * u, 8 * u);
  ctx.fillStyle = '#a8402e';
  ctx.beginPath();
  ctx.moveTo(px - 22 * u, roadTop - 8 * u);
  ctx.lineTo(px - 22 * u, roadTop - 78 * u);
  ctx.arc(px, roadTop - 78 * u, 22 * u, Math.PI, 0);
  ctx.lineTo(px + 22 * u, roadTop - 8 * u);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5e211c';
  ctx.fillRect(px - 10 * u, roadTop - 58 * u, 20 * u, 5 * u);
  ctx.fillStyle = '#c9a24a';
  ctx.fillRect(px - 8 * u, roadTop - 46 * u, 16 * u, 9 * u);

  // lamppost between scene and copy
  const lx = w * 0.6;
  ctx.strokeStyle = '#3a3a40';
  ctx.lineWidth = 5 * u;
  ctx.beginPath();
  ctx.moveTo(lx, roadTop);
  ctx.lineTo(lx, h * 0.2);
  ctx.stroke();
  ctx.fillStyle = '#3a3a40';
  ctx.beginPath();
  ctx.moveTo(lx - 12 * u, roadTop);
  ctx.lineTo(lx + 12 * u, roadTop);
  ctx.lineTo(lx + 7 * u, roadTop - 16 * u);
  ctx.lineTo(lx - 7 * u, roadTop - 16 * u);
  ctx.closePath();
  ctx.fill();
  const glow = ctx.createRadialGradient(lx, h * 0.2 + 10 * u, 0, lx, h * 0.2 + 10 * u, 60 * u);
  glow.addColorStop(0, 'rgba(255, 217, 140, 0.5)');
  glow.addColorStop(1, 'rgba(255, 217, 140, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(lx - 60 * u, h * 0.2 - 50 * u, 120 * u, 120 * u);
  ctx.fillStyle = '#ffd98c';
  ctx.fillRect(lx - 7 * u, h * 0.2, 14 * u, 18 * u);
  ctx.strokeStyle = '#3a3a40';
  ctx.lineWidth = 3 * u;
  ctx.strokeRect(lx - 7 * u, h * 0.2, 14 * u, 18 * u);
  ctx.fillStyle = '#3a3a40';
  ctx.beginPath();
  ctx.arc(lx, h * 0.2 - 3 * u, 6 * u, Math.PI, 0);
  ctx.fill();
}

function drawParticles() {
  for (let i = 0; i < smoke.length; i++) {
    const p = smoke[i];
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life) * 0.3;
    ctx.fillStyle = '#8d8578';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r + p.age * 6 * u, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < dust.length; i++) {
    const p = dust[i];
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life) * 0.4;
    ctx.fillStyle = '#b4a88c';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function kneePoint(x1, y1, x2, y2, l1, l2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dl = Math.hypot(dx, dy) || 0.001;
  const d = Math.max(0.001, Math.min(dl, l1 + l2 - 0.01));
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const hh = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const mx = x1 + (dx / dl) * a;
  const my = y1 + (dy / dl) * a;
  const nx = -dy / dl;
  const ny = dx / dl;
  const k1x = mx + nx * hh;
  const k1y = my + ny * hh;
  const k2x = mx - nx * hh;
  const k2y = my - ny * hh;
  return k1x >= k2x ? [k1x, k1y] : [k2x, k2y];
}

function limb(x1, y1, x2, y2, l1, l2, color, width) {
  const k = kneePoint(x1, y1, x2, y2, l1, l2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(k[0], k[1]);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawWheel(cx, cy, r, spokes, spinScale, tireW) {
  const spin = Math.abs(bikeV) / r;
  const blur = Math.min(0.6, spin * 0.22 * spinScale);
  const spdF = Math.min(1, spin / 2.2);
  if (spdF > 0.05) {
    ctx.strokeStyle = 'rgba(84, 82, 90, ' + (0.16 * spdF).toFixed(3) + ')';
    ctx.lineWidth = r * 0.42;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = '#57555e';
  ctx.lineWidth = 2 * u;
  for (let pass = -1; pass <= 1; pass++) {
    ctx.globalAlpha = pass === 0 ? 0.85 : 0.18;
    const aOff = pass * blur * 0.5;
    ctx.beginPath();
    for (let s = 0; s < spokes; s++) {
      const ang = wheelA * spinScale + (s * Math.PI * 2) / spokes + aOff;
      ctx.moveTo(cx + Math.cos(ang) * r * 0.1, cy + Math.sin(ang) * r * 0.1);
      ctx.lineTo(cx + Math.cos(ang) * r * 0.93, cy + Math.sin(ang) * r * 0.93);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#2c2a30';
  ctx.lineWidth = tireW;
  ctx.beginPath();
  ctx.arc(cx, cy, r - tireW * 0.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#a67c2e';
  ctx.lineWidth = 2.5 * u;
  ctx.beginPath();
  ctx.arc(cx, cy, r - tireW, 0, Math.PI * 2);
  ctx.stroke();
}

function drawBike(t) {
  ctx.save();
  ctx.translate(bikeX, contactY);
  ctx.rotate(lean);

  ctx.fillStyle = 'rgba(60, 50, 30, 0.22)';
  ctx.beginPath();
  ctx.ellipse(-Rw * 0.1, 4 * u, Rw * 1.15, 10 * u, 0, 0, Math.PI * 2);
  ctx.fill();

  const hipX = -Rw * 0.3;
  const hipY = -Rw * 1.12;
  const crankR = Rw * 0.16;
  const legL = 0.25 * Rw;

  // far leg, behind the frame
  {
    const ang = wheelA * 0.5 + Math.PI;
    const fx = Math.cos(ang) * crankR;
    const fy = -Rw + Math.sin(ang) * crankR;
    limb(hipX, hipY, fx, fy, legL, legL, '#2a2318', 9 * u);
    ctx.fillStyle = '#1d1812';
    ctx.fillRect(fx - 8 * u, fy - 3 * u, 17 * u, 6 * u);
  }

  drawWheel(0, -Rw, Rw, 14, 1, 10 * u);
  drawWheel(-Rw * 0.66, -Rw * 0.36, Rw * 0.36, 10, Rw / (Rw * 0.36), 7 * u);

  // frame
  ctx.strokeStyle = '#3c3f46';
  ctx.lineCap = 'round';
  ctx.lineWidth = 6 * u;
  ctx.beginPath();
  ctx.moveTo(0, -Rw);
  ctx.lineTo(-Rw * 0.66, -Rw * 0.36);
  ctx.stroke();
  ctx.lineWidth = 5 * u;
  ctx.beginPath();
  ctx.moveTo(0, -Rw);
  ctx.quadraticCurveTo(Rw * 0.16, -Rw * 0.9, Rw * 0.15, -Rw * 1.2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-Rw * 0.24, -Rw * 0.77);
  ctx.lineTo(-Rw * 0.3, -Rw * 1.04);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(Rw * 0.17, -Rw * 1.21);
  ctx.quadraticCurveTo(Rw * 0.2, -Rw * 1.27, Rw * 0.1, -Rw * 1.27);
  ctx.lineTo(-Rw * 0.14, -Rw * 1.24);
  ctx.stroke();
  ctx.strokeStyle = '#26242a';
  ctx.lineWidth = 7 * u;
  ctx.beginPath();
  ctx.moveTo(Rw * 0.12, -Rw * 1.265);
  ctx.lineTo(Rw * 0.02, -Rw * 1.27);
  ctx.stroke();
  ctx.strokeStyle = '#3c3f46';
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.moveTo(-Rw * 0.36, -Rw * 1.04);
  ctx.quadraticCurveTo(-Rw * 0.3, -Rw * 1.0, -Rw * 0.24, -Rw * 1.04);
  ctx.stroke();
  ctx.fillStyle = '#6e4a2c';
  ctx.beginPath();
  ctx.ellipse(-Rw * 0.3, -Rw * 1.08, Rw * 0.13, Rw * 0.035, -0.08, 0, Math.PI * 2);
  ctx.fill();

  // brass bell on the bars
  ctx.fillStyle = '#c99a3a';
  ctx.beginPath();
  ctx.arc(Rw * 0.07, -Rw * 1.3, 7 * u, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(Rw * 0.07 - 7 * u, -Rw * 1.3, 14 * u, 2.5 * u);

  // rider
  const shX = Rw * 0.04;
  const shY = -Rw * 1.58;
  const spdF = Math.min(1, Math.abs(bikeV) / 420);

  // far arm to the far grip
  ctx.strokeStyle = '#3a2f21';
  ctx.lineWidth = 8 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(shX - 6 * u, shY + 4 * u);
  ctx.quadraticCurveTo((shX - 6) * 0.5 * u - Rw * 0.06, shY + 40 * u, -Rw * 0.13, -Rw * 1.24);
  ctx.stroke();

  // tweed torso
  ctx.strokeStyle = '#4a3d2e';
  ctx.lineWidth = 17 * u;
  ctx.beginPath();
  ctx.moveTo(hipX, hipY);
  ctx.lineTo(shX, shY);
  ctx.stroke();

  // scarf streaming back
  ctx.strokeStyle = '#a3502e';
  ctx.lineWidth = 6 * u;
  ctx.beginPath();
  ctx.moveTo(shX - 4 * u, shY + 8 * u);
  for (let i = 1; i <= 4; i++) {
    ctx.lineTo(
      shX - 4 * u - i * (11 + spdF * 9) * u,
      shY + 8 * u + Math.sin(t * 7 + i * 1.4) * (3 + i * 2) * u * (1 + spdF)
    );
  }
  ctx.stroke();

  // near leg to the crank pedal
  const ang = wheelA * 0.5;
  const pdx = Math.cos(ang) * crankR;
  const pdy = -Rw + Math.sin(ang) * crankR;
  limb(hipX, hipY, pdx, pdy, legL, legL, '#443727', 10 * u);
  ctx.fillStyle = '#1d1812';
  ctx.fillRect(pdx - 9 * u, pdy - 3 * u, 19 * u, 7 * u);

  // near arm to the near grip
  ctx.strokeStyle = '#4a3d2e';
  ctx.lineWidth = 9 * u;
  ctx.beginPath();
  ctx.moveTo(shX, shY);
  ctx.quadraticCurveTo(shX + 16 * u, shY + 60 * u, Rw * 0.06, -Rw * 1.27);
  ctx.stroke();

  // head, flat cap, moustache
  const headX = Rw * 0.06;
  const headY = -Rw * 1.74;
  ctx.fillStyle = '#d8a878';
  ctx.beginPath();
  ctx.arc(headX, headY, Rw * 0.075, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#55432c';
  ctx.beginPath();
  ctx.arc(headX - 1 * u, headY - 4 * u, Rw * 0.082, Math.PI * 0.95, Math.PI * 1.98);
  ctx.fill();
  ctx.fillRect(headX - 2 * u, headY - 8 * u, Rw * 0.14, 4 * u);
  ctx.strokeStyle = '#6e4a2c';
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.arc(headX + Rw * 0.055, headY + Rw * 0.03, Rw * 0.035, -0.5, 1.6);
  ctx.stroke();

  ctx.restore();
}

function drawBellArcs() {
  if (bellT > BELL_TIME) return;
  const bx = bikeX + Rw * 0.07;
  const by = contactY - Rw * 1.3;
  const phase = (bellT % 0.9) / 0.9;
  ctx.strokeStyle = '#c99a3a';
  ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    const p = phase - i * 0.18;
    if (p <= 0) continue;
    ctx.globalAlpha = (1 - p) * 0.85;
    ctx.lineWidth = 3 * u;
    ctx.beginPath();
    ctx.arc(bx, by, (8 + p * 62) * u, -0.6, Math.PI + 0.6);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function draw(t) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#f4ecda');
  sky.addColorStop(1, '#ecdfc2');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const sunX = w * 0.62;
  const sunY = h * 0.14;
  const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, 60 * u);
  glow.addColorStop(0, 'rgba(247, 230, 184, 0.9)');
  glow.addColorStop(1, 'rgba(247, 230, 184, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 70 * u, sunY - 70 * u, 140 * u, 140 * u);

  drawTown();
  drawParticles();
  drawStreet();
  drawProps();
  drawBike(t);
  drawBellArcs();
}

let prev = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - prev) / 1000));
  prev = nowMs;
  const t = nowMs / 1000;
  step(dt, t);
  draw(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
