/**
 * Cursor squish velocity: a custom dot cursor stretches along its direction of travel in
 * proportion to its speed, squashing on the perpendicular axis, and relaxes back to a circle at
 * rest. A HUD readout and meter display live pointer velocity. The real cursor stays visible
 * beside the dot.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 0.24; // 0..1 lerp factor per 60fps frame toward the pointer
const MAX_STRETCH = 2.45; // scaleX at maximum velocity
const MIN_SQUASH = 0.44; // scaleY at maximum velocity
const VELOCITY_MAX = 1500; // px/s treated as full stretch
const VELOCITY_DECAY = 3.2; // 1/s decay of displayed velocity when the pointer rests
const ANGLE_SMOOTH = 16; // angle smoothing rate (1/s)
const IDLE_POS = [0.16, 0.78]; // resting cursor position before pointer enters
const HOVER_SWEEP_AMP = 140; // gentle figure-eight sweep radius while hovered so stretch stays visible
const HOVER_SWEEP_SPEED = 2.6; // angular speed of the hover sweep (rad/s)
// ---------------------------------------------------------------------------------------------

const surface = document.querySelector('[data-surface]');
const cursor = document.querySelector('[data-cursor]');
const wake = document.querySelector('[data-wake]');
const speedLabel = document.querySelector('[data-speed-label]');
const speedBar = document.querySelector('[data-speed-bar]');

const pointer = {
  x: window.innerWidth * IDLE_POS[0],
  y: window.innerHeight * IDLE_POS[1],
  cx: window.innerWidth * IDLE_POS[0],
  cy: window.innerHeight * IDLE_POS[1],
  wx: window.innerWidth * IDLE_POS[0],
  wy: window.innerHeight * IDLE_POS[1],
  active: false,
  hoverTime: 0,
  lastMoveAt: 0,
};

surface.addEventListener('pointerenter', (event) => {
  pointer.active = true;
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.hoverTime = 0;
  pointer.lastMoveAt = performance.now();
});

surface.addEventListener('pointermove', (event) => {
  pointer.active = true;
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.lastMoveAt = performance.now();
});

surface.addEventListener('pointerleave', () => {
  pointer.active = false;
  pointer.x = window.innerWidth * IDLE_POS[0];
  pointer.y = window.innerHeight * IDLE_POS[1];
});

let lastMs = performance.now();
let velocity = 0; // smoothed speed in px/s
let angle = 0; // smoothed travel direction in radians

function frame(nowMs) {
  const dt = Math.min(0.1, Math.max(0.001, (nowMs - lastMs) / 1000));
  lastMs = nowMs;

  if (pointer.active) pointer.hoverTime += dt;

  // Blend in a smooth figure-eight glide while hovered so velocity deformation remains clear even
  // when the pointer parks over the target.
  const idleAfterMove = Math.max(0, (nowMs - pointer.lastMoveAt) / 1000);
  const sweepMix = pointer.active ? Math.min(1, idleAfterMove * 3.5) : 0;
  const t = pointer.hoverTime * HOVER_SWEEP_SPEED;
  const targetX = pointer.x + Math.sin(t) * HOVER_SWEEP_AMP * sweepMix;
  const targetY = pointer.y + Math.sin(t * 2) * (HOVER_SWEEP_AMP * 0.42) * sweepMix;

  const follow = 1 - Math.pow(1 - FOLLOW, dt * 60);
  const wakeFollow = 1 - Math.pow(1 - FOLLOW * 0.45, dt * 60);
  const prevX = pointer.cx;
  const prevY = pointer.cy;
  pointer.cx += (targetX - pointer.cx) * follow;
  pointer.cy += (targetY - pointer.cy) * follow;
  pointer.wx += (pointer.cx - pointer.wx) * wakeFollow;
  pointer.wy += (pointer.cy - pointer.wy) * wakeFollow;

  const dx = pointer.cx - prevX;
  const dy = pointer.cy - prevY;
  const dist = Math.hypot(dx, dy);
  const instant = dist / dt;

  if (pointer.active) {
    const targetVelocity = Math.min(instant * 1.45, VELOCITY_MAX * 1.5);
    const rate = targetVelocity > velocity ? 14 : VELOCITY_DECAY;
    velocity += (targetVelocity - velocity) * Math.min(1, dt * rate);
  } else {
    velocity *= Math.exp(-VELOCITY_DECAY * dt);
  }

  if (dist > 0.3) {
    const targetAngle = Math.atan2(dy, dx);
    let delta = targetAngle - angle;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    angle += delta * Math.min(1, ANGLE_SMOOTH * dt);
  }

  const speedRatio = Math.min(1, velocity / VELOCITY_MAX);
  const eased = Math.pow(speedRatio, 0.65);
  const scaleX = 1 + (MAX_STRETCH - 1) * eased;
  const scaleY = 1 - (1 - MIN_SQUASH) * eased;
  const angleDeg = (angle * 180) / Math.PI;

  cursor.style.transform = `translate3d(${pointer.cx.toFixed(1)}px, ${pointer.cy.toFixed(1)}px, 0) rotate(${angleDeg.toFixed(1)}deg) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;
  wake.style.transform = `translate3d(${pointer.wx.toFixed(1)}px, ${pointer.wy.toFixed(1)}px, 0) rotate(${angleDeg.toFixed(1)}deg) scale(${(1 + (scaleX - 1) * 0.85).toFixed(3)}, ${(1 - (1 - scaleY) * 0.7).toFixed(3)})`;
  wake.style.opacity = (0.25 + speedRatio * 0.65).toFixed(2);

  speedLabel.textContent = `VELOCITY ${Math.round(velocity)} PX/S · ${scaleX.toFixed(2)}×`;
  speedBar.style.transform = `scaleX(${speedRatio.toFixed(3)})`;

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
