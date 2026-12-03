/**
 * Draggable throw-inertia card with center spring-back zone.
 *
 * Grabbing lifts the card and tracks pointer velocity. Releasing launches the card with
 * velocity under exponential friction and soft viewport-edge bounces. Whenever the card
 * settles or is released inside RETURN_RADIUS of the desk center, a damped harmonic spring
 * pulls it smoothly home.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RETURN_RADIUS = 150; // px distance from center inside which the card springs home
const FRICTION = 0.92; // per-60Hz-step velocity multiplier while sliding
const WALL_BOUNCE = 0.58; // velocity retention when bouncing off viewport edges
const SPRING_STIFFNESS = 170; // spring stiffness pulling the card back to center
const SPRING_DAMPING = 17; // spring damping to settle cleanly with subtle overshoot
const TILT_FACTOR = 0.032; // rotation degrees per px of horizontal offset/velocity
const MAX_TILT = 13; // maximum card rotation angle in degrees
// ---------------------------------------------------------------------------------------------

const desk = document.querySelector('[data-desk]');
const card = document.querySelector('[data-card]');
const ring = document.querySelector('[data-ring]');
const tether = document.querySelector('[data-tether]');
const originDot = document.querySelector('[data-origin]');
const badge = document.querySelector('[data-zone-badge]');
const offsetEl = document.querySelector('[data-offset]');
const speedEl = document.querySelector('[data-speed]');
const modeEl = document.querySelector('[data-mode]');
const resetBtn = document.querySelector('[data-reset]');

let x = 0;
let y = 0;
let vx = 0;
let vy = 0;
let rot = 0;
let scale = 1;
let dragging = false;
let springHome = false;
let grabX = 0;
let grabY = 0;
let startX = 0;
let startY = 0;
let samples = [];

function updateOrigin() {
  const cx = desk.clientWidth / 2;
  const cy = desk.clientHeight / 2;
  originDot.setAttribute('cx', `${cx}`);
  originDot.setAttribute('cy', `${cy}`);
}
updateOrigin();
window.addEventListener('resize', updateOrigin);

resetBtn.addEventListener('click', () => {
  dragging = false;
  springHome = true;
});

card.addEventListener('pointerdown', (event) => {
  if (event.button > 0) return;
  dragging = true;
  springHome = false;
  card.classList.add('is-dragging');
  grabX = event.clientX;
  grabY = event.clientY;
  startX = x;
  startY = y;
  vx = 0;
  vy = 0;
  samples = [{ x: event.clientX, y: event.clientY, t: performance.now() }];
  card.setPointerCapture(event.pointerId);
});

card.addEventListener('pointermove', (event) => {
  if (!dragging) return;
  const now = performance.now();
  x = startX + (event.clientX - grabX);
  y = startY + (event.clientY - grabY);

  samples.push({ x: event.clientX, y: event.clientY, t: now });
  while (samples.length > 2 && now - samples[0].t > 100) samples.shift();
  const span = Math.max(16, now - samples[0].t) / 1000;
  vx = (event.clientX - samples[0].x) / span;
  vy = (event.clientY - samples[0].y) / span;
});

function release() {
  if (!dragging) return;
  dragging = false;
  card.classList.remove('is-dragging');
  const dist = Math.hypot(x, y);
  const speed = Math.hypot(vx, vy);
  if (dist <= RETURN_RADIUS && speed < 420) {
    springHome = true;
  }
}

card.addEventListener('pointerup', release);
card.addEventListener('pointercancel', release);

let last = performance.now();
function frame(now) {
  const rawDt = Math.min(0.08, (now - last) / 1000);
  last = now;

  // Sub-step physics so friction and spring behavior remain consistent at low frame rates.
  const steps = Math.max(1, Math.ceil(rawDt / 0.016));
  const dt = rawDt / steps;

  const maxX = Math.max(80, desk.clientWidth / 2 - card.offsetWidth / 2 - 20);
  const maxY = Math.max(60, desk.clientHeight / 2 - card.offsetHeight / 2 - 20);

  for (let i = 0; i < steps; i++) {
    if (dragging) {
      scale += (1.035 - scale) * Math.min(1, dt * 16);
      const targetRot = Math.max(-MAX_TILT, Math.min(MAX_TILT, x * TILT_FACTOR + vx * 0.004));
      rot += (targetRot - rot) * Math.min(1, dt * 14);
    } else if (springHome) {
      scale += (1 - scale) * Math.min(1, dt * 14);
      const ax = -SPRING_STIFFNESS * x - SPRING_DAMPING * vx;
      const ay = -SPRING_STIFFNESS * y - SPRING_DAMPING * vy;
      vx += ax * dt;
      vy += ay * dt;
      x += vx * dt;
      y += vy * dt;
      rot += (0 - rot) * Math.min(1, dt * 10);
      if (Math.hypot(x, y) < 0.4 && Math.hypot(vx, vy) < 2) {
        x = 0;
        y = 0;
        vx = 0;
        vy = 0;
        rot = 0;
        springHome = false;
      }
    } else {
      scale += (1 - scale) * Math.min(1, dt * 14);
      x += vx * dt;
      y += vy * dt;
      const decay = Math.pow(FRICTION, dt * 60);
      vx *= decay;
      vy *= decay;

      if (x > maxX) {
        x = maxX;
        vx = -Math.abs(vx) * WALL_BOUNCE;
      } else if (x < -maxX) {
        x = -maxX;
        vx = Math.abs(vx) * WALL_BOUNCE;
      }
      if (y > maxY) {
        y = maxY;
        vy = -Math.abs(vy) * WALL_BOUNCE;
      } else if (y < -maxY) {
        y = -maxY;
        vy = Math.abs(vy) * WALL_BOUNCE;
      }

      const targetRot = Math.max(-MAX_TILT, Math.min(MAX_TILT, vx * 0.008));
      rot += (targetRot - rot) * Math.min(1, dt * 10);

      const speed = Math.hypot(vx, vy);
      if (speed < 28) {
        vx = 0;
        vy = 0;
        if (Math.hypot(x, y) <= RETURN_RADIUS && Math.hypot(x, y) > 0.5) {
          springHome = true;
        }
      }
    }
  }

  const dist = Math.hypot(x, y);
  const speed = Math.hypot(vx, vy);
  const inZone = dist <= RETURN_RADIUS;
  const cx = desk.clientWidth / 2;
  const cy = desk.clientHeight / 2;

  card.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(3)})`;

  tether.setAttribute('x1', `${cx}`);
  tether.setAttribute('y1', `${cy}`);
  tether.setAttribute('x2', `${(cx + x).toFixed(1)}`);
  tether.setAttribute('y2', `${(cy + y).toFixed(1)}`);
  tether.setAttribute('stroke', inZone ? '#d9481e' : '#1a6349');
  tether.setAttribute('opacity', dist > 6 ? (inZone ? '0.82' : '0.32') : '0');

  ring.classList.toggle('is-return', dist > 6 && inZone);
  ring.classList.toggle('is-throw', dist > RETURN_RADIUS);
  badge.classList.toggle('is-return', dist > 6 && inZone);
  badge.classList.toggle('is-throw', dist > RETURN_RADIUS);

  if (dist <= 6 && !dragging) {
    badge.textContent = 'Centered · 0px';
    modeEl.textContent = 'Resting at origin';
  } else if (inZone) {
    badge.textContent = `Return Zone · ${Math.round(dist)}px`;
    modeEl.textContent = springHome ? 'Springing back to center' : 'Release to spring home';
  } else {
    badge.textContent = `Free Throw · ${Math.round(dist)}px`;
    modeEl.textContent = dragging ? 'Outside radius · friction glide on release' : 'Gliding with friction';
  }

  offsetEl.textContent = `Offset ${Math.round(dist)}px`;
  speedEl.textContent = `${Math.round(speed)} px/s`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
