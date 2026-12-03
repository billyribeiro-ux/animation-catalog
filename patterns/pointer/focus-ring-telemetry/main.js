/**
 * Focus Ring Telemetry: a precision dual-ring optical sight smoothly tracks the pointer,
 * projecting live X/Y edge coordinate ticks, counter-rotating outer and inner degree rings
 * with pointer azimuth angle, and contracting smoothly into a tight lock-on scale.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW_EASE = 0.16; // smoothing factor for reticle position tracking
const IDLE_SCALE = 1.18; // expanded resting scale before pointer lock-on
const LOCK_SCALE = 0.84; // contracted dual-ring scale when locked onto pointer
const RING_SPIN_RATIO = 0.72; // inner counter-rotation multiplier relative to outer ring
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const sightEl = document.querySelector('[data-sight]');
const outerRing = document.querySelector('[data-outer-ring]');
const innerRing = document.querySelector('[data-inner-ring]');
const axisX = document.querySelector('[data-axis-x]');
const axisY = document.querySelector('[data-axis-y]');
const tickX = document.querySelector('[data-tick-x]');
const tickY = document.querySelector('[data-tick-y]');
const tagState = document.querySelector('[data-tag-state]');
const tagAng = document.querySelector('[data-tag-ang]');
const tagXy = document.querySelector('[data-tag-xy]');
const azmEl = document.querySelector('[data-azm]');
const scaleEl = document.querySelector('[data-scale]');
const stateEl = document.querySelector('[data-state]');

// Build outer calibrated azimuth ring (36 degree ticks + 4 caliper arcs)
(function buildOuterRing() {
  const parts = [
    '<circle r="96" fill="none" stroke="rgba(88,232,154,0.28)" stroke-width="1" />',
    '<circle r="84" fill="none" stroke="rgba(88,232,154,0.16)" stroke-width="1" />',
  ];
  for (let deg = 0; deg < 360; deg += 10) {
    const rad = (deg * Math.PI) / 180;
    const major = deg % 90 === 0;
    const mid = deg % 30 === 0;
    const r1 = major ? 76 : mid ? 82 : 88;
    const r2 = 96;
    const x1 = Math.cos(rad) * r1;
    const y1 = Math.sin(rad) * r1;
    const x2 = Math.cos(rad) * r2;
    const y2 = Math.sin(rad) * r2;
    parts.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${major ? '#7bf0b2' : 'rgba(123,240,178,0.5)'}" stroke-width="${major ? 1.8 : 1}" />`);
  }
  // Four corner caliper arcs
  [0, 90, 180, 270].forEach((start) => {
    const a1 = ((start - 14) * Math.PI) / 180;
    const a2 = ((start + 14) * Math.PI) / 180;
    const r = 104;
    parts.push(
      `<path d="M ${(Math.cos(a1) * r).toFixed(1)} ${(Math.sin(a1) * r).toFixed(1)} A ${r} ${r} 0 0 1 ${(Math.cos(a2) * r).toFixed(1)} ${(Math.sin(a2) * r).toFixed(1)}" fill="none" stroke="#58e89a" stroke-width="2" />`
    );
  });
  outerRing.innerHTML = parts.join('');
})();

let width = stage.clientWidth || 1280;
let height = stage.clientHeight || 720;

const state = {
  x: width * 0.74,
  y: height * 0.34,
  tx: width * 0.74,
  ty: height * 0.34,
  scale: IDLE_SCALE,
  targetScale: IDLE_SCALE,
  outerDeg: 0,
  targetOuterDeg: 0,
  innerDeg: 0,
  targetInnerDeg: 0,
  active: false,
};

function updateIdlePosition() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  if (!state.active) {
    state.tx = width * 0.74;
    state.ty = height * 0.34;
  }
}

function onPointer(event) {
  const rect = stage.getBoundingClientRect();
  const px = event.clientX - rect.left;
  const py = event.clientY - rect.top;
  state.tx = px;
  state.ty = py;
  state.active = true;

  // Angle from stage center drives outer & inner counter-rotating calibration rings
  const cx = rect.width * 0.5;
  const cy = rect.height * 0.5;
  const dx = px - cx;
  const dy = py - cy;
  const dist = Math.hypot(dx, dy);
  const angleDeg = dist < 8 ? 45 : ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;

  state.targetOuterDeg = angleDeg;
  state.targetInnerDeg = -angleDeg * RING_SPIN_RATIO - 28;
  state.targetScale = dist < 24 ? LOCK_SCALE : LOCK_SCALE + Math.min(0.14, (dist / rect.width) * 0.22);

  tagState.textContent = 'LOCK';
  stateEl.textContent = 'LOCKED';
}

function onLeave() {
  state.active = false;
  state.tx = width * 0.74;
  state.ty = height * 0.34;
  state.targetScale = IDLE_SCALE;
  state.targetOuterDeg = 0;
  state.targetInnerDeg = 0;
  tagState.textContent = 'STBY';
  stateEl.textContent = 'STANDBY';
}

stage.addEventListener('pointerenter', onPointer);
stage.addEventListener('pointermove', onPointer);
stage.addEventListener('pointerleave', onLeave);
new ResizeObserver(updateIdlePosition).observe(stage);

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.12, Math.max(0.002, (now - lastTime) / 1000));
  lastTime = now;
  const blend = 1 - Math.pow(1 - FOLLOW_EASE, dt * 60);

  state.x += (state.tx - state.x) * blend;
  state.y += (state.ty - state.y) * blend;
  state.scale += (state.targetScale - state.scale) * blend;
  state.outerDeg += (state.targetOuterDeg - state.outerDeg) * blend;
  state.innerDeg += (state.targetInnerDeg - state.innerDeg) * blend;

  sightEl.style.transform = `translate3d(${state.x.toFixed(1)}px, ${state.y.toFixed(1)}px, 0) scale(${state.scale.toFixed(4)})`;
  outerRing.setAttribute('transform', `translate(110 110) rotate(${state.outerDeg.toFixed(2)})`);
  innerRing.setAttribute('transform', `translate(110 110) rotate(${state.innerDeg.toFixed(2)})`);

  axisX.style.transform = `translate3d(${state.x.toFixed(1)}px, 0, 0)`;
  axisY.style.transform = `translate3d(0, ${state.y.toFixed(1)}px, 0)`;

  const clampedTickX = Math.max(70, Math.min(width - 90, state.x));
  const clampedTickY = Math.max(54, Math.min(height - 54, state.y));
  tickX.style.transform = `translate3d(${(clampedTickX - 34).toFixed(1)}px, 0, 0)`;
  tickY.style.transform = `translate3d(0, ${(clampedTickY - 10).toFixed(1)}px, 0)`;

  const rx = String(Math.round(state.x)).padStart(4, '0');
  const ry = String(Math.round(state.y)).padStart(4, '0');
  const normAzm = (((state.outerDeg % 360) + 360) % 360).toFixed(1).padStart(5, '0');

  tickX.textContent = `X ${rx}`;
  tickY.textContent = `Y ${ry}`;
  tagAng.textContent = `${normAzm}°`;
  tagXy.textContent = `X ${rx} · Y ${ry}`;
  azmEl.textContent = `${normAzm}°`;
  scaleEl.textContent = `${state.scale.toFixed(2)}×`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
