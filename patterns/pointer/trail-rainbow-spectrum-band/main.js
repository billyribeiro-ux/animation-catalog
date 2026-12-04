/**
 * Rainbow Spectrum Band.
 * Extrudes five chromatic offset strokes along the smoothed pointer path. Angular velocity
 * opens the perpendicular fan on sharp turns; additive blending recombines the layers into
 * white light on straight runs, exactly like a prism dispersing and recomposing a beam.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRAIL_LIFE = 2.2; // seconds the ribbon afterglow persists
const MAX_FAN = 34; // widest perpendicular spread (px) on the sharpest turn
const CURVE_GAIN = 0.16; // angular velocity (rad/s) to full fan opening
const CORE_WIDTH = 2.2; // central white filament width (px)
const SMOOTHING = 0.2; // curvature smoothing (higher = twitchier fan)
const STEP_PX = 8; // interpolation spacing along pointer jumps
const SPECTRUM = [
  '255, 59, 48', // red
  '255, 149, 0', // orange
  '52, 199, 89', // green
  '50, 173, 230', // cyan-blue
  '175, 82, 222', // violet
];
const LAYER_COUNT = 5; // must match SPECTRUM length
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const fanEl = document.querySelector('[data-fan]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let viewW = 1;
let viewH = 1;

const trail = [];
const pointer = {
  active: false,
  x: 0,
  y: 0,
  lastX: 0,
  lastY: 0,
  lastTime: 0,
  lastAngle: 0,
  smoothCurve: 0,
  fanOpen: 0,
};

function resize() {
  viewW = Math.max(1, stage.clientWidth);
  viewH = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(viewW * DPR);
  canvas.height = Math.round(viewH * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function angleWrap(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function samplePoint(x, y, born, speedNorm) {
  let curve = 0;
  const n = trail.length;
  if (n >= 2) {
    const p1 = trail[n - 2];
    const p2 = trail[n - 1];
    const a1 = Math.atan2(p2.y - p1.y, p2.x - p1.x);
    const a2 = Math.atan2(y - p2.y, x - p2.x);
    const dts = Math.max(0.012, born - p2.born);
    curve = angleWrap(a2 - a1) / dts; // signed angular velocity rad/s
  }
  trail.push({ x, y, born, curve, speedNorm });
  if (trail.length > 260) trail.shift();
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
    samplePoint(x, y, now, 0.3);
    return;
  }

  const dx = x - pointer.lastX;
  const dy = y - pointer.lastY;
  const dist = Math.hypot(dx, dy);
  const speedNorm = Math.min(1, dist / Math.max(0.008, now - pointer.lastTime) / 1400);

  const steps = Math.max(1, Math.min(26, Math.ceil(dist / STEP_PX)));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const sx = pointer.lastX + dx * t;
    const sy = pointer.lastY + dy * t;
    const sampleTime = pointer.lastTime + (now - pointer.lastTime) * t;
    samplePoint(sx, sy, sampleTime, speedNorm);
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

function drawBand(now, dt) {
  while (trail.length && now - trail[0].born > TRAIL_LIFE) {
    trail.shift();
  }
  const n = trail.length;
  if (n < 2) {
    pointer.fanOpen *= Math.pow(0.05, dt);
    return;
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Smooth angular velocity into a stable fan opening value.
  let peakCurve = 0;
  for (let i = 1; i < n; i++) {
    peakCurve = Math.max(peakCurve, Math.abs(trail[i].curve));
  }
  const target = Math.min(1, (peakCurve / CURVE_GAIN) * 1.1);
  pointer.fanOpen += (target - pointer.fanOpen) * (1 - Math.pow(1 - SMOOTHING, dt * 60));
  pointer.fanOpen *= Math.pow(0.25, dt); // relax closed when the path straightens

  for (let i = 1; i < n; i++) {
    const a = trail[i - 1];
    const b = trail[i];
    const age = Math.min(1, (now - b.born) / TRAIL_LIFE);
    const fade = Math.pow(1 - age, 1.4);
    if (fade <= 0.02) continue;

    const segDx = b.x - a.x;
    const segDy = b.y - a.y;
    const segLen = Math.hypot(segDx, segDy) || 1;
    const nx = -segDy / segLen;
    const ny = segDx / segLen;

    // Local fan grows along the whole afterglow; newest segment leads widest.
    const localFan = pointer.fanOpen * MAX_FAN * (0.5 + 0.5 * (i / n));
    const headTaper = Math.pow(i / n, 0.6);

    for (let layer = 0; layer < LAYER_COUNT; layer++) {
      const offNorm = layer / (LAYER_COUNT - 1) * 2 - 1; // -1 .. 1
      const off = offNorm * localFan;
      const ox = nx * off;
      const oy = ny * off;
      const alpha = fade * (0.58 - Math.abs(offNorm) * 0.16);
      ctx.beginPath();
      ctx.moveTo(a.x + ox, a.y + oy);
      ctx.lineTo(b.x + ox, b.y + oy);
      ctx.strokeStyle = `rgba(${SPECTRUM[layer]}, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 7.5 * headTaper * fade + 1;
      ctx.stroke();
    }

    // Recombined white filament down the centre of the band.
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = `rgba(255, 255, 255, ${(fade * (0.85 - pointer.fanOpen * 0.45)).toFixed(3)})`;
    ctx.lineWidth = Math.max(0.7, CORE_WIDTH * headTaper * fade);
    ctx.stroke();
  }

  // Prism head: a small white core with spectral halo breathing at the pointer tip.
  if (pointer.active) {
    const pulse = 1 + Math.sin(now * 6.5) * 0.12;
    const halo = 26 * pulse * (1 + pointer.fanOpen * 0.6);
    for (let layer = 0; layer < LAYER_COUNT; layer++) {
      const ang = (layer / LAYER_COUNT) * Math.PI * 2 + now * 0.8;
      const hx = pointer.x + Math.cos(ang) * pointer.fanOpen * 16;
      const hy = pointer.y + Math.sin(ang) * pointer.fanOpen * 16;
      ctx.beginPath();
      ctx.arc(hx, hy, halo * 0.24, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${SPECTRUM[layer]}, ${(0.16 + pointer.fanOpen * 0.2).toFixed(3)})`;
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 4.5 * pulse, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.fill();
  }

  ctx.restore();
  fanEl.textContent = `${pointer.fanOpen.toFixed(2)} fan`;
}

function render(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.1, Math.max(0.001, now - prevTime));
  prevTime = now;

  ctx.clearRect(0, 0, viewW, viewH);
  if (pointer.active) drawBand(now, dt);

  requestAnimationFrame(render);
}

requestAnimationFrame(render);
