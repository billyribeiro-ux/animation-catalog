/**
 * Suspended Verlet physics chain bridge with traveling sinusoidal impulses.
 *
 * A chain of point masses connected by distance constraints hangs between two architectural
 * pylons. Fixed-timestep Verlet integration solves gravity, damping and constraint relaxation,
 * while two counter-traveling wave packets excite the links with visible harmonic ripples.
 */

// --- Tunables ---------------------------------------------------------------------------------
const NUM_NODES = 34; // total chain nodes including pinned endpoints
const CONSTRAINT_ITERS = 16; // Gauss-Seidel distance-constraint iterations per substep
const GRAVITY = 1280; // downward acceleration in px/s^2
const DAMPING = 0.992; // velocity retention per physics substep
const SLACK = 1.075; // chain length multiplier relative to horizontal span
const WAVE_SPEED = 3.2; // radians per second of the traveling excitation wave
const WAVE_FORCE = 2900; // peak harmonic impulse acceleration in px/s^2
const SUBSTEP = 1 / 120; // fixed Verlet integration step in seconds
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const nodesEl = document.querySelector('[data-nodes]');
const itersEl = document.querySelector('[data-iters]');
const deflectEl = document.querySelector('[data-deflect]');
const phaseEl = document.querySelector('[data-phase]');

nodesEl.textContent = String(NUM_NODES);
itersEl.textContent = `${CONSTRAINT_ITERS}×`;

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let leftX = 0;
let rightX = 1;
let anchorY = 0;
let towerTopY = 0;
let restLen = 10;

// Pre-allocated parallel arrays for the deck chain and upper suspension cable.
const x = new Float32Array(NUM_NODES);
const y = new Float32Array(NUM_NODES);
const ox = new Float32Array(NUM_NODES);
const oy = new Float32Array(NUM_NODES);
const strain = new Float32Array(NUM_NODES);

const pointer = { active: false, x: 0, y: 0 };
let simTime = 0;
let accumulator = 0;

function resetBridge() {
  leftX = width * 0.085;
  rightX = width * 0.915;
  anchorY = height * 0.50;
  towerTopY = height * 0.30;
  const span = rightX - leftX;
  restLen = (span * SLACK) / (NUM_NODES - 1);

  for (let i = 0; i < NUM_NODES; i++) {
    const t = i / (NUM_NODES - 1);
    const sag = Math.sin(t * Math.PI) * height * 0.14;
    const px = leftX + span * t;
    const py = anchorY + sag;
    x[i] = ox[i] = px;
    y[i] = oy[i] = py;
    strain[i] = 0;
  }
}

function stepPhysics(dt) {
  simTime += dt;
  const dt2 = dt * dt;
  const last = NUM_NODES - 1;

  // Traveling Gaussian wave packet moving left-to-right + secondary counter-harmonic.
  const pulseCenter = ((simTime * 0.42) % 1.36) - 0.18;

  for (let i = 1; i < last; i++) {
    const u = i / last;
    const vx = (x[i] - ox[i]) * DAMPING;
    const vy = (y[i] - oy[i]) * DAMPING;
    ox[i] = x[i];
    oy[i] = y[i];

    // Envelope tapers impulses near the anchored pylons.
    const env = Math.sin(u * Math.PI);
    const dist = u - pulseCenter;
    const packet = Math.exp(-((dist / 0.14) ** 2));
    const wave =
      Math.sin(u * Math.PI * 3 - simTime * WAVE_SPEED) * WAVE_FORCE * 0.48 * env +
      Math.cos(u * Math.PI * 5 - simTime * WAVE_SPEED * 1.45) * WAVE_FORCE * 0.85 * packet * env;
    const swayX = Math.sin(simTime * 1.6 + u * Math.PI * 2) * 180 * env;

    let ax = swayX;
    let ay = GRAVITY + wave;

    if (pointer.active) {
      const dx = x[i] - pointer.x;
      const dy = y[i] - pointer.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < 24000 && d2 > 4) {
        const push = (1 - Math.sqrt(d2) / 155) * 4200;
        ay += push * (dy >= 0 ? 1 : -1);
      }
    }

    x[i] += vx + ax * dt2;
    y[i] += vy + ay * dt2;
  }

  // Relax distance constraints.
  for (let iter = 0; iter < CONSTRAINT_ITERS; iter++) {
    x[0] = leftX;
    y[0] = anchorY;
    x[last] = rightX;
    y[last] = anchorY;

    for (let i = 0; i < last; i++) {
      const dx = x[i + 1] - x[i];
      const dy = y[i + 1] - y[i];
      const dist = Math.hypot(dx, dy) || 0.0001;
      const diff = (dist - restLen) / dist;
      if (iter === CONSTRAINT_ITERS - 1) {
        strain[i] = Math.min(1, Math.abs(dist - restLen) * 0.55);
      }
      const oxCorr = dx * diff * 0.5;
      const oyCorr = dy * diff * 0.5;
      if (i > 0) {
        x[i] += oxCorr;
        y[i] += oyCorr;
      }
      if (i + 1 < last) {
        x[i + 1] -= oxCorr;
        y[i + 1] -= oyCorr;
      }
    }
  }
}

