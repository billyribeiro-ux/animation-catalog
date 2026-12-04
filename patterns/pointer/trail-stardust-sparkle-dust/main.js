/**
 * Stardust Sparkle Dust.
 * Emits four-point star particles from the moving pointer with inherited velocity, individual
 * twinkle phase clocks and gentle upward drift. Star sprites and the ambient field are
 * pre-rendered / pre-seeded so the frame loop only blits pixels — no per-frame allocations.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SHED_RATE = 150; // sparks per second at full sweep speed
const MAX_SPARKS = 620; // hard cap on live particles
const LIFE_MIN = 1.3; // shortest sparkle life (s)
const LIFE_MAX = 2.5; // longest sparkle life (s)
const INHERIT = 0.16; // fraction of pointer velocity each spark keeps
const TWINKLE_HZ = 4.2; // base twinkle cycles per second
const AMBIENT_STARS = 90; // slow background stars
const STEP_PX = 7; // spacing of emission points along a sweep
const GOLD = [255, 223, 130];
const IVORY = [255, 246, 228];
const ICE = [168, 198, 255];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');
const rateEl = document.querySelector('[data-rate]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let viewW = 1;
let viewH = 1;

let seed = 20259;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Pre-render one four-point star sprite per palette color (drawn once, blitted every frame).
function makeStarSprite(rgb, size = 64) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const g = off.getContext('2d');
  const c = size / 2;
  const col = (a) => `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${a})`;

  const core = g.createRadialGradient(c, c, 0, c, c, c * 0.4);
  core.addColorStop(0, 'rgba(255, 255, 255, 1)');
  core.addColorStop(0.35, col(0.85));
  core.addColorStop(1, col(0));
  g.fillStyle = core;
  g.fillRect(0, 0, size, size);

  // Two tapered cross rays: thin bright quads fading toward their tips.
  const ray = size * 0.46;
  g.save();
  g.translate(c, c);
  for (let k = 0; k < 2; k++) {
    const grad = k === 0
      ? g.createLinearGradient(-ray, 0, ray, 0)
      : g.createLinearGradient(0, -ray, 0, ray);
    grad.addColorStop(0, col(0));
    grad.addColorStop(0.5, col(0.95));
    grad.addColorStop(1, col(0));
    g.fillStyle = grad;
    if (k === 0) g.fillRect(-ray, -1.1, ray * 2, 2.2);
    else g.fillRect(-1.1, -ray, 2.2, ray * 2);
  }
  g.restore();
  return off;
}

const sprites = [makeStarSprite(GOLD), makeStarSprite(IVORY), makeStarSprite(ICE)];

// Structure-of-arrays particle pool; a ring cursor recycles slots so the loop never allocates.
const sx = new Float32Array(MAX_SPARKS);
const sy = new Float32Array(MAX_SPARKS);
const svx = new Float32Array(MAX_SPARKS);
const svy = new Float32Array(MAX_SPARKS);
const sborn = new Float32Array(MAX_SPARKS);
const slife = new Float32Array(MAX_SPARKS);
const sphase = new Float32Array(MAX_SPARKS);
const ssize = new Float32Array(MAX_SPARKS);
const ssprite = new Uint8Array(MAX_SPARKS);
const sAlive = new Uint8Array(MAX_SPARKS);
let cursor = 0;
let liveCount = 0;
let emissionDebt = 0;
let recentEmissions = 0;

const ambient = [];
for (let i = 0; i < AMBIENT_STARS; i++) {
  ambient.push({
    x: rand(),
    y: rand(),
    r: 0.7 + rand() * 1.6,
    phase: rand() * Math.PI * 2,
    speed: 0.4 + rand() * 1.1,
    warm: rand() > 0.6,
  });
}

const pointer = {
  active: false,
  x: 0,
  y: 0,
  lastX: 0,
  lastY: 0,
  lastTime: 0,
  vx: 0,
  vy: 0,
  speed: 0,
};

function resize() {
  viewW = Math.max(1, stage.clientWidth);
  viewH = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(viewW * DPR);
  canvas.height = Math.round(viewH * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function emit(x, y, ivx, ivy, now) {
  if (liveCount >= MAX_SPARKS) return;
  const i = cursor;
  cursor = (cursor + 1) % MAX_SPARKS;
  if (!sAlive[i]) liveCount++;
  sAlive[i] = 1;
  sx[i] = x + (rand() - 0.5) * 8;
  sy[i] = y + (rand() - 0.5) * 8;
  svx[i] = ivx + (rand() - 0.5) * 46;
  svy[i] = ivy + (rand() - 0.5) * 46 - 14;
  sborn[i] = now;
  slife[i] = LIFE_MIN + rand() * (LIFE_MAX - LIFE_MIN);
  sphase[i] = rand() * Math.PI * 2;
  ssize[i] = 5 + rand() * 11;
  ssprite[i] = rand() < 0.5 ? 0 : rand() < 0.75 ? 1 : 2;
  recentEmissions++;
}

function onPointerMove(e) {
  const rect = stage.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const now = performance.now() / 1000;

  if (!pointer.active) {
    pointer.active = true;
    pointer.x = x;
    pointer.y = y;
    pointer.lastX = x;
    pointer.lastY = y;
    pointer.lastTime = now;
    return;
  }

  const dx = x - pointer.lastX;
  const dy = y - pointer.lastY;
  const dist = Math.hypot(dx, dy);
  const dt = Math.max(0.008, now - pointer.lastTime);
  pointer.speed = dist / dt;
  pointer.vx = dist > 0 ? (dx / dt) : 0;
  pointer.vy = dist > 0 ? (dy / dt) : 0;

  const steps = Math.max(1, Math.min(30, Math.ceil(dist / STEP_PX)));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const sampleTime = pointer.lastTime + (now - pointer.lastTime) * t;
    emit(pointer.lastX + dx * t, pointer.lastY + dy * t, pointer.vx * INHERIT, pointer.vy * INHERIT, sampleTime);
  }

  pointer.x = x;
  pointer.y = y;
  pointer.lastX = x;
  pointer.lastY = y;
  pointer.lastTime = now;
}

window.addEventListener('pointermove', onPointerMove, { passive: true });
new ResizeObserver(resize).observe(stage);
resize();

let prevTime = performance.now() / 1000;
let rateTimer = 0;

function render(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.1, Math.max(0.001, now - prevTime));
  prevTime = now;

  ctx.clearRect(0, 0, viewW, viewH);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Ambient sky: slow stars breathe on their own clocks even before the pointer moves.
  for (let i = 0; i < ambient.length; i++) {
    const st = ambient[i];
    const tw = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(now * st.speed + st.phase));
    ctx.globalAlpha = tw * 0.5;
    ctx.fillStyle = st.warm ? 'rgba(240, 224, 180, 1)' : 'rgba(210, 222, 255, 1)';
    ctx.beginPath();
    ctx.arc(st.x * viewW, st.y * viewH, st.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Trickle a gentle stream of sparks while the pointer idles over the stage.
  if (pointer.active) {
    emissionDebt += dt * (16 + Math.min(1, pointer.speed / 900) * 30);
    while (emissionDebt >= 1) {
      emissionDebt -= 1;
      emit(pointer.x, pointer.y, pointer.vx * INHERIT * 0.4, pointer.vy * INHERIT * 0.4, now);
    }
  }

  // Sparkle particles: integrate drift, fade by lifetime, twinkle per particle phase.
  liveCount = 0;
  for (let i = 0; i < MAX_SPARKS; i++) {
    if (!sAlive[i]) continue;
    const age = now - sborn[i];
    if (age >= slife[i]) {
      sAlive[i] = 0;
      continue;
    }
    liveCount++;
    const k = age / slife[i];
    svx[i] *= Math.pow(0.35, dt);
    svy[i] = svy[i] * Math.pow(0.4, dt) - 9 * dt;
    sx[i] += svx[i] * dt;
    sy[i] += svy[i] * dt;

    const envelope = Math.sin(Math.min(1, k * 1.15) * Math.PI);
    const twinkle = 0.42 + 0.58 * Math.sin(now * TWINKLE_HZ * Math.PI * 2 + sphase[i] * 7);
    const alpha = Math.max(0, envelope * twinkle);
    if (alpha <= 0.015) continue;

    const grow = ssize[i] * (1 + k * 0.5);
    ctx.globalAlpha = alpha * 0.95;
    ctx.drawImage(sprites[ssprite[i]], sx[i] - grow / 2, sy[i] - grow / 2, grow, grow);
  }

  // A held four-point star glints under the pointer itself.
  if (pointer.active) {
    const glint = 0.8 + 0.2 * Math.sin(now * 6);
    ctx.globalAlpha = glint;
    ctx.drawImage(sprites[1], pointer.x - 21, pointer.y - 21, 42, 42);
  }

  ctx.restore();

  rateTimer += dt;
  if (rateTimer > 0.4) {
    rateEl.textContent = `${Math.round(recentEmissions / rateTimer)}/s`;
    rateTimer = 0;
    recentEmissions = 0;
    countEl.textContent = String(liveCount).padStart(3, '0');
  }

  requestAnimationFrame(render);
}

requestAnimationFrame(render);
