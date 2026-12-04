/**
 * Linked Verlet chain of glowing beads whipping in chaotic double-pendulum motion.
 *
 * A 12-bead inextensible Verlet chain with concentrated elbow and tip masses swings from
 * a resonantly driven pivot with active mechanical energy regulation so numerical constraint
 * dissipation never kills its chaotic momentum. High-velocity loops whip overhead and snap
 * through tight inflections, painting luminous violet and cyan phase-space ribbons.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BEAD_COUNT = 12; // linked beads in the pendulum chain
const GRAVITY = 1350; // downward gravitational acceleration in px/s^2
const PIVOT_DRIVE_AMP = 56; // horizontal harmonic pivot excitation in px
const PIVOT_DRIVE_FREQ = 3.1; // excitation frequency in rad/s
const TARGET_ENERGY = 2.6e6; // sustained kinetic + potential energy scale for lively chaotic whip
const ITERATIONS = 22; // distance-constraint relaxation passes per substep
const TRAIL_LENGTH = 115; // stored trail samples for glowing ribbon arcs
const WARMUP_STEPS = 85; // pre-simulation steps so full sweeping ribbons show on frame 0
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const velEl = document.querySelector('[data-vel]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let pivotBaseX = 820;
let pivotBaseY = 310;
let segLen = 28;

const px = new Float32Array(BEAD_COUNT);
const py = new Float32Array(BEAD_COUNT);
const ox = new Float32Array(BEAD_COUNT);
const oy = new Float32Array(BEAD_COUNT);
const mass = new Float32Array(BEAD_COUNT);
const invMass = new Float32Array(BEAD_COUNT);
const beadRadius = new Float32Array(BEAD_COUNT);

const MID_IDX = Math.floor(BEAD_COUNT * 0.5);
const TIP_IDX = BEAD_COUNT - 1;
const tipTrailX = new Float32Array(TRAIL_LENGTH);
const tipTrailY = new Float32Array(TRAIL_LENGTH);
const midTrailX = new Float32Array(TRAIL_LENGTH);
const midTrailY = new Float32Array(TRAIL_LENGTH);
let trailHead = 0;
let trailCount = 0;

function makeSprite(r, g, b, size) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gctx = c.getContext('2d');
  const h = size / 2;
  const grad = gctx.createRadialGradient(h, h, 0, h, h, h);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  grad.addColorStop(0.24, `rgba(${r}, ${g}, ${b}, 0.9)`);
  grad.addColorStop(0.58, `rgba(${r}, ${g}, ${b}, 0.28)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, size, size);
  return c;
}

const spriteAmber = makeSprite(255, 178, 72, 72);
const spriteViolet = makeSprite(192, 132, 252, 84);
const spriteCyan = makeSprite(56, 189, 248, 96);

function initChain() {
  pivotBaseX = width * 0.64;
  pivotBaseY = height * 0.44;
  segLen = Math.min(width, height) * 0.041;

  // High-energy inverted double-pendulum pose: upper arm swept up-right, lower arm folded up-left.
  for (let i = 0; i < BEAD_COUNT; i++) {
    const angle = i <= MID_IDX ? -1.05 + i * 0.06 : -2.55 - (i - MID_IDX) * 0.07;
    const prevX = i === 0 ? pivotBaseX : px[i - 1];
    const prevY = i === 0 ? pivotBaseY : py[i - 1];
    px[i] = i === 0 ? pivotBaseX : prevX + Math.cos(angle) * segLen;
    py[i] = i === 0 ? pivotBaseY : prevY + Math.sin(angle) * segLen;

    // Strong initial angular impulse so it immediately whips through high-speed arcs.
    const speed = i === 0 ? 0 : (i <= MID_IDX ? 2.6 : 5.2) * (i / BEAD_COUNT);
    ox[i] = px[i] + Math.sin(angle) * speed;
    oy[i] = py[i] - Math.cos(angle) * speed;

    if (i === 0) {
      mass[i] = 0;
      invMass[i] = 0;
      beadRadius[i] = 6.5;
    } else if (i === MID_IDX) {
      mass[i] = 4.2;
      invMass[i] = 1 / 4.2;
      beadRadius[i] = 9.5;
    } else if (i === TIP_IDX) {
      mass[i] = 3.8;
      invMass[i] = 1 / 3.8;
      beadRadius[i] = 11;
    } else {
      mass[i] = 1.0;
      invMass[i] = 1.0;
      beadRadius[i] = 5 + (i / BEAD_COUNT) * 2.4;
    }
  }
  trailHead = 0;
  trailCount = 0;
}

const pointer = { active: false, x: 0, y: 0 };
hero.addEventListener('pointermove', (e) => {
  const rect = hero.getBoundingClientRect();
  pointer.active = true;
  pointer.x = e.clientX - rect.left;
  pointer.y = e.clientY - rect.top;
});
hero.addEventListener('pointerleave', () => {
  pointer.active = false;
});

function recordTrail() {
  tipTrailX[trailHead] = px[TIP_IDX];
  tipTrailY[trailHead] = py[TIP_IDX];
  midTrailX[trailHead] = px[MID_IDX];
  midTrailY[trailHead] = py[MID_IDX];
  trailHead = (trailHead + 1) % TRAIL_LENGTH;
  if (trailCount < TRAIL_LENGTH) trailCount++;
}

function stepPhysics(dt, clock) {
  const dt2 = dt * dt;
  const invDt = 1 / dt;

  // Resonant pivot motion injects continuous chaotic phase shifts.
  const pivX = pivotBaseX + Math.sin(clock * PIVOT_DRIVE_FREQ) * PIVOT_DRIVE_AMP;
  const pivY = pivotBaseY + Math.sin(clock * PIVOT_DRIVE_FREQ * 1.5) * (PIVOT_DRIVE_AMP * 0.28);
  px[0] = ox[0] = pivX;
  py[0] = oy[0] = pivY;

  // Measure instantaneous kinetic energy to gently counteract constraint numerical damping.
  let kinetic = 0;
  for (let i = 1; i < BEAD_COUNT; i++) {
    const vx = (px[i] - ox[i]) * invDt;
    const vy = (py[i] - oy[i]) * invDt;
    kinetic += 0.5 * mass[i] * (vx * vx + vy * vy);
  }
  const boost = kinetic < TARGET_ENERGY ? 1.0032 : kinetic > TARGET_ENERGY * 2.4 ? 0.9965 : 1.0;

  for (let i = 1; i < BEAD_COUNT; i++) {
    const vx = (px[i] - ox[i]) * boost;
    const vy = (py[i] - oy[i]) * boost;
    ox[i] = px[i];
    oy[i] = py[i];

    let fx = 0;
    let fy = GRAVITY;

    if (pointer.active && i >= BEAD_COUNT - 4) {
      const dx = pointer.x - px[i];
      const dy = pointer.y - py[i];
      const d = Math.hypot(dx, dy);
      if (d < 170 && d > 1) {
        fx += (dx / d) * 2400;
        fy += (dy / d) * 2400;
      }
    }

    px[i] += vx + fx * dt2;
    py[i] += vy + fy * dt2;
  }

  for (let iter = 0; iter < ITERATIONS; iter++) {
    px[0] = pivX;
    py[0] = pivY;
    for (let i = 0; i < BEAD_COUNT - 1; i++) {
      const a = i;
      const b = i + 1;
      const dx = px[b] - px[a];
      const dy = py[b] - py[a];
      const d = Math.hypot(dx, dy) + 0.0001;
      const diff = (d - segLen) / d;
      const wA = invMass[a];
      const wB = invMass[b];
      const wSum = wA + wB;
      if (wSum === 0) continue;
      const ratioA = wA / wSum;
      const ratioB = wB / wSum;
      px[a] += dx * diff * ratioA;
      py[a] += dy * diff * ratioA;
      px[b] -= dx * diff * ratioB;
      py[b] -= dy * diff * ratioB;
    }
  }
}

function drawRibbon(tx, ty, r, g, b, maxWidth) {
  if (trailCount < 3) return;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const start = (trailHead - trailCount + TRAIL_LENGTH) % TRAIL_LENGTH;
  for (let k = 1; k < trailCount; k++) {
    const i0 = (start + k - 1) % TRAIL_LENGTH;
    const i1 = (start + k) % TRAIL_LENGTH;
    const t = k / trailCount;
    const alpha = Math.pow(t, 1.55) * 0.88;
    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 1.0 + t * maxWidth;
    ctx.beginPath();
    ctx.moveTo(tx[i0], ty[i0]);
    ctx.lineTo(tx[i1], ty[i1]);
    ctx.stroke();
  }
}

function render() {
  ctx.clearRect(0, 0, width, height);

  // Subtle polar telemetry rings centered on the pivot anchor.
  ctx.strokeStyle = 'rgba(242, 239, 232, 0.06)';
  ctx.lineWidth = 1;
  const maxReach = segLen * (BEAD_COUNT - 1);
  for (let ring = 1; ring <= 3; ring++) {
    ctx.beginPath();
    ctx.arc(pivotBaseX, pivotBaseY, (maxReach * ring) / 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Luminous phase-space ribbon trails under additive compositing.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  drawRibbon(midTrailX, midTrailY, 192, 132, 252, 4.4);
  drawRibbon(tipTrailX, tipTrailY, 56, 189, 248, 5.8);
  ctx.restore();

  // Sleek metallic chain rods connecting beads.
  for (let i = 0; i < BEAD_COUNT - 1; i++) {
    const t = i / (BEAD_COUNT - 1);
    const r = Math.round(250 - t * 190);
    const g = Math.round(182 - t * 20 + t * 28);
    const b = Math.round(88 + t * 165);
    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.85)`;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(px[i], py[i]);
    ctx.lineTo(px[i + 1], py[i + 1]);
    ctx.stroke();
  }

  // Pivot drive rail hardware.
  ctx.strokeStyle = 'rgba(245, 179, 92, 0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(pivotBaseX - PIVOT_DRIVE_AMP - 14, pivotBaseY);
  ctx.lineTo(pivotBaseX + PIVOT_DRIVE_AMP + 14, pivotBaseY);
  ctx.stroke();

  // Glowing beads blitted from pre-rendered sprites.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < BEAD_COUNT; i++) {
    const sprite = i === TIP_IDX ? spriteCyan : i >= MID_IDX ? spriteViolet : spriteAmber;
    const size = beadRadius[i] * 5.8;
    ctx.drawImage(sprite, px[i] - size * 0.5, py[i] - size * 0.5, size, size);
  }
  ctx.restore();

  for (let i = 0; i < BEAD_COUNT; i++) {
    ctx.fillStyle = i === 0 ? '#f5b35c' : '#ffffff';
    ctx.beginPath();
    ctx.arc(px[i], py[i], beadRadius[i] * 0.54, 0, Math.PI * 2);
    ctx.fill();
  }

  const tipSpeed = Math.hypot(px[TIP_IDX] - ox[TIP_IDX], py[TIP_IDX] - oy[TIP_IDX]) * 180;
  velEl.textContent = `${Math.round(tipSpeed).toString().padStart(4, '0')} px/s`;
}

let simClock = 0;

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  simClock = 0;
  initChain();
  for (let i = 0; i < WARMUP_STEPS; i++) {
    for (let s = 0; s < 3; s++) {
      simClock += 1 / 180;
      stepPhysics(1 / 180, simClock);
    }
    recordTrail();
  }
  render();
}

new ResizeObserver(resize).observe(hero);
resize();

let lastTime = performance.now();
let accum = 0;
const SUB_DT = 1 / 180;
let subCounter = 0;

function frame(now) {
  const dt = Math.min(0.1, Math.max(0.008, (now - lastTime) / 1000));
  lastTime = now;
  accum += dt;
  let steps = 0;
  while (accum >= SUB_DT && steps < 14) {
    simClock += SUB_DT;
    stepPhysics(SUB_DT, simClock);
    accum -= SUB_DT;
    steps++;
    subCounter++;
    if (subCounter % 3 === 0) recordTrail();
  }
  render();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