function drawGrid() {
  const step = 44;
  ctx.strokeStyle = 'rgba(24, 23, 20, 0.055)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = step; gx < width; gx += step) {
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
  }
  for (let gy = step; gy < height; gy += step) {
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
  }
  ctx.stroke();

  // Horizontal datum line through anchor elevation.
  ctx.save();
  ctx.setLineDash([5, 6]);
  ctx.strokeStyle = 'rgba(24, 23, 20, 0.16)';
  ctx.beginPath();
  ctx.moveTo(0, anchorY);
  ctx.lineTo(width, anchorY);
  ctx.stroke();
  ctx.restore();
}

function drawPylon(px) {
  const baseY = height * 0.87;
  const topW = 10;
  const botW = 24;

  // Backstay cable anchored to frame edge.
  const outerX = px < width * 0.5 ? 0 : width;
  ctx.strokeStyle = 'rgba(24, 23, 20, 0.35)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(px, towerTopY + 8);
  ctx.lineTo(outerX, baseY - 26);
  ctx.stroke();

  // Concrete / steel truss pylon body.
  ctx.fillStyle = '#22201c';
  ctx.beginPath();
  ctx.moveTo(px - topW * 0.5, towerTopY);
  ctx.lineTo(px + topW * 0.5, towerTopY);
  ctx.lineTo(px + botW * 0.5, baseY);
  ctx.lineTo(px - botW * 0.5, baseY);
  ctx.closePath();
  ctx.fill();

  // Crossbar saddle at deck anchor.
  ctx.fillStyle = '#c64724';
  ctx.fillRect(px - 16, anchorY - 4, 32, 8);
  ctx.fillStyle = '#181714';
  ctx.beginPath();
  ctx.arc(px, towerTopY, 5, 0, Math.PI * 2);
  ctx.fill();
}

