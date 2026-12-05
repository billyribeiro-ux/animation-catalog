/**
 * Confetti cannon burst on 2D canvas.
 *
 * A brass barrel at the lower-left corner fires rhythmic salvos of 3D-tumbling paper confetti
 * and metallic streamers. Quadratic air drag rapidly decelerates the initial muzzle blast into
 * a fluttering terminal descent modulated by each slip's tilt angle and gentle cross-drift.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SALVO_COUNT = 230; // confetti slips launched per cannon burst
const MAX_PIECES = 560; // pooled particle ceiling
const SALVO_INTERVAL = 2.4; // seconds between automatic cannon salvos
const MUZZLE_SPEED = 1680; // initial launch speed in px/s at 1280x720
const SPREAD_RAD = 0.62; // angular spread of the cannon cone in radians
const DRAG = 2.05; // exponential air drag decelerating the blast into flutter
const GRAVITY = 250; // downward gravity in px/s^2
const FLUTTER = 165; // horizontal lift oscillation coupled to paper tilt
const WIND = 55; // steady rightward cross-breeze in px/s
const PALETTE = [
  ['#e5482b', '#ff8b74'],
  ['#1f56d6', '#729eff'],
  ['#f0b30a', '#ffe078'],
  ['#129b6d', '#6be0b4'],
  ['#d43a84', '#ff88c0'],
  ['#252320', '#6e685f'],
  ['#d89722', '#fae09a'],
];
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const fireBtn = document.querySelector('[data-fire]');
const counterOut = document.querySelector('[data-counter]');

let width = 1280;
let height = 720;
let scale = 1;
let salvoNum = 0;
let recoil = 0;
let flashAlpha = 0;

let seed = 918273;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

// Pre-allocated particle pool for zero GC allocations inside the frame loop.
const pieces = Array.from({ length: MAX_PIECES }, () => ({
  active: false,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  w: 10,
  h: 6,
  rx: 0,
  ry: 0,
  rz: 0,
  vrx: 0,
  vry: 0,
  vrz: 0,
  phase: 0,
  age: 0,
  life: 6,
  front: '#e5482b',
  back: '#ff8b74',
  kind: 0, // 0 = rectangle slip, 1 = long streamer ribbon, 2 = diamond foil
}));

const puffs = Array.from({ length: 24 }, () => ({
  active: false,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  r: 8,
  age: 0,
  life: 0.7,
}));

let writeCursor = 0;
let puffCursor = 0;

function muzzleOrigin() {
  const baseX = width * 0.08;
  const baseY = height * 0.91;
  const angle = -0.64; // aimed diagonally up and right across the viewport
  const barrelLen = 96 * scale;
  return {
    baseX,
    baseY,
    angle,
    tipX: baseX + Math.cos(angle) * barrelLen,
    tipY: baseY + Math.sin(angle) * barrelLen,
  };
}

function fireSalvo() {
  const m = muzzleOrigin();
  salvoNum++;
  recoil = 1;
  flashAlpha = 1;

  for (let i = 0; i < SALVO_COUNT; i++) {
    const p = pieces[writeCursor];
    writeCursor = (writeCursor + 1) % MAX_PIECES;

    const a = m.angle + (rand() - 0.5) * SPREAD_RAD + (rand() - 0.5) * 0.16;
    const spd = MUZZLE_SPEED * (0.48 + Math.pow(rand(), 0.75) * 0.78) * scale;
    const col = PALETTE[Math.floor(rand() * PALETTE.length)];
    const kind = rand() < 0.16 ? 1 : rand() < 0.34 ? 2 : 0;

    p.active = true;
    p.x = m.tipX + (rand() - 0.5) * 14 * scale;
    p.y = m.tipY + (rand() - 0.5) * 14 * scale;
    p.vx = Math.cos(a) * spd;
    p.vy = Math.sin(a) * spd;
    p.w = (kind === 1 ? 22 + rand() * 14 : 9 + rand() * 8) * scale;
    p.h = (kind === 1 ? 4.2 + rand() * 2 : 5.5 + rand() * 5) * scale;
    p.rx = rand() * Math.PI * 2;
    p.ry = rand() * Math.PI * 2;
    p.rz = rand() * Math.PI * 2;
    p.vrx = (rand() - 0.5) * 13;
    p.vry = (rand() - 0.5) * 10;
    p.vrz = (rand() - 0.5) * 8;
    p.phase = rand() * Math.PI * 2;
    p.age = 0;
    p.life = 4.8 + rand() * 2.4;
    p.front = col[0];
    p.back = col[1];
    p.kind = kind;
  }

  for (let i = 0; i < 10; i++) {
    const pf = puffs[puffCursor];
    puffCursor = (puffCursor + 1) % puffs.length;
    const a = m.angle + (rand() - 0.5) * 0.7;
    const spd = (120 + rand() * 210) * scale;
    pf.active = true;
    pf.x = m.tipX;
    pf.y = m.tipY;
    pf.vx = Math.cos(a) * spd;
    pf.vy = Math.sin(a) * spd;
    pf.r = (10 + rand() * 14) * scale;
    pf.age = 0;
    pf.life = 0.45 + rand() * 0.35;
  }
}

let simClock = 0;
let nextSalvoAt = SALVO_INTERVAL;

function step(dt) {
  simClock += dt;
  recoil = Math.max(0, recoil - dt * 4.5);
  flashAlpha = Math.max(0, flashAlpha - dt * 6.5);

  if (simClock >= nextSalvoAt) {
    fireSalvo();
    nextSalvoAt += SALVO_INTERVAL;
  }

  const dragFactor = Math.exp(-DRAG * dt);
  for (let i = 0; i < MAX_PIECES; i++) {
    const p = pieces[i];
    if (!p.active) continue;
    p.age += dt;
    if (p.age >= p.life || p.y > height + 60) {
      p.active = false;
      continue;
    }

    // High initial velocity brakes smoothly into fluttering terminal descent.
    p.vx *= dragFactor;
    p.vy *= dragFactor;
    p.vy += GRAVITY * dt * scale;

    // Aerodynamic flutter coupled to 3D paper tilt.
    const tilt = Math.sin(p.rx);
    p.vx += (tilt * FLUTTER + WIND * (0.65 + 0.35 * Math.sin(simClock * 1.4 + p.phase))) * dt * scale;
    // Slight upward buoyancy damping when slip is flat to the airflow.
    p.vy -= Math.abs(Math.cos(p.rx)) * 95 * dt * scale;

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    p.rx += p.vrx * dt;
    p.ry += p.vry * dt;
    p.rz += p.vrz * dt;
  }

  for (let i = 0; i < puffs.length; i++) {
    const pf = puffs[i];
    if (!pf.active) continue;
    pf.age += dt;
    if (pf.age >= pf.life) {
      pf.active = false;
      continue;
    }
    const pd = Math.exp(-4.2 * dt);
    pf.vx *= pd;
    pf.vy *= pd;
    pf.x += pf.vx * dt;
    pf.y += pf.vy * dt;
    pf.r += 38 * dt * scale;
  }
}

function drawCannon() {
  const m = muzzleOrigin();
  const push = recoil * 14 * scale;

  ctx.save();
  ctx.translate(m.baseX - Math.cos(m.angle) * push, m.baseY - Math.sin(m.angle) * push);
  ctx.rotate(m.angle);

  // Subtle floor shadow beneath cannon carriage.
  ctx.fillStyle = 'rgba(22, 20, 18, 0.14)';
  ctx.beginPath();
  ctx.ellipse(20 * scale, 28 * scale, 56 * scale, 12 * scale, -m.angle, 0, Math.PI * 2);
  ctx.fill();

  // Tapered matte-charcoal and brushed-brass barrel.
  const bLen = 96 * scale;
  const rBack = 20 * scale;
  const rFront = 15 * scale;
  ctx.fillStyle = '#1e1c1a';
  ctx.beginPath();
  ctx.moveTo(0, -rBack);
  ctx.lineTo(bLen, -rFront);
  ctx.lineTo(bLen, rFront);
  ctx.lineTo(0, rBack);
  ctx.closePath();
  ctx.fill();

  // Brass muzzle collar and breech rings.
  ctx.fillStyle = '#d49a3a';
  ctx.fillRect(bLen - 14 * scale, -rFront - 2 * scale, 14 * scale, (rFront + 2 * scale) * 2);
  ctx.fillRect(18 * scale, -rBack + 1, 7 * scale, (rBack - 1) * 2);

  // Crisp top highlight along barrel.
  ctx.fillStyle = 'rgba(255, 250, 240, 0.22)';
  ctx.beginPath();
  ctx.moveTo(4 * scale, -rBack + 4 * scale);
  ctx.lineTo(bLen - 16 * scale, -rFront + 3 * scale);
  ctx.lineTo(bLen - 16 * scale, -rFront + 7 * scale);
  ctx.lineTo(4 * scale, -rBack + 9 * scale);
  ctx.closePath();
  ctx.fill();

  // Pivot wheel.
  ctx.fillStyle = '#2c2824';
  ctx.beginPath();
  ctx.arc(10 * scale, 14 * scale, 14 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d49a3a';
  ctx.beginPath();
  ctx.arc(10 * scale, 14 * scale, 5 * scale, 0, Math.PI * 2);
  ctx.fill();

  // Brief muzzle burst ring right after firing.
  if (flashAlpha > 0.02) {
    ctx.globalAlpha = flashAlpha * 0.7;
    ctx.strokeStyle = '#e5482b';
    ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    ctx.ellipse(bLen + (1 - flashAlpha) * 26 * scale, 0, 8 * scale, (16 + (1 - flashAlpha) * 28) * scale, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

function render() {
  ctx.fillStyle = '#f5f0e7';
  ctx.fillRect(0, 0, width, height);

  // Subtle warm architectural corner framing lines.
  ctx.strokeStyle = 'rgba(22, 20, 18, 0.07)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, height * 0.91 + 28 * scale);
  ctx.lineTo(width, height * 0.91 + 28 * scale);
  ctx.stroke();

  // Compressed-air smoke puffs from the muzzle.
  for (let i = 0; i < puffs.length; i++) {
    const pf = puffs[i];
    if (!pf.active) continue;
    const k = 1 - pf.age / pf.life;
    ctx.fillStyle = `rgba(218, 208, 194, ${k * k * 0.55})`;
    ctx.beginPath();
    ctx.arc(pf.x, pf.y, pf.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Confetti pieces with 3D foreshortening and front/back face flip shading.
  let activeCount = 0;
  for (let i = 0; i < MAX_PIECES; i++) {
    const p = pieces[i];
    if (!p.active) continue;
    activeCount++;

    const fade = Math.min(1, (p.life - p.age) / 0.7);
    const cosX = Math.cos(p.rx);
    const cosY = Math.cos(p.ry);
    const scaleY = Math.max(0.16, Math.abs(cosX));
    const frontFacing = cosX * cosY >= 0;

    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rz);
    ctx.scale(1, scaleY);
    ctx.fillStyle = frontFacing ? p.front : p.back;

    if (p.kind === 2) {
      ctx.beginPath();
      ctx.moveTo(0, -p.h * 0.85);
      ctx.lineTo(p.w * 0.65, 0);
      ctx.lineTo(0, p.h * 0.85);
      ctx.lineTo(-p.w * 0.65, 0);
      ctx.closePath();
      ctx.fill();
    } else if (p.kind === 1) {
      // Gently curved fluttering streamer ribbon.
      const bend = Math.sin(p.rx * 1.4) * p.h * 1.2;
      ctx.beginPath();
      ctx.moveTo(-p.w * 0.5, -p.h * 0.5);
      ctx.quadraticCurveTo(0, -p.h * 0.5 + bend, p.w * 0.5, -p.h * 0.5);
      ctx.lineTo(p.w * 0.5, p.h * 0.5);
      ctx.quadraticCurveTo(0, p.h * 0.5 + bend, -p.w * 0.5, p.h * 0.5);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
    }
    ctx.restore();
  }

  drawCannon();

  counterOut.textContent = `SALVO ${String(salvoNum).padStart(2, '0')} · ${String(activeCount).padStart(3, '0')} SLIPS`;
}

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.min(width / 1280, height / 720);
}

fireBtn.addEventListener('click', () => {
  fireSalvo();
});

new ResizeObserver(resize).observe(hero);
resize();

// Warm-start with an initial cannon salvo already fanned cleanly across the sky.
fireSalvo();
for (let i = 0; i < 24; i++) step(0.025);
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
