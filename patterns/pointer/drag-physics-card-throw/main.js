/**
 * Physics card throw. While the card is held it follows the pointer and keeps an
 * exponentially smoothed velocity estimate, tilting with horizontal speed. On
 * release it keeps that velocity, coasts under light gravity and air drag, and
 * reflects off the viewport walls with restitution — each hit flashing its wall
 * and squashing the card — until friction settles it.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FRICTION = 1.4;          // exponential air drag per second while coasting
const GRAVITY = 260;           // px/s² downward while coasting
const WALL_RESTITUTION = 0.72; // share of speed a wall returns — the bounce
const THROW_GAIN = 1.06;       // multiplier applied to the release velocity
const TILT_PER_SPEED = 0.03;   // degrees of tilt per px/s of horizontal speed
const MAX_TILT = 10;           // tilt clamp, degrees
const HELD_SCALE = 1.05;       // lift scale while held
const GRIP_DECAY = 14;         // how fast a still hand bleeds velocity off
const MARGIN = 10;             // wall inset in px
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-card]');
const speedOut = document.querySelector('[data-speed]');
const hitsOut = document.querySelector('[data-hits]');
const stateOut = document.querySelector('[data-state]');
const flashes = new Map(
  [...document.querySelectorAll('[data-flash]')].map((el) => [el.dataset.flash, el])
);

let x = 0;
let y = 0;
let vx = 0;
let vy = 0;
let tilt = 0;
let squash = 0;
let hits = 0;
let held = false;
let offX = 0;
let offY = 0;
let lastPX = 0;
let lastPY = 0;
let lastMoveAt = 0;

function park() {
  x = (window.innerWidth - card.offsetWidth) / 2;
  y = (window.innerHeight - card.offsetHeight) / 2 - 20;
}
park();

card.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  held = true;
  vx = 0;
  vy = 0;
  offX = event.clientX - x;
  offY = event.clientY - y;
  lastPX = event.clientX;
  lastPY = event.clientY;
  lastMoveAt = event.timeStamp;
  card.classList.add('is-held');
  stateOut.textContent = 'held';
});

window.addEventListener('pointermove', (event) => {
  if (!held) return;
  const dt = Math.max(0.004, (event.timeStamp - lastMoveAt) / 1000);
  lastMoveAt = event.timeStamp;
  x = event.clientX - offX;
  y = event.clientY - offY;
  const ivx = (event.clientX - lastPX) / dt;
  const ivy = (event.clientY - lastPY) / dt;
  vx += (ivx - vx) * 0.5;
  vy += (ivy - vy) * 0.5;
  lastPX = event.clientX;
  lastPY = event.clientY;
  // Keep enough of the card on screen that it can always be grabbed again.
  x = Math.max(-card.offsetWidth * 0.45, Math.min(window.innerWidth - card.offsetWidth * 0.55, x));
  y = Math.max(-card.offsetHeight * 0.35, Math.min(window.innerHeight - card.offsetHeight * 0.6, y));
});

function endDrag() {
  if (!held) return;
  held = false;
  card.classList.remove('is-held');
  vx *= THROW_GAIN;
  vy *= THROW_GAIN;
  stateOut.textContent = Math.hypot(vx, vy) > 160 ? 'thrown' : 'resting';
}
window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);

function bounce(side, speed) {
  hits += 1;
  hitsOut.textContent = String(hits);
  squash = Math.min(0.4, speed / 2600);
  const strip = flashes.get(side);
  if (strip) {
    strip.style.transition = 'none';
    strip.style.opacity = '0.95';
    requestAnimationFrame(() => {
      strip.style.transition = 'opacity 0.55s ease';
      strip.style.opacity = '0';
    });
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (held) {
    // A hand that has stopped moving is not throwing: bleed the estimate off.
    if (now - lastMoveAt > 110) {
      const k = Math.exp(-GRIP_DECAY * dt);
      vx *= k;
      vy *= k;
    }
  } else {
    const k = Math.exp(-FRICTION * dt);
    vx *= k;
    vy = vy * k + GRAVITY * dt;
    x += vx * dt;
    y += vy * dt;
    const right = window.innerWidth - card.offsetWidth - MARGIN;
    const bottom = window.innerHeight - card.offsetHeight - MARGIN;
    if (x < MARGIN && vx < 0) {
      x = MARGIN;
      bounce('left', -vx);
      vx = -vx * WALL_RESTITUTION;
      vy *= 0.9;
    } else if (x > right && vx > 0) {
      x = right;
      bounce('right', vx);
      vx = -vx * WALL_RESTITUTION;
      vy *= 0.9;
    }
    if (y < MARGIN && vy < 0) {
      y = MARGIN;
      bounce('top', -vy);
      vy = -vy * WALL_RESTITUTION;
    } else if (y > bottom && vy > 0) {
      y = bottom;
      bounce('bottom', vy);
      vy = -vy * WALL_RESTITUTION;
      vx *= 0.94;
    }
    if (Math.hypot(vx, vy) < 45 && y >= bottom - 1) {
      vx = 0;
      vy = 0;
      stateOut.textContent = 'resting';
    }
  }
  const targetTilt = Math.max(-MAX_TILT, Math.min(MAX_TILT, vx * TILT_PER_SPEED));
  tilt += (targetTilt - tilt) * Math.min(1, dt * 14);
  squash *= Math.exp(-dt * 10);
  const scale = (held ? HELD_SCALE : 1) * (1 - squash * 0.25);
  card.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${tilt.toFixed(3)}deg) scale(${scale.toFixed(4)})`;
  speedOut.textContent = String(Math.round(Math.hypot(vx, vy))).padStart(4, '0');
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
