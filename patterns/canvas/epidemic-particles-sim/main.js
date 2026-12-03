/**
 * Bouncing 2D epidemic particle chamber with luminous collision state transfers.
 *
 * Particles undergo elastic 2D disc collisions inside a bounded chamber. When an active coral
 * particle strikes a susceptible emerald particle, it transfers state and spawns an expanding
 * shockwave ring. Active particles transition into sapphire recovery and gradually re-enter the
 * susceptible pool so color waves propagate continuously.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PARTICLE_COUNT = 136; // bouncing particles inside the chamber
const PARTICLE_RADIUS = 6.2; // disc collision radius in px
const BASE_SPEED = 155; // typical particle velocity in px/s
const RECOVERY_TIME = 3.4; // seconds an active particle stays infectious before recovering
const IMMUNITY_TIME = 4.6; // seconds a recovered particle waits before becoming susceptible again
const INITIAL_INFECTED = 12; // seeded carriers on the left edge of the chamber
const WARMUP_SEC = 1.25; // seconds simulated synchronously before the first capture
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const sEl = document.querySelector('[data-s]');
const iEl = document.querySelector('[data-i]');
const rEl = document.querySelector('[data-r]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
const box = { x: 0, y: 0, w: 600, h: 480 };

// Cached radial glow sprites for the three states (0 = emerald, 1 = coral, 2 = sapphire).
function makeSprite(core, mid, outer) {
  const c = document.createElement('canvas');
  c.width = 56;
  c.height = 56;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(28, 28, 2, 28, 28, 28);
  grad.addColorStop(0, core);
  grad.addColorStop(0.32, mid);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, 56, 56);
  return c;
}
const sprites = [
  makeSprite('rgba(195,255,235,0.95)', 'rgba(59,224,166,0.45)', 'rgba(59,224,166,0)'),
  makeSprite('rgba(255,245,220,1)', 'rgba(255,98,61,0.72)', 'rgba(255,98,61,0)'),
  makeSprite('rgba(210,226,255,0.95)', 'rgba(111,148,255,0.45)', 'rgba(111,148,255,0)'),
];

// Parallel typed arrays for zero-allocation physics updates.
const px = new Float32Array(PARTICLE_COUNT);
const py = new Float32Array(PARTICLE_COUNT);
const vx = new Float32Array(PARTICLE_COUNT);
const vy = new Float32Array(PARTICLE_COUNT);
const state = new Uint8Array(PARTICLE_COUNT); // 0=S, 1=I, 2=R
const timer = new Float32Array(PARTICLE_COUNT);

// Fixed pool of collision shockwave rings.
const MAX_RIPPLES = 48;
const ripX = new Float32Array(MAX_RIPPLES);
const ripY = new Float32Array(MAX_RIPPLES);
const ripAge = new Float32Array(MAX_RIPPLES);
const ripMax = new Float32Array(MAX_RIPPLES);
const ripActive = new Uint8Array(MAX_RIPPLES);
let ripCursor = 0;

let seed = 8821;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function spawnRipple(x, y, maxR) {
  ripX[ripCursor] = x;
  ripY[ripCursor] = y;
  ripAge[ripCursor] = 0;
  ripMax[ripCursor] = maxR;
  ripActive[ripCursor] = 1;
  ripCursor = (ripCursor + 1) % MAX_RIPPLES;
}

function initParticles() {
  seed = 8821;
  ripActive.fill(0);
  const pad = PARTICLE_RADIUS + 6;
  const cols = Math.ceil(Math.sqrt(PARTICLE_COUNT * (box.w / Math.max(1, box.h))));
  const rows = Math.ceil(PARTICLE_COUNT / cols);
  const cellW = (box.w - pad * 2) / cols;
  const cellH = (box.h - pad * 2) / rows;

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    px[i] = box.x + pad + (col + 0.25 + rand() * 0.5) * cellW;
    py[i] = box.y + pad + (row + 0.25 + rand() * 0.5) * cellH;
    const angle = rand() * Math.PI * 2;
    const spd = BASE_SPEED * (0.72 + rand() * 0.56);
    vx[i] = Math.cos(angle) * spd;
    vy[i] = Math.sin(angle) * spd;
    state[i] = 0;
    timer[i] = 0;
  }

  // Seed initial infectious cluster along the left flank of the chamber.
  let seeded = 0;
  for (let i = 0; i < PARTICLE_COUNT && seeded < INITIAL_INFECTED; i++) {
    if (px[i] < box.x + box.w * 0.24) {
      state[i] = 1;
      timer[i] = rand() * 0.4;
      seeded++;
    }
  }
}

function stepSim(dt) {
  const minX = box.x + PARTICLE_RADIUS;
  const maxX = box.x + box.w - PARTICLE_RADIUS;
  const minY = box.y + PARTICLE_RADIUS;
  const maxY = box.y + box.h - PARTICLE_RADIUS;
  const minDist = PARTICLE_RADIUS * 2;
  const minDist2 = minDist * minDist;

  let infectedCount = 0;

  // Integrate positions, wall bounces and SIRS timers.
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    px[i] += vx[i] * dt;
    py[i] += vy[i] * dt;

    if (px[i] < minX) {
      px[i] = minX;
      vx[i] = Math.abs(vx[i]);
    } else if (px[i] > maxX) {
      px[i] = maxX;
      vx[i] = -Math.abs(vx[i]);
    }
    if (py[i] < minY) {
      py[i] = minY;
      vy[i] = Math.abs(vy[i]);
    } else if (py[i] > maxY) {
      py[i] = maxY;
      vy[i] = -Math.abs(vy[i]);
    }

    if (state[i] === 1) {
      timer[i] += dt;
      if (timer[i] >= RECOVERY_TIME) {
        state[i] = 2;
        timer[i] = 0;
      } else {
        infectedCount++;
      }
    } else if (state[i] === 2) {
      timer[i] += dt;
      if (timer[i] >= IMMUNITY_TIME) {
        state[i] = 0;
        timer[i] = 0;
      }
    }
  }

  // Re-ignite a fresh carrier if the active wave ever drops too low.
  if (infectedCount < 3) {
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      if (state[i] === 0) {
        state[i] = 1;
        timer[i] = 0;
        spawnRipple(px[i], py[i], 54);
        break;
      }
    }
  }

  // Elastic pairwise collisions + luminous state transfer.
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    for (let j = i + 1; j < PARTICLE_COUNT; j++) {
      const dx = px[j] - px[i];
      const dy = py[j] - py[i];
      const d2 = dx * dx + dy * dy;
      if (d2 < minDist2 && d2 > 0.0001) {
        const dist = Math.sqrt(d2);
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = (minDist - dist) * 0.5;
        px[i] -= nx * overlap;
        py[i] -= ny * overlap;
        px[j] += nx * overlap;
        py[j] += ny * overlap;

        const rvx = vx[j] - vx[i];
        const rvy = vy[j] - vy[i];
        const vn = rvx * nx + rvy * ny;
        if (vn < 0) {
          vx[i] += vn * nx;
          vy[i] += vn * ny;
          vx[j] -= vn * nx;
          vy[j] -= vn * ny;
        }

        const si = state[i];
        const sj = state[j];
        if (si === 1 && sj === 0) {
          state[j] = 1;
          timer[j] = 0;
          spawnRipple((px[i] + px[j]) * 0.5, (py[i] + py[j]) * 0.5, 42);
        } else if (sj === 1 && si === 0) {
          state[i] = 1;
          timer[i] = 0;
          spawnRipple((px[i] + px[j]) * 0.5, (py[i] + py[j]) * 0.5, 42);
        }
      }
    }
  }

  // Advance expanding collision ripples.
  for (let r = 0; r < MAX_RIPPLES; r++) {
    if (!ripActive[r]) continue;
    ripAge[r] += dt * 1.45;
    if (ripAge[r] >= 1) ripActive[r] = 0;
  }
}

function render() {
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#080b10';
  ctx.fillRect(0, 0, width, height);

  // Bounded chamber enclosure.
  ctx.fillStyle = '#0d121b';
  ctx.strokeStyle = 'rgba(130, 155, 195, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.w, box.h, 14);
  ctx.fill();
  ctx.stroke();

  // Subtle internal chamber grid.
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(130, 155, 195, 0.055)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const step = 48;
  for (let gx = box.x + step; gx < box.x + box.w; gx += step) {
    ctx.moveTo(gx, box.y);
    ctx.lineTo(gx, box.y + box.h);
  }
  for (let gy = box.y + step; gy < box.y + box.h; gy += step) {
    ctx.moveTo(box.x, gy);
    ctx.lineTo(box.x + box.w, gy);
  }
  ctx.stroke();

  // Proximity transmission filaments between nearby active carriers.
  ctx.strokeStyle = 'rgba(255, 112, 74, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    if (state[i] !== 1) continue;
    for (let j = i + 1; j < PARTICLE_COUNT; j++) {
      if (state[j] !== 1) continue;
      const dx = px[j] - px[i];
      const dy = py[j] - py[i];
      if (dx * dx + dy * dy < 3800) {
        ctx.moveTo(px[i], py[i]);
        ctx.lineTo(px[j], py[j]);
      }
    }
  }
  ctx.stroke();

  // Expanding state-transfer shockwave rings.
  for (let r = 0; r < MAX_RIPPLES; r++) {
    if (!ripActive[r]) continue;
    const t = ripAge[r];
    const rad = PARTICLE_RADIUS + t * ripMax[r];
    const alpha = (1 - t) * (1 - t) * 0.72;
    ctx.strokeStyle = `rgba(255, 134, 86, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 2.2 * (1 - t) + 0.6;
    ctx.beginPath();
    ctx.arc(ripX[r], ripY[r], rad, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Luminous particle glow halos + crisp solid cores.
  ctx.globalCompositeOperation = 'lighter';
  let countS = 0;
  let countI = 0;
  let countR = 0;
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const st = state[i];
    if (st === 0) countS++;
    else if (st === 1) countI++;
    else countR++;
    const size = st === 1 ? 46 : 30;
    ctx.drawImage(sprites[st], px[i] - size * 0.5, py[i] - size * 0.5, size, size);
  }

  ctx.globalCompositeOperation = 'source-over';
  const fills = ['#3be0a6', '#ff7b54', '#7ea0ff'];
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    ctx.fillStyle = fills[state[i]];
    ctx.beginPath();
    ctx.arc(px[i], py[i], PARTICLE_RADIUS * (state[i] === 1 ? 0.92 : 0.78), 0, Math.PI * 2);
    ctx.fill();
  }

  // Bottom SIR proportion bar inside the chamber rim.
  const barY = box.y + box.h - 6;
  const wS = (countS / PARTICLE_COUNT) * box.w;
  const wI = (countI / PARTICLE_COUNT) * box.w;
  ctx.fillStyle = '#3be0a6';
  ctx.fillRect(box.x, barY, wS, 6);
  ctx.fillStyle = '#ff623d';
  ctx.fillRect(box.x + wS, barY, wI, 6);
  ctx.fillStyle = '#6f94ff';
  ctx.fillRect(box.x + wS + wI, barY, box.w - wS - wI, 6);

  ctx.restore();

  sEl.textContent = String(countS).padStart(3, '0');
  iEl.textContent = String(countI).padStart(3, '0');
  rEl.textContent = String(countR).padStart(3, '0');
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 920;
  box.x = side ? Math.round(width * 0.42) : Math.round(width * 0.06);
  box.y = Math.round(height * 0.09);
  box.w = Math.max(240, Math.round(width * 0.94) - box.x);
  box.h = Math.max(240, Math.round(height * 0.82));

  initParticles();
  const warmSteps = Math.round(WARMUP_SEC / (1 / 60));
  for (let s = 0; s < warmSteps; s++) stepSim(1 / 60);
  render();
}

new ResizeObserver(layout).observe(hero);
layout();

let lastNow = performance.now();
function frame(now) {
  const dt = Math.min(0.16, Math.max(0.008, (now - lastNow) / 1000));
  lastNow = now;
  const substeps = Math.max(1, Math.ceil(dt / (1 / 60)));
  const subDt = dt / substeps;
  for (let s = 0; s < substeps; s++) stepSim(subDt);
  render();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
