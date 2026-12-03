/**
 * Cursor speed gauge.
 *
 * A minimalist circular SVG HUD follows the pointer (keeping the native cursor visible),
 * expanding its progress arc, rotating its directional heading pip, painting a crisp velocity
 * ribbon trail and ticking live px/s velocity and peak-hold readouts.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW_SPEED = 14; // exponential tracking speed of the HUD ring around the pointer
const MAX_SPEED = 2400; // velocity (px/s) corresponding to a 100% full HUD arc
const SPEED_DECAY = 1.15; // smooth exponential velocity decay rate (s^-1) after movement stops
const PEAK_DECAY = 0.42; // slower decay rate (s^-1) for the translucent peak-hold ghost arc
const REST_POS = [0.74, 0.36]; // resting stage position before first pointer entry
const TRAIL_MAX = 26; // number of points retained in the fading velocity ribbon trail
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const hud = document.querySelector('[data-hud]');
const ticksGroup = document.querySelector('[data-ticks]');
const speedArc = document.querySelector('[data-speed-arc]');
const peakArc = document.querySelector('[data-peak-arc]');
const headingGroup = document.querySelector('[data-heading]');
const hudSpeedEl = document.querySelector('[data-hud-speed]');
const liveEl = document.querySelector('[data-live]');
const peakEl = document.querySelector('[data-peak]');
const dirEl = document.querySelector('[data-dir]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const SVG_NS = 'http://www.w3.org/2000/svg';
const ARC_RADIUS = 56;
const CIRCUMFERENCE = 2 * Math.PI * ARC_RADIUS;

// Populate 36 radial telemetry ticks around the HUD ring.
for (let i = 0; i < 36; i++) {
  const rad = ((i * 10 - 90) * Math.PI) / 180;
  const major = i % 3 === 0;
  const rIn = major ? 61 : 64;
  const rOut = 68;
  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('x1', (Math.cos(rad) * rIn).toFixed(2));
  line.setAttribute('y1', (Math.sin(rad) * rIn).toFixed(2));
  line.setAttribute('x2', (Math.cos(rad) * rOut).toFixed(2));
  line.setAttribute('y2', (Math.sin(rad) * rOut).toFixed(2));
  line.setAttribute('stroke', major ? 'rgba(241, 244, 248, 0.46)' : 'rgba(241, 244, 248, 0.16)');
  line.setAttribute('stroke-width', major ? '1.3' : '0.9');
  ticksGroup.appendChild(line);
}

speedArc.setAttribute('stroke-dasharray', CIRCUMFERENCE.toFixed(2));
peakArc.setAttribute('stroke-dasharray', CIRCUMFERENCE.toFixed(2));

let width = 1280;
let height = 720;
const state = {
  x: 0,
  y: 0,
  tx: 0,
  ty: 0,
  speed: 0,
  peak: 0,
  targetSpeed: 0,
  heading: 0,
  moved: false,
};

let prevX = null;
let prevY = null;
let prevTime = performance.now();
const trail = [];

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!state.moved) {
    state.x = state.tx = width * REST_POS[0];
    state.y = state.ty = height * REST_POS[1];
  }
  renderHud();
}

function renderHud() {
  const ratio = Math.min(1, state.speed / MAX_SPEED);
  const peakRatio = Math.min(1, state.peak / MAX_SPEED);
  // Keep a crisp 4% resting notch so the active arc is always immediately legible.
  const drawRatio = Math.max(0.04, ratio);
  const scale = 1 + ratio * 0.14;

  gsap.set(hud, { x: state.x, y: state.y, scale });
  speedArc.setAttribute('stroke-dashoffset', (CIRCUMFERENCE * (1 - drawRatio)).toFixed(2));
  peakArc.setAttribute('stroke-dashoffset', (CIRCUMFERENCE * (1 - Math.max(drawRatio, peakRatio))).toFixed(2));
  headingGroup.setAttribute('transform', `rotate(${state.heading.toFixed(1)})`);

  const rounded = Math.round(state.speed);
  const roundedPeak = Math.round(state.peak);
  const degNorm = ((Math.round(state.heading) % 360) + 360) % 360;

  hudSpeedEl.textContent = String(rounded).padStart(4, '0');
  liveEl.textContent = `${String(rounded).padStart(4, '0')} PX/S`;
  peakEl.textContent = `${String(roundedPeak).padStart(4, '0')} PX/S`;
  dirEl.textContent = `${String(degNorm).padStart(3, '0')}°`;
}

function drawTrail(now) {
  ctx.clearRect(0, 0, width, height);
  if (trail.length < 2) return;

  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1];
    const b = trail[i];
    const age = (now - b.t) / 1000;
    const life = Math.max(0, 1 - age / 1.4);
    if (life <= 0) continue;
    const frac = i / trail.length;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = `rgba(196, 255, 77, ${(life * frac * 0.55).toFixed(3)})`;
    ctx.lineWidth = 1.2 + frac * 2.4;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

stage.addEventListener('pointermove', (e) => {
  const now = performance.now();
  const rect = stage.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;

  if (!state.moved) {
    state.moved = true;
    state.x = px;
    state.y = py;
  }

  state.tx = px;
  state.ty = py;

  if (prevX !== null) {
    const dt = Math.max(0.008, (now - prevTime) / 1000);
    const dx = px - prevX;
    const dy = py - prevY;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.5) {
      const instSpeed = Math.min(MAX_SPEED * 1.15, dist / dt);
      state.targetSpeed = Math.max(state.targetSpeed * 0.65, instSpeed);
      state.heading = ((Math.atan2(dy, dx) * 180) / Math.PI + 90 + 360) % 360;
    }
  }

  trail.push({ x: px, y: py, t: now });
  if (trail.length > TRAIL_MAX) trail.shift();

  prevX = px;
  prevY = py;
  prevTime = now;
});

stage.addEventListener('pointerleave', () => {
  prevX = null;
  prevY = null;
});

new ResizeObserver(resize).observe(stage);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.2, (now - last) / 1000);
  last = now;

  const fk = 1 - Math.exp(-FOLLOW_SPEED * dt);
  state.x += (state.tx - state.x) * fk;
  state.y += (state.ty - state.y) * fk;

  // Responsive rise toward fresh pointer impulses, gentle readable telemetry decay at rest.
  state.targetSpeed *= Math.exp(-SPEED_DECAY * dt);
  const riseRate = state.targetSpeed > state.speed ? 18 : 3.2;
  state.speed += (state.targetSpeed - state.speed) * (1 - Math.exp(-riseRate * dt));
  if (state.speed < 2) state.speed = 0;

  if (state.speed > state.peak) {
    state.peak = state.speed;
  } else {
    state.peak *= Math.exp(-PEAK_DECAY * dt);
    if (state.peak < 2) state.peak = 0;
  }

  drawTrail(now);
  renderHud();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
