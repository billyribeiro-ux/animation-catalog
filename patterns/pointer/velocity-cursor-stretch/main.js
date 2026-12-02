/**
 * Velocity cursor stretch.
 *
 * Tracks the pointer with framerate-independent exponential smoothing, computes the velocity
 * vector and heading angle, and applies an area-preserving squash-and-stretch scale along the
 * motion axis (scaleX = 1 + stretch, scaleY = 1 / sqrt(scaleX)). A trailing stack of ghost
 * rings echoes the recent trajectory while keeping the native system cursor visible.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW_RATE = 6.2; // exponential chase rate for the main cursor follower
const MAX_STRETCH = 2.0; // maximum additional elongation (total scaleX = 1 + MAX_STRETCH)
const VELOCITY_GAIN = 0.0022; // converts px/s speed into stretch amount
const STRETCH_ATTACK = 18; // how quickly stretch ramps up on acceleration
const STRETCH_DECAY = 1.6; // how smoothly stretch relaxes back to a circle after stopping
const GHOST_LAG = 0.42; // per-ghost trail follow factor
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const cursorEl = document.querySelector('[data-cursor]');
const ghostEls = [...document.querySelectorAll('[data-ghost]')];
const speedEl = document.querySelector('[data-speed]');
const stretchEl = document.querySelector('[data-stretch]');
const angleEl = document.querySelector('[data-angle]');
const loadEl = document.querySelector('[data-load]');
const fillEl = document.querySelector('[data-fill]');

const restX = window.innerWidth * 0.72;
const restY = window.innerHeight * 0.28;

const target = { x: restX, y: restY };
const pos = { x: restX, y: restY };
const ghosts = ghostEls.map(() => ({ x: restX, y: restY, angle: 0, sx: 1, sy: 1 }));

let heading = 0;
let stretchEnv = 0;
let speedReadout = 0;
let lastPointer = { x: restX, y: restY, time: performance.now() / 1000 };
let hasMoved = false;

function handleMove(clientX, clientY) {
  const now = performance.now() / 1000;
  const dx = clientX - lastPointer.x;
  const dy = clientY - lastPointer.y;
  const dist = Math.hypot(dx, dy);

  if (hasMoved && dist > 1) {
    const dt = Math.max(0.008, now - lastPointer.time);
    const instantSpeed = dist / dt;
    const desired = Math.min(MAX_STRETCH, instantSpeed * VELOCITY_GAIN);
    if (desired > stretchEnv) stretchEnv = Math.min(MAX_STRETCH, stretchEnv + (desired - stretchEnv) * 0.75);
    heading = Math.atan2(dy, dx);
    speedReadout = Math.max(speedReadout, instantSpeed);
  } else if (!hasMoved) {
    const entryDx = clientX - pos.x;
    const entryDy = clientY - pos.y;
    if (Math.hypot(entryDx, entryDy) > 4) {
      heading = Math.atan2(entryDy, entryDx);
      stretchEnv = Math.min(MAX_STRETCH, Math.hypot(entryDx, entryDy) * 0.0045);
      speedReadout = Math.hypot(entryDx, entryDy) * 2.2;
    }
  }

  hasMoved = true;
  target.x = clientX;
  target.y = clientY;
  lastPointer = { x: clientX, y: clientY, time: now };
}

stage.addEventListener('pointermove', (event) => handleMove(event.clientX, event.clientY));
stage.addEventListener('pointerenter', (event) => handleMove(event.clientX, event.clientY));

function applyTransforms(sx, sy) {
  const deg = (heading * 180) / Math.PI;
  cursorEl.style.transform = `translate3d(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px, 0) rotate(${deg.toFixed(1)}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;

  ghosts.forEach((g, index) => {
    const opacity = Math.max(0, (1 - (index + 1) / (ghosts.length + 1)) * 0.65 * Math.min(1, stretchEnv * 0.9 + 0.18));
    ghostEls[index].style.opacity = opacity.toFixed(3);
    ghostEls[index].style.transform = `translate3d(${g.x.toFixed(1)}px, ${g.y.toFixed(1)}px, 0) rotate(${((g.angle * 180) / Math.PI).toFixed(1)}deg) scale(${g.sx.toFixed(3)}, ${g.sy.toFixed(3)})`;
  });
}

// Render clean resting state immediately for the initial frame.
applyTransforms(1, 1);

let lastFrame = performance.now() / 1000;

function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.1, Math.max(0.001, now - lastFrame));
  lastFrame = now;

  const followAlpha = 1 - Math.exp(-FOLLOW_RATE * dt);
  const prevX = pos.x;
  const prevY = pos.y;
  pos.x += (target.x - pos.x) * followAlpha;
  pos.y += (target.y - pos.y) * followAlpha;

  const stepDx = pos.x - prevX;
  const stepDy = pos.y - prevY;
  const followerSpeed = Math.hypot(stepDx, stepDy) / dt;

  if (followerSpeed > 25) {
    heading = Math.atan2(stepDy, stepDx);
  }

  const targetStretch = Math.min(MAX_STRETCH, followerSpeed * VELOCITY_GAIN);
  const envRate = targetStretch > stretchEnv ? STRETCH_ATTACK : STRETCH_DECAY;
  stretchEnv += (targetStretch - stretchEnv) * (1 - Math.exp(-envRate * dt));
  speedReadout += (followerSpeed - speedReadout) * (1 - Math.exp(-3.5 * dt));

  const sx = 1 + stretchEnv;
  const sy = 1 / Math.sqrt(sx);

  // Chain ghost rings along the path behind the main follower.
  const ghostAlpha = 1 - Math.exp(-(FOLLOW_RATE * (1 + GHOST_LAG * 2)) * dt);
  let leadX = pos.x;
  let leadY = pos.y;
  let leadAngle = heading;
  let leadSx = sx;
  let leadSy = sy;
  for (const g of ghosts) {
    g.x += (leadX - g.x) * ghostAlpha;
    g.y += (leadY - g.y) * ghostAlpha;
    g.angle = leadAngle;
    g.sx += (leadSx - g.sx) * ghostAlpha;
    g.sy += (leadSy - g.sy) * ghostAlpha;
    leadX = g.x;
    leadY = g.y;
    leadAngle = g.angle;
    leadSx = g.sx;
    leadSy = g.sy;
  }

  applyTransforms(sx, sy);

  const displaySpeed = Math.round(speedReadout);
  const loadPct = Math.min(100, Math.round((stretchEnv / MAX_STRETCH) * 100));
  const deg = Math.round((heading * 180) / Math.PI);
  speedEl.textContent = `${String(displaySpeed).padStart(4, '0')} px/s`;
  stretchEl.textContent = `${sx.toFixed(2)}×`;
  angleEl.textContent = `${deg >= 0 ? '+' : '-'}${String(Math.abs(deg)).padStart(3, '0')}°`;
  loadEl.textContent = `${String(loadPct).padStart(2, '0')}%`;
  fillEl.style.transform = `scaleX(${Math.max(0.06, loadPct / 100).toFixed(3)})`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
