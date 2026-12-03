/**
 * Laser Beam Tracker.
 * Four machined corner emitter turrets pivot smoothly to aim crisp multi-layered additive
 * laser beams directly onto the moving pointer coordinates, with a pre-rendered focal flare
 * and traveling photonic pulses along each beam.
 */

// --- Tunables ---------------------------------------------------------------------------------
const EMITTER_INSET = 34; // inset of the four corner emitter turrets from viewport edges (px)
const BEAM_SMOOTH = 16; // tracking speed of the beam convergence point
const PULSE_SPEED = 460; // speed of photonic ticks racing along each beam (px/s)
const CORE_WIDTH = 1.6; // width of the incandescent white-pink laser core (px)
const GLOW_WIDTH = 14; // width of the outer ruby optical bloom (px)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const modeEl = document.querySelector('[data-mode]');
const coordEl = document.querySelector('[data-coord]');
const spanEl = document.querySelector('[data-span]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

// Pre-render the convergence focal flare sprite once (no per-frame gradients).
const FLARE_SIZE = 160;
const flareSprite = document.createElement('canvas');
flareSprite.width = FLARE_SIZE;
flareSprite.height = FLARE_SIZE;
{
  const fctx = flareSprite.getContext('2d');
  const h = FLARE_SIZE / 2;
  const grad = fctx.createRadialGradient(h, h, 0, h, h, h);
  grad.addColorStop(0, 'rgba(255, 250, 252, 1)');
  grad.addColorStop(0.12, 'rgba(255, 130, 162, 0.88)');
  grad.addColorStop(0.32, 'rgba(255, 34, 82, 0.42)');
  grad.addColorStop(0.68, 'rgba(220, 18, 66, 0.08)');
  grad.addColorStop(1, 'rgba(220, 18, 66, 0)');
  fctx.fillStyle = grad;
  fctx.fillRect(0, 0, FLARE_SIZE, FLARE_SIZE);
}

let width = 1;
let height = 1;
let emitters = [];
const pointer = { x: 0, y: 0, tx: 0, ty: 0, active: false, power: 0 };

function layout() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const m = EMITTER_INSET;
  emitters = [
    { id: 'E1', x: m, y: m },
    { id: 'E2', x: width - m, y: m },
    { id: 'E3', x: m, y: height - m },
    { id: 'E4', x: width - m, y: height - m },
  ];
  if (!pointer.active) {
    pointer.x = width * 0.5;
    pointer.y = height * 0.5;
    pointer.tx = pointer.x;
    pointer.ty = pointer.y;
  }
}

function onPointer(e) {
  const rect = stage.getBoundingClientRect();
  pointer.tx = e.clientX - rect.left;
  pointer.ty = e.clientY - rect.top;
  if (!pointer.active) {
    pointer.x = pointer.tx;
    pointer.y = pointer.ty;
    pointer.active = true;
  }
}

stage.addEventListener('pointerenter', onPointer);
stage.addEventListener('pointermove', onPointer);
stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});

