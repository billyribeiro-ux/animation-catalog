/**
 * Wave Curtain Push.
 * Vertical hanging silk threads are simulated as damped spring oscillators along the x axis.
 * When the pointer moves across the stage, nearby threads part horizontally with a smooth
 * Gaussian vertical envelope, revealing the lit editorial plate behind the beaded silk veil.
 */

// --- Tunables ---------------------------------------------------------------------------------
const THREAD_COUNT = 76; // number of vertical hanging silk filaments
const SEGMENTS = 22; // curve resolution per filament
const PUSH_RADIUS_X = 210; // horizontal influence radius around pointer (px)
const PUSH_RADIUS_Y = 230; // vertical bell-curve spread around pointer (px)
const MAX_PUSH = 138; // maximum horizontal parting deflection (px)
const SPRING_STIFFNESS = 68; // spring return tension
const SPRING_DAMPING = 9.2; // spring damping ratio
const BEAD_STEP = 3; // draw a luminous silk bead every N segments
const IDLE_SWAY = 5.5; // gentle ambient breeze amplitude (px)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const statusEl = document.querySelector('[data-status]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
const pointer = { x: 0, y: 0, tx: 0, ty: 0, active: false, strength: 0 };

const threads = Array.from({ length: THREAD_COUNT }, (_, i) => ({
  index: i,
  frac: (i + 0.5) / THREAD_COUNT,
  phase: i * 0.41,
  tone: (i % 5) / 4,
  disp: 0,
  vel: 0,
  centerY: 0.5,
}));

let threadGrad = null;
let haloGrad = null;

function layout() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  threadGrad = ctx.createLinearGradient(0, 0, 0, height);
  threadGrad.addColorStop(0, 'rgba(240, 218, 192, 0.28)');
  threadGrad.addColorStop(0.28, 'rgba(235, 200, 162, 0.82)');
  threadGrad.addColorStop(0.55, 'rgba(247, 232, 212, 0.92)');
  threadGrad.addColorStop(0.84, 'rgba(210, 162, 126, 0.72)');
  threadGrad.addColorStop(1, 'rgba(148, 104, 84, 0.22)');

  haloGrad = ctx.createRadialGradient(0, 0, 6, 0, 0, PUSH_RADIUS_X * 1.15);
  haloGrad.addColorStop(0, 'rgba(244, 196, 148, 0.22)');
  haloGrad.addColorStop(0.5, 'rgba(218, 142, 102, 0.08)');
  haloGrad.addColorStop(1, 'rgba(218, 142, 102, 0)');
}

function updatePointer(e) {
  const rect = stage.getBoundingClientRect();
  pointer.tx = e.clientX - rect.left;
  pointer.ty = e.clientY - rect.top;
  if (!pointer.active) {
    pointer.x = pointer.tx;
    pointer.y = pointer.ty;
    pointer.active = true;
  }
}

stage.addEventListener('pointerenter', updatePointer);
stage.addEventListener('pointermove', updatePointer);
stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});

function stepPhysics(dt) {
  const targetStrength = pointer.active ? 1 : 0;
  pointer.strength += (targetStrength - pointer.strength) * Math.min(1, dt * 8);
  pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 14);
  pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 14);

  for (let i = 0; i < THREAD_COUNT; i++) {
    const t = threads[i];
    const baseX = t.frac * width;
    let targetDisp = 0;

    if (pointer.strength > 0.005) {
      const dx = baseX - pointer.x;
      const dist = Math.abs(dx);
      if (dist < PUSH_RADIUS_X * 1.8) {
        const norm = dist / PUSH_RADIUS_X;
        const dir = dx >= 0 ? 1 : -1;
        // Threads close to the pointer part cleanly left or right
        const falloff = Math.exp(-(norm * norm) * 1.15);
        const edgeSoft = Math.min(1, (dist + 18) / 36);
        targetDisp = dir * MAX_PUSH * falloff * edgeSoft * pointer.strength;
      }
      t.centerY += (pointer.y / height - t.centerY) * Math.min(1, dt * 9);
    }

    const force = (targetDisp - t.disp) * SPRING_STIFFNESS - t.vel * SPRING_DAMPING;
    t.vel += force * dt;
    t.disp += t.vel * dt;
  }
}

function render(now) {
  ctx.clearRect(0, 0, width, height);

  if (pointer.strength > 0.02) {
    ctx.save();
    ctx.translate(pointer.x, pointer.y);
    ctx.globalAlpha = pointer.strength;
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.arc(0, 0, PUSH_RADIUS_X * 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Subtle top brass rod
  ctx.fillStyle = 'rgba(228, 181, 137, 0.25)';
  ctx.fillRect(0, 0, width, 2);

  for (let i = 0; i < THREAD_COUNT; i++) {
    const t = threads[i];
    const baseX = t.frac * width;
    const focusY = t.centerY * height;
    const tension = Math.min(1, Math.abs(t.disp) / MAX_PUSH);

    ctx.beginPath();
    ctx.lineWidth = 1.1 + tension * 0.9;
    ctx.strokeStyle = tension > 0.25 ? '#f8dfc2' : threadGrad;
    ctx.globalAlpha = 0.56 + tension * 0.42;

    const pointsX = [];
    const pointsY = [];

    for (let s = 0; s <= SEGMENTS; s++) {
      const v = s / SEGMENTS;
      const y = v * height;
      const dy = (y - focusY) / PUSH_RADIUS_Y;
      // Pin at top (v=0) and soften near bottom (v=1)
      const pinEnvelope = Math.sin(v * Math.PI);
      const gauss = Math.exp(-(dy * dy) * 1.35) * pinEnvelope;
      const sway = Math.sin(now * 1.15 + t.phase + v * 2.4) * IDLE_SWAY * v;
      const x = baseX + t.disp * gauss + sway;
      pointsX.push(x);
      pointsY.push(y);
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Luminous silk beads along each thread
    for (let s = BEAD_STEP; s < SEGMENTS; s += BEAD_STEP) {
      const bx = pointsX[s];
      const by = pointsY[s];
      const beadR = 1.65 + tension * 1.15;
      ctx.beginPath();
      ctx.fillStyle = tension > 0.22 ? '#fff0dc' : '#d7b08a';
      ctx.globalAlpha = 0.4 + tension * 0.55;
      ctx.arc(bx, by, beadR, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.globalAlpha = 1;

  if (pointer.active) {
    statusEl.textContent = `Opening · ${Math.round(pointer.x)} × ${Math.round(pointer.y)}`;
  } else {
    statusEl.textContent = `${THREAD_COUNT} Strands · Resting`;
  }
}

new ResizeObserver(layout).observe(stage);
layout();
render(0);

let lastTime = performance.now();
function frame(ts) {
  const rawDt = Math.max(0.001, (ts - lastTime) / 1000);
  lastTime = ts;
  // Sub-step integration so slow software frames stay stable and responsive
  let remaining = Math.min(rawDt, 0.25);
  while (remaining > 0) {
    const step = Math.min(remaining, 1 / 60);
    stepPhysics(step);
    remaining -= step;
  }
  render(ts / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
