/**
 * 2D mass-spring lattice propagating radial shockwaves across glowing nodes.
 * Uses pre-rendered offscreen glow sprites so every frame stays fast under software rendering.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 30; // horizontal lattice nodes
const ROWS = 18; // vertical lattice nodes
const NEIGHBOR_K = 210; // spring stiffness between adjacent lattice nodes
const ANCHOR_K = 38; // restoring spring stiffness toward rest position
const DAMPING = 1.15; // velocity damping coefficient (1/s)
const PULSE_INTERVAL = 0.92; // seconds between automatic radial shockwaves
const PULSE_STRENGTH = 720; // radial outward velocity impulse (px/s)
const PULSE_RADIUS = 155; // falloff radius of each shockwave impulse (px)
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const energyEl = document.querySelector('[data-energy]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const COUNT = COLS * ROWS;

// Flat typed arrays for zero-allocation physics integration
const restX = new Float32Array(COUNT);
const restY = new Float32Array(COUNT);
const posX = new Float32Array(COUNT);
const posY = new Float32Array(COUNT);
const velX = new Float32Array(COUNT);
const velY = new Float32Array(COUNT);
const forceX = new Float32Array(COUNT);
const forceY = new Float32Array(COUNT);
const energy = new Float32Array(COUNT);

const PULSE_POINTS = [
  [0.64, 0.48],
  [0.78, 0.30],
  [0.54, 0.70],
  [0.82, 0.68],
  [0.44, 0.34],
];

let width = 1280;
let height = 720;
let spacingX = 40;
let spacingY = 40;
let pulseClock = 0;
let pulseIndex = 0;
const shockRings = [];

// Pre-bake cyan and indigo glow sprites once to avoid per-frame gradient allocation
function makeGlowSprite(inner, mid, outer) {
  const s = 64;
  const off = document.createElement('canvas');
  off.width = s;
  off.height = s;
  const octx = off.getContext('2d');
  const g = octx.createRadialGradient(s / 2, s / 2, 1, s / 2, s / 2, s / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, mid);
  g.addColorStop(1, outer);
  octx.fillStyle = g;
  octx.fillRect(0, 0, s, s);
  return off;
}

const cyanGlow = makeGlowSprite('rgba(230, 255, 252, 0.95)', 'rgba(64, 236, 212, 0.45)', 'rgba(64, 236, 212, 0)');
const indigoGlow = makeGlowSprite('rgba(220, 226, 255, 0.9)', 'rgba(110, 125, 255, 0.4)', 'rgba(110, 125, 255, 0)');

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const padX = width * 0.05;
  const padY = height * 0.08;
  spacingX = (width - padX * 2) / (COLS - 1);
  spacingY = (height - padY * 2) / (ROWS - 1);

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      const rx = padX + c * spacingX;
      const ry = padY + r * spacingY;
      const dx = posX[i] - restX[i];
      const dy = posY[i] - restY[i];
      restX[i] = rx;
      restY[i] = ry;
      posX[i] = rx + (Number.isFinite(dx) ? dx : 0);
      posY[i] = ry + (Number.isFinite(dy) ? dy : 0);
    }
  }
}

function resetPositions() {
  for (let i = 0; i < COUNT; i++) {
    posX[i] = restX[i];
    posY[i] = restY[i];
    velX[i] = 0;
    velY[i] = 0;
    energy[i] = 0;
  }
}

function triggerShockwave(cx, cy, strength = PULSE_STRENGTH) {
  shockRings.push({ x: cx, y: cy, radius: 12, alpha: 0.9 });
  if (shockRings.length > 5) shockRings.shift();

  for (let i = 0; i < COUNT; i++) {
    const dx = posX[i] - cx;
    const dy = posY[i] - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < PULSE_RADIUS * 1.45 && dist > 0.01) {
      const band = Math.exp(-(((dist - 28) / (PULSE_RADIUS * 0.65)) ** 2));
      const push = strength * band;
      velX[i] += (dx / dist) * push;
      velY[i] += (dy / dist) * push;
    }
  }
}

function stepPhysics(dt) {
  pulseClock += dt;
  if (pulseClock >= PULSE_INTERVAL) {
    pulseClock -= PULSE_INTERVAL;
    const [fx, fy] = PULSE_POINTS[pulseIndex % PULSE_POINTS.length];
    pulseIndex++;
    triggerShockwave(width * fx, height * fy);
  }

  for (let i = shockRings.length - 1; i >= 0; i--) {
    shockRings[i].radius += 310 * dt;
    shockRings[i].alpha -= 0.72 * dt;
    if (shockRings[i].alpha <= 0) shockRings.splice(i, 1);
  }

  forceX.fill(0);
  forceY.fill(0);

  // Anchor restoring forces
  for (let i = 0; i < COUNT; i++) {
    forceX[i] = (restX[i] - posX[i]) * ANCHOR_K;
    forceY[i] = (restY[i] - posY[i]) * ANCHOR_K;
  }

  // Structural + diagonal shear springs so shockwaves radiate as circular rings
  const shearK = NEIGHBOR_K * 0.42;
  for (let r = 0; r < ROWS; r++) {
    const rowOff = r * COLS;
    for (let c = 0; c < COLS; c++) {
      const i = rowOff + c;
      if (c + 1 < COLS) {
        const j = i + 1;
        const dx = posX[j] - posX[i] - spacingX;
        const dy = posY[j] - posY[i];
        const fx = dx * NEIGHBOR_K;
        const fy = dy * NEIGHBOR_K;
        forceX[i] += fx;
        forceY[i] += fy;
        forceX[j] -= fx;
        forceY[j] -= fy;
      }
      if (r + 1 < ROWS) {
        const j = i + COLS;
        const dx = posX[j] - posX[i];
        const dy = posY[j] - posY[i] - spacingY;
        const fx = dx * NEIGHBOR_K;
        const fy = dy * NEIGHBOR_K;
        forceX[i] += fx;
        forceY[i] += fy;
        forceX[j] -= fx;
        forceY[j] -= fy;
      }
      if (r + 1 < ROWS && c + 1 < COLS) {
        const j = i + COLS + 1;
        const dx = posX[j] - posX[i] - spacingX;
        const dy = posY[j] - posY[i] - spacingY;
        const fx = dx * shearK;
        const fy = dy * shearK;
        forceX[i] += fx;
        forceY[i] += fy;
        forceX[j] -= fx;
        forceY[j] -= fy;
      }
      if (r + 1 < ROWS && c > 0) {
        const j = i + COLS - 1;
        const dx = posX[j] - posX[i] + spacingX;
        const dy = posY[j] - posY[i] - spacingY;
        const fx = dx * shearK;
        const fy = dy * shearK;
        forceX[i] += fx;
        forceY[i] += fy;
        forceX[j] -= fx;
        forceY[j] -= fy;
      }
    }
  }

  // Semi-implicit Euler integration with pinned perimeter damping
  const damp = Math.exp(-DAMPING * dt);
  for (let r = 0; r < ROWS; r++) {
    const rowOff = r * COLS;
    for (let c = 0; c < COLS; c++) {
      const i = rowOff + c;
      const border = r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1;
      if (border) {
        posX[i] = restX[i];
        posY[i] = restY[i];
        velX[i] = 0;
        velY[i] = 0;
        energy[i] = 0;
        continue;
      }
      velX[i] = (velX[i] + forceX[i] * dt) * damp;
      velY[i] = (velY[i] + forceY[i] * dt) * damp;
      posX[i] += velX[i] * dt;
      posY[i] += velY[i] * dt;
      const disp = Math.hypot(posX[i] - restX[i], posY[i] - restY[i]);
      const spd = Math.hypot(velX[i], velY[i]);
      energy[i] = Math.min(1, disp / 16 + spd / 210);
    }
  }
}

function draw() {
  ctx.fillStyle = '#060a12';
  ctx.fillRect(0, 0, width, height);

  // Expanding shockwave pulse rings
  for (let i = 0; i < shockRings.length; i++) {
    const ring = shockRings[i];
    ctx.strokeStyle = `rgba(94, 234, 212, ${ring.alpha * 0.42})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Resting lattice edges in one crisp low-energy pass
  ctx.strokeStyle = 'rgba(42, 68, 108, 0.42)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let r = 0; r < ROWS; r++) {
    const rowOff = r * COLS;
    for (let c = 0; c < COLS; c++) {
      const i = rowOff + c;
      if (c + 1 < COLS) {
        ctx.moveTo(posX[i], posY[i]);
        ctx.lineTo(posX[i + 1], posY[i + 1]);
      }
      if (r + 1 < ROWS) {
        ctx.moveTo(posX[i], posY[i]);
        ctx.lineTo(posX[i + COLS], posY[i + COLS]);
      }
    }
  }
  ctx.stroke();

  // Energized edges highlighted by local strain
  ctx.lineWidth = 1.65;
  for (let r = 0; r < ROWS; r++) {
    const rowOff = r * COLS;
    for (let c = 0; c < COLS; c++) {
      const i = rowOff + c;
      const e1 = energy[i];
      if (c + 1 < COLS) {
        const e = (e1 + energy[i + 1]) * 0.5;
        if (e > 0.14) {
          ctx.strokeStyle = e > 0.48
            ? `rgba(94, 234, 212, ${Math.min(0.95, e)})`
            : `rgba(116, 134, 255, ${e * 0.85})`;
          ctx.beginPath();
          ctx.moveTo(posX[i], posY[i]);
          ctx.lineTo(posX[i + 1], posY[i + 1]);
          ctx.stroke();
        }
      }
      if (r + 1 < ROWS) {
        const e = (e1 + energy[i + COLS]) * 0.5;
        if (e > 0.14) {
          ctx.strokeStyle = e > 0.48
            ? `rgba(94, 234, 212, ${Math.min(0.95, e)})`
            : `rgba(116, 134, 255, ${e * 0.85})`;
          ctx.beginPath();
          ctx.moveTo(posX[i], posY[i]);
          ctx.lineTo(posX[i + COLS], posY[i + COLS]);
          ctx.stroke();
        }
      }
    }
  }

  // Luminous nodes + offscreen glow halos for excited vertices
  let peak = 0;
  for (let i = 0; i < COUNT; i++) {
    const e = energy[i];
    if (e > peak) peak = e;
    const x = posX[i];
    const y = posY[i];

    if (e > 0.16) {
      const size = 18 + e * 38;
      ctx.globalAlpha = Math.min(0.95, e * 1.15);
      ctx.drawImage(e > 0.42 ? cyanGlow : indigoGlow, x - size / 2, y - size / 2, size, size);
      ctx.globalAlpha = 1;
    }

    const r = 1.9 + e * 3.1;
    ctx.fillStyle = e > 0.52 ? '#e6fffb' : e > 0.2 ? '#5eead4' : '#3a5378';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  energyEl.textContent = (peak * 9.8).toFixed(2);
}

layout();
resetPositions();
// Warm-start with an active shockwave already propagating across the lattice
triggerShockwave(width * PULSE_POINTS[0][0], height * PULSE_POINTS[0][1], PULSE_STRENGTH * 1.15);
pulseIndex = 1;
pulseClock = 0.65;
const fixedDt = 1 / 60;
for (let s = 0; s < 18; s++) {
  stepPhysics(fixedDt);
}
draw();

hero.addEventListener('pointerdown', (e) => {
  const rect = hero.getBoundingClientRect();
  triggerShockwave(e.clientX - rect.left, e.clientY - rect.top, PULSE_STRENGTH * 1.25);
});
new ResizeObserver(() => {
  layout();
  draw();
}).observe(hero);

let lastTime = performance.now();
function frame(now) {
  const elapsed = Math.min(0.25, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const substeps = Math.max(1, Math.min(16, Math.ceil(elapsed / fixedDt)));
  const stepDt = elapsed / substeps;
  for (let i = 0; i < substeps; i++) {
    stepPhysics(stepDt);
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
