/**
 * Vector Hair Fur Field.
 * Hundreds of fine directional hair/grass strands are anchored on a jittered grid and drawn
 * as tapered quadratic curves that bend smoothly away from the moving pointer with spring
 * recovery and warm highlight shifts under deflection.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 36; // horizontal strand density
const ROWS = 20; // vertical strand density (COLS * ROWS = 720 strands)
const STRAND_LENGTH = 44; // base length of each hair strand in px
const PUSH_RADIUS = 235; // radial wind influence distance around pointer (px)
const BEND_STRENGTH = 46; // maximum tip deflection away from pointer (px)
const SPRING_K = 42; // stiffness pulling strands back to upright breeze angle
const DAMPING = 7.4; // damping of strand spring motion
const WIND_SPEED = 1.4; // ambient meadow sway frequency
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const countEl = document.querySelector('[data-count]');
const windEl = document.querySelector('[data-wind]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let strands = [];
const pointer = { x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0, active: false };

// Deterministic PRNG so layout is consistent across resizes
function makeRand(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function buildField() {
  const rand = makeRand(4219);
  const padX = 28;
  const padY = 28;
  const cellW = (width - padX * 2) / Math.max(1, COLS - 1);
  const cellH = (height - padY * 2) / Math.max(1, ROWS - 1);

  strands = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const x = padX + c * cellW + (rand() - 0.5) * cellW * 0.52;
      const y = padY + r * cellH + (rand() - 0.5) * cellH * 0.52;
      const len = STRAND_LENGTH * (0.78 + rand() * 0.44);
      const restAngle = -Math.PI * 0.44 + (rand() - 0.5) * 0.24;
      strands.push({
        x,
        y,
        len,
        restAngle,
        phase: (c * 0.22 + r * 0.17) + rand() * 0.6,
        bendX: 0,
        bendY: 0,
        velX: 0,
        velY: 0,
        stress: 0,
        shade: rand(),
      });
    }
  }
  countEl.textContent = `${strands.length} STRANDS · SPRING FIELD`;
}

function layout() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildField();
}

function onPointer(e) {
  const rect = stage.getBoundingClientRect();
  const nx = e.clientX - rect.left;
  const ny = e.clientY - rect.top;
  if (!pointer.active) {
    pointer.x = nx;
    pointer.y = ny;
    pointer.tx = nx;
    pointer.ty = ny;
    pointer.active = true;
  } else {
    pointer.vx = (nx - pointer.tx) * 0.6;
    pointer.vy = (ny - pointer.ty) * 0.6;
    pointer.tx = nx;
    pointer.ty = ny;
  }
}

stage.addEventListener('pointerenter', onPointer);
stage.addEventListener('pointermove', onPointer);
stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});

function step(dt) {
  pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 15);
  pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 15);
  pointer.vx *= Math.pow(0.08, dt);
  pointer.vy *= Math.pow(0.08, dt);

  const rSq = PUSH_RADIUS * PUSH_RADIUS;

  for (let i = 0; i < strands.length; i++) {
    const s = strands[i];
    let targetX = 0;
    let targetY = 0;
    let stressTarget = 0;

    if (pointer.active) {
      const dx = s.x - pointer.x;
      const dy = s.y - pointer.y;
      const dSq = dx * dx + dy * dy;
      if (dSq < rSq) {
        const dist = Math.sqrt(dSq) || 1;
        const falloff = Math.pow(1 - dist / PUSH_RADIUS, 1.55);
        // Push radially away from pointer plus subtle directional wake
        targetX = (dx / dist) * BEND_STRENGTH * falloff + pointer.vx * falloff * 0.85;
        targetY = (dy / dist) * BEND_STRENGTH * falloff + pointer.vy * falloff * 0.85;
        stressTarget = falloff;
      }
    }

    const ax = (targetX - s.bendX) * SPRING_K - s.velX * DAMPING;
    const ay = (targetY - s.bendY) * SPRING_K - s.velY * DAMPING;
    s.velX += ax * dt;
    s.velY += ay * dt;
    s.bendX += s.velX * dt;
    s.bendY += s.velY * dt;
    s.stress += (stressTarget - s.stress) * Math.min(1, dt * 10);
  }
}

function render(now) {
  ctx.clearRect(0, 0, width, height);

  // Subtle ambient shadow pocket under the pointer when active
  if (pointer.active) {
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, PUSH_RADIUS * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(150, 114, 48, 0.08)';
    ctx.fill();
  }

  ctx.lineCap = 'round';

  for (let i = 0; i < strands.length; i++) {
    const s = strands[i];
    const breeze = Math.sin(now * WIND_SPEED + s.phase) * 0.14;
    const angle = s.restAngle + breeze;

    const restTipX = s.x + Math.cos(angle) * s.len;
    const restTipY = s.y + Math.sin(angle) * s.len;

    const tipX = restTipX + s.bendX;
    const tipY = restTipY + s.bendY;

    // Control point bends less than the tip for a natural supple arc
    const ctrlX = s.x + (restTipX - s.x) * 0.52 + s.bendX * 0.34;
    const ctrlY = s.y + (restTipY - s.y) * 0.52 + s.bendY * 0.34;

    const st = Math.min(1, s.stress * 1.35);
    const r = Math.round(34 + st * 150 + s.shade * 18);
    const g = Math.round(54 + st * 78 + s.shade * 26);
    const b = Math.round(39 + st * 10 + s.shade * 14);

    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
    ctx.strokeStyle = `rgba(${r},${g},${b},${(0.62 + st * 0.36).toFixed(2)})`;
    ctx.lineWidth = 1.25 + st * 0.95;
    ctx.stroke();

    // Fine root follicle dot for tactile density
    if (st > 0.12) {
      ctx.fillStyle = `rgba(176, 122, 42, ${(st * 0.55).toFixed(2)})`;
      ctx.fillRect(tipX - 1, tipY - 1, 2.2, 2.2);
    }
  }

  windEl.textContent = pointer.active
    ? `PARTING · ${Math.round(pointer.x)}, ${Math.round(pointer.y)}`
    : 'CALM BREEZE';
}

new ResizeObserver(layout).observe(stage);
layout();
render(0);

let lastTs = performance.now();
function frame(ts) {
  const rawDt = Math.max(0.001, (ts - lastTs) / 1000);
  lastTs = ts;
  let remaining = Math.min(rawDt, 0.2);
  while (remaining > 0) {
    const dt = Math.min(remaining, 1 / 60);
    step(dt);
    remaining -= dt;
  }
  render(ts / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