function render() {
  ctx.clearRect(0, 0, width, height);
  drawGrid();

  const last = NUM_NODES - 1;
  const span = rightX - leftX;

  // Compute upper main suspension cable curve influenced lightly by bridge centroid sway.
  let maxDeflect = 0;
  let midDy = 0;
  for (let i = 1; i < last; i++) {
    const restSag = anchorY + Math.sin((i / last) * Math.PI) * height * 0.14;
    const d = Math.abs(y[i] - restSag);
    if (d > maxDeflect) maxDeflect = d;
    midDy += y[i] - restSag;
  }
  midDy /= NUM_NODES;

  // Vertical tension hangers connecting upper suspension cable to each Verlet deck node.
  ctx.lineWidth = 1.1;
  for (let i = 1; i < last; i++) {
    const u = i / last;
    const cableY = towerTopY + Math.sin(u * Math.PI) * (anchorY - towerTopY + height * 0.04) + midDy * 0.35 * Math.sin(u * Math.PI);
    const speed = Math.hypot(x[i] - ox[i], y[i] - oy[i]);
    const hot = Math.min(1, speed * 0.45);
    ctx.strokeStyle = hot > 0.25 ? `rgba(198, 71, 36, ${0.28 + hot * 0.55})` : 'rgba(24, 23, 20, 0.22)';
    ctx.beginPath();
    ctx.moveTo(x[i], cableY);
    ctx.lineTo(x[i], y[i]);
    ctx.stroke();
  }

  // Upper parabolic suspension cable.
  ctx.strokeStyle = '#181714';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(leftX, towerTopY);
  for (let i = 1; i <= last; i++) {
    const u = i / last;
    const cx = leftX + span * u;
    const cy = towerTopY + Math.sin(u * Math.PI) * (anchorY - towerTopY + height * 0.04) + midDy * 0.35 * Math.sin(u * Math.PI);
    ctx.lineTo(cx, cy);
  }
  ctx.stroke();

  // Soft shadow rib beneath the deck.
  ctx.strokeStyle = 'rgba(24, 23, 20, 0.09)';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x[0], y[0] + 16);
  for (let i = 1; i <= last; i++) ctx.lineTo(x[i], y[i] + 16);
  ctx.stroke();

  // Deck plank links colored by velocity / tension energy.
  for (let i = 0; i < last; i++) {
    const vx = (x[i] - ox[i] + x[i + 1] - ox[i + 1]) * 0.5;
    const vy = (y[i] - oy[i] + y[i + 1] - oy[i + 1]) * 0.5;
    const energy = Math.min(1, Math.hypot(vx, vy) * 0.48 + strain[i] * 0.6);

    const r = Math.round(26 + (198 - 26) * energy);
    const g = Math.round(25 + (71 - 25) * energy);
    const b = Math.round(22 + (36 - 22) * energy);
    ctx.strokeStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x[i], y[i]);
    ctx.lineTo(x[i + 1], y[i + 1]);
    ctx.stroke();

    // Fine handrail cable slightly above deck.
    const dx = x[i + 1] - x[i];
    const dy = y[i + 1] - y[i];
    const len = Math.hypot(dx, dy) || 1;
    const nx = (dy / len) * 14;
    const ny = (-dx / len) * 14;
    ctx.strokeStyle = 'rgba(24, 23, 20, 0.38)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x[i] + nx, y[i] + ny);
    ctx.lineTo(x[i + 1] + nx, y[i + 1] + ny);
    ctx.stroke();
  }

  // Joint hinge pins along the Verlet chain.
  for (let i = 1; i < last; i++) {
    const speed = Math.hypot(x[i] - ox[i], y[i] - oy[i]);
    const active = speed > 0.7;
    ctx.fillStyle = active ? '#c64724' : '#f3efe6';
    ctx.strokeStyle = '#181714';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x[i], y[i], active ? 4.2 : 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  drawPylon(leftX);
  drawPylon(rightX);

  deflectEl.textContent = `${maxDeflect.toFixed(1)} px`;
  phaseEl.textContent = `${((simTime * WAVE_SPEED) % (Math.PI * 2)).toFixed(2)} rad`;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  resetBridge();
  // Warm up 1.4 seconds of physics so the traveling impulse is mid-span on frame 0.
  for (let i = 0; i < 168; i++) stepPhysics(SUBSTEP);
  render();
}

new ResizeObserver(layout).observe(hero);
layout();

hero.addEventListener('pointermove', (event) => {
  const rect = hero.getBoundingClientRect();
  pointer.active = true;
  pointer.x = event.clientX - rect.left;
  pointer.y = event.clientY - rect.top;
});
hero.addEventListener('pointerleave', () => {
  pointer.active = false;
});

let lastNow = performance.now();
function frame(now) {
  const dt = Math.min(0.18, Math.max(0.008, (now - lastNow) / 1000));
  lastNow = now;
  accumulator += dt;
  let steps = 0;
  while (accumulator >= SUBSTEP && steps < 22) {
    stepPhysics(SUBSTEP);
    accumulator -= SUBSTEP;
    steps++;
  }
  render();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