function drawEmitterHousing(em, angle, activePower) {
  ctx.save();
  ctx.translate(em.x, em.y);

  // Base mounting plate
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.fillStyle = '#13141c';
  ctx.fill();
  ctx.strokeStyle = activePower > 0.1 ? 'rgba(255, 68, 108, 0.75)' : 'rgba(255, 110, 140, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Rotating laser barrel aimed at target
  ctx.rotate(angle);
  ctx.fillStyle = '#242634';
  ctx.fillRect(0, -4.5, 22, 9);
  ctx.strokeStyle = 'rgba(255, 190, 206, 0.4)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0, -4.5, 22, 9);

  // Emitter aperture tip glow
  ctx.beginPath();
  ctx.arc(21, 0, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = activePower > 0.1 ? '#ff8ba5' : 'rgba(255, 60, 100, 0.45)';
  ctx.fill();

  ctx.restore();
}

function render(now, dt) {
  const targetPower = pointer.active ? 1 : 0;
  pointer.power += (targetPower - pointer.power) * Math.min(1, dt * 10);
  pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * BEAM_SMOOTH);
  pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * BEAM_SMOOTH);

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, width, height);

  // Subtle precision bench grid
  ctx.strokeStyle = 'rgba(255, 72, 112, 0.055)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 80; x < width; x += 80) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, height);
  }
  for (let y = 80; y < height; y += 80) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
  }
  ctx.stroke();

  // Standby pilot rays when idle, full converging beams when active
  ctx.globalCompositeOperation = 'lighter';
  let totalDist = 0;

  for (let i = 0; i < emitters.length; i++) {
    const em = emitters[i];
    const dx = pointer.x - em.x;
    const dy = pointer.y - em.y;
    const dist = Math.hypot(dx, dy) || 1;
    const angle = Math.atan2(dy, dx);
    totalDist += dist;

    const sx = em.x + Math.cos(angle) * 21;
    const sy = em.y + Math.sin(angle) * 21;

    if (pointer.power > 0.02) {
      const p = pointer.power;
      const ex = sx + (pointer.x - sx) * p;
      const ey = sy + (pointer.y - sy) * p;

      // Outer ruby optical bloom
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.strokeStyle = `rgba(255, 24, 72, ${(0.18 * p).toFixed(3)})`;
      ctx.lineWidth = GLOW_WIDTH;
      ctx.stroke();

      // Mid crimson beam
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.strokeStyle = `rgba(255, 58, 102, ${(0.58 * p).toFixed(3)})`;
      ctx.lineWidth = 4.6;
      ctx.stroke();

      // Crisp incandescent core
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.strokeStyle = `rgba(255, 232, 238, ${(0.95 * p).toFixed(3)})`;
      ctx.lineWidth = CORE_WIDTH;
      ctx.stroke();

      // Photonic energy pulse racing along the beam
      const pulsePos = ((now * PULSE_SPEED + i * 110) % dist) / dist;
      if (pulsePos < p) {
        const px = sx + (pointer.x - sx) * pulsePos;
        const py = sy + (pointer.y - sy) * pulsePos;
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 240, 245, 0.9)';
        ctx.fill();
      }
    } else {
      // Short standby pilot alignment laser pointing inward
      const pilotLen = 96;
      const px = sx + Math.cos(angle) * pilotLen;
      const py = sy + Math.sin(angle) * pilotLen;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(px, py);
      ctx.strokeStyle = 'rgba(255, 42, 88, 0.24)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }

  // Convergence focal flare & precision lock-on brackets at pointer
  if (pointer.power > 0.04) {
    const r = 56 * (0.7 + pointer.power * 0.35 + Math.sin(now * 12) * 0.04);
    ctx.globalAlpha = pointer.power;
    ctx.drawImage(flareSprite, pointer.x - r, pointer.y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;

    ctx.globalCompositeOperation = 'source-over';
    const box = 22;
    const arm = 7;
    ctx.strokeStyle = 'rgba(255, 198, 212, 0.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    // 4 crisp corner target brackets
    ctx.moveTo(pointer.x - box, pointer.y - box + arm);
    ctx.lineTo(pointer.x - box, pointer.y - box);
    ctx.lineTo(pointer.x - box + arm, pointer.y - box);

    ctx.moveTo(pointer.x + box - arm, pointer.y - box);
    ctx.lineTo(pointer.x + box, pointer.y - box);
    ctx.lineTo(pointer.x + box, pointer.y - box + arm);

    ctx.moveTo(pointer.x - box, pointer.y + box - arm);
    ctx.lineTo(pointer.x - box, pointer.y + box);
    ctx.lineTo(pointer.x - box + arm, pointer.y + box);

    ctx.moveTo(pointer.x + box - arm, pointer.y + box);
    ctx.lineTo(pointer.x + box, pointer.y + box);
    ctx.lineTo(pointer.x + box, pointer.y + box - arm);
    ctx.stroke();

    // Live coordinate pill beside convergence point
    ctx.font = `600 10px ${MONO}`;
    const label = `${Math.round(pointer.x)} , ${Math.round(pointer.y)}`;
    ctx.fillStyle = 'rgba(12, 8, 13, 0.82)';
    ctx.fillRect(pointer.x + 28, pointer.y - 10, 74, 20);
    ctx.strokeStyle = 'rgba(255, 72, 112, 0.65)';
    ctx.strokeRect(pointer.x + 28, pointer.y - 10, 74, 20);
    ctx.fillStyle = '#ffd9e2';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, pointer.x + 35, pointer.y);
  }

  // Draw emitter housings cleanly on top
  ctx.globalCompositeOperation = 'source-over';
  for (const em of emitters) {
    const angle = Math.atan2(pointer.y - em.y, pointer.x - em.x);
    drawEmitterHousing(em, angle, pointer.power);
  }

  if (pointer.active) {
    modeEl.textContent = 'LOCKED';
    coordEl.textContent = `TARGET ${Math.round(pointer.x)} · ${Math.round(pointer.y)}`;
    spanEl.innerHTML = `CONVERGENCE <b>${Math.round(totalDist)} PX SUM</b>`;
  } else {
    modeEl.textContent = 'STANDBY';
    coordEl.textContent = 'TARGET — · —';
    spanEl.innerHTML = 'CONVERGENCE <b>IDLE</b>';
  }
}

new ResizeObserver(layout).observe(stage);
layout();
render(0, 0.016);

let prevTs = performance.now();
function frame(ts) {
  const dt = Math.min(0.1, Math.max(0.001, (ts - prevTs) / 1000));
  prevTs = ts;
  render(ts / 1000, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
