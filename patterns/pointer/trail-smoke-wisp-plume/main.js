/**
 * Smoke Wisp Plume.
 * Exhales soft translucent smoke puffs from the pointer that rise with buoyancy, curl on
 * sinusoidal sway, swell and dissolve. The puff sprite is pre-rendered once to an offscreen
 * canvas; the frame loop only recycles pooled particles and blits pixels.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PUFF_LIFE = 3.4; // seconds each puff drifts before dissolving
const RISE_SPEED = 52; // steady upward buoyancy (px/s)
const SWAY_AMP = 30; // horizontal curl amplitude (px/s)
const START_RADIUS = 16; // initial puff radius (px)
const GROW_RATE = 20; // radius growth per second
const PUFF_ALPHA = 0.1; // peak opacity of a fresh puff
const IDLE_RATE = 13; // gentle smouldering puffs per second while resting
const SWEEP_RATE = 85; // extra puffs per second while sweeping fast
const STEP_PX = 9; // emission spacing along a sweep (px)
const SMOKE_RGB = [206, 196, 184];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const plumeEl = document.querySelector('[data-plume]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let viewW = 1;
let viewH = 1;

let seed = 7103;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// One soft radial puff sprite rendered once; everything else is drawImage blits.
function makePuffSprite() {
  const size = 128;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const g = off.getContext('2d');
  const c = size / 2;
  const grad = g.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0, `rgba(${SMOKE_RGB[0]}, ${SMOKE_RGB[1]}, ${SMOKE_RGB[2]}, 0.85)`);
  grad.addColorStop(0.45, `rgba(${SMOKE_RGB[0]}, ${SMOKE_RGB[1]}, ${SMOKE_RGB[2]}, 0.34)`);
  grad.addColorStop(0.78, `rgba(${SMOKE_RGB[0]}, ${SMOKE_RGB[1]}, ${SMOKE_RGB[2]}, 0.08)`);
  grad.addColorStop(1, `rgba(${SMOKE_RGB[0]}, ${SMOKE_RGB[1]}, ${SMOKE_RGB[2]}, 0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return off;
}
const puffSprite = makePuffSprite();

const MAX_PUFFS = 240;
const px = new Float32Array(MAX_PUFFS);
const py = new Float32Array(MAX_PUFFS);
const pvx = new Float32Array(MAX_PUFFS);
const pvy = new Float32Array(MAX_PUFFS);
const pr = new Float32Array(MAX_PUFFS);
const pborn = new Float32Array(MAX_PUFFS);
const plife = new Float32Array(MAX_PUFFS);
const pseed = new Float32Array(MAX_PUFFS);
const pAlive = new Uint8Array(MAX_PUFFS);
let cursor = 0;
let livePuffs = 0;

const pointer = {
  active: false,
  x: 0,
  y: 0,
  lastX: 0,
  lastY: 0,
  lastTime: 0,
  vx: 0,
  speed: 0,
};

function resize() {
  viewW = Math.max(1, stage.clientWidth);
  viewH = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(viewW * DPR);
  canvas.height = Math.round(viewH * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function exhale(x, y, inheritVx, now) {
  const i = cursor;
  cursor = (cursor + 1) % MAX_PUFFS;
  if (!pAlive[i]) livePuffs++;
  pAlive[i] = 1;
  px[i] = x + (rand() - 0.5) * 10;
  py[i] = y + (rand() - 0.5) * 10;
  pvx[i] = inheritVx * 0.2 + (rand() - 0.5) * 24;
  pvy[i] = -(RISE_SPEED * (0.45 + rand() * 0.5));
  pr[i] = START_RADIUS * (0.7 + rand() * 0.7);
  pborn[i] = now;
  plife[i] = PUFF_LIFE * (0.72 + rand() * 0.5);
  pseed[i] = rand() * 100;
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
    exhale(x, y, 0, now);
    return;
  }

  const dx = x - pointer.lastX;
  const dy = y - pointer.lastY;
  const dist = Math.hypot(dx, dy);
  const dt = Math.max(0.008, now - pointer.lastTime);
  pointer.speed = dist / dt;
  pointer.vx = dist > 0 ? dx / dt : 0;

  const steps = Math.max(1, Math.min(24, Math.ceil(dist / STEP_PX)));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const sampleTime = pointer.lastTime + (now - pointer.lastTime) * t;
    exhale(pointer.lastX + dx * t, pointer.lastY + dy * t, pointer.vx, sampleTime);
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
let idleDebt = 0;
let statTimer = 0;

function render(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.1, Math.max(0.001, now - prevTime));
  prevTime = now;

  ctx.clearRect(0, 0, viewW, viewH);

  if (pointer.active) {
    // Sweeps exhale harder, resting embers smoulder gently: the plume never fully dies.
    const rate = IDLE_RATE + Math.min(1, pointer.speed / 700) * SWEEP_RATE;
    idleDebt += dt * rate;
    while (idleDebt >= 1) {
      idleDebt -= 1;
      exhale(pointer.x, pointer.y, pointer.vx, now);
    }
  }

  livePuffs = 0;
  for (let i = 0; i < MAX_PUFFS; i++) {
    if (!pAlive[i]) continue;
    const age = now - pborn[i];
    if (age >= plife[i]) {
      pAlive[i] = 0;
      continue;
    }
    livePuffs++;
    const k = age / plife[i];

    // Buoyancy eases toward the steady rise; sway curls the plume side to side.
    pvy[i] += (-(RISE_SPEED * (0.7 + 0.5 * k)) - pvy[i]) * Math.min(1, 1.4 * dt);
    const swayPhase = now * (1.1 + (pseed[i] % 1) * 0.9) + pseed[i] * 6.28;
    const sway = Math.sin(swayPhase) * SWAY_AMP * (0.35 + 0.65 * k);
    px[i] += (pvx[i] * Math.pow(0.3, dt) + sway) * dt;
    py[i] += pvy[i] * dt;
    pr[i] += GROW_RATE * (0.5 + k) * dt;

    // Fade in fast, dissolve slowly with height.
    const fadeIn = Math.min(1, age * 5);
    const alpha = PUFF_ALPHA * fadeIn * Math.pow(1 - k, 1.3);
    if (alpha <= 0.008) continue;
    const r = pr[i] * 2;
    ctx.globalAlpha = alpha;
    ctx.drawImage(puffSprite, px[i] - r, py[i] - r, r * 2, r * 2);
  }

  ctx.globalAlpha = 1;

  statTimer += dt;
  if (statTimer > 0.5) {
    plumeEl.textContent = `${livePuffs} puffs`;
    statTimer = 0;
  }

  requestAnimationFrame(render);
}

requestAnimationFrame(render);
