/**
 * Press-ring shrink cursor.
 *
 * An open hollow ring tracks the pointer smoothly. On pointerdown it shrinks tightly and
 * fills solid with accent color, emitting pressure wakes while held; on pointerup it
 * springs back to its full hollow diameter with an elastic rebound.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OPEN_SIZE = 84; // diameter of the resting hollow ring, px
const PRESSED_SCALE = 0.42; // scale ratio while pressed down
const PRESS_DURATION = 0.16; // seconds to shrink and fill on pointerdown
const RELEASE_DURATION = 0.68; // seconds for the elastic spring-back on release
const RELEASE_EASE = 'elastic.out(1, 0.36)';
const FOLLOW = 18; // cursor tracking smoothness; higher is tighter
const WAKE_SPACING = 34; // minimum px travel between pressure-wake rings while held
// ---------------------------------------------------------------------------------------------

const ring = document.querySelector('[data-ring]');
const dot = document.querySelector('[data-dot]');
const layer = document.querySelector('[data-layer]');
const statePill = document.querySelector('[data-state]');
const coordsEl = document.querySelector('[data-coords]');
const radiusEl = document.querySelector('[data-radius]');
const gaugeEl = document.querySelector('[data-gauge]');
const pads = [...document.querySelectorAll('[data-pad]')];

let px = window.innerWidth / 2;
let py = window.innerHeight / 2;
let rx = px;
let ry = py;
let down = false;
let lastWakeX = px;
let lastWakeY = py;
const press = { scale: 1, fill: 0 };

gsap.set(ring, { width: OPEN_SIZE, height: OPEN_SIZE, xPercent: -50, yPercent: -50, x: rx, y: ry });
gsap.set(dot, { xPercent: -50, yPercent: -50, x: px, y: py });

function spawnWake(x, y, burst = false) {
  const el = document.createElement('div');
  el.className = 'wake';
  layer.appendChild(el);
  gsap.set(el, { x, y, xPercent: -50, yPercent: -50, scale: burst ? 0.6 : 0.85, opacity: burst ? 0.85 : 0.55 });
  gsap.to(el, {
    scale: burst ? 3.2 : 2.1,
    opacity: 0,
    duration: burst ? 0.72 : 0.85,
    ease: 'power2.out',
    onComplete: () => el.remove(),
  });
}

function highlightPad(clientX, clientY) {
  pads.forEach((pad) => {
    const r = pad.getBoundingClientRect();
    const hit = down && clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom;
    pad.classList.toggle('is-active', hit);
  });
}

function applyPressVisuals() {
  const size = Math.round(OPEN_SIZE * press.scale);
  const pct = Math.round(press.fill * 100);
  ring.style.backgroundColor = `rgba(217, 72, 30, ${press.fill.toFixed(3)})`;
  ring.style.borderColor = press.fill > 0.35 ? '#d9481e' : '#161513';
  dot.style.backgroundColor = press.fill > 0.45 ? '#faf7f0' : '#161513';
  radiusEl.textContent = `Ring ${size}px · Fill ${pct}%`;
  gsap.set(gaugeEl, { scaleX: press.fill });
}

function setPressed(isDown, clientX, clientY) {
  down = isDown;
  statePill.classList.toggle('is-down', down);
  statePill.textContent = down ? 'Pressed · Filled' : 'Open · Hollow';
  highlightPad(clientX, clientY);
  gsap.killTweensOf(press);

  if (down) {
    lastWakeX = clientX;
    lastWakeY = clientY;
    spawnWake(clientX, clientY, true);
    gsap.to(press, {
      scale: PRESSED_SCALE,
      fill: 1,
      duration: PRESS_DURATION,
      ease: 'power3.out',
      onUpdate: applyPressVisuals,
    });
  } else {
    gsap.to(press, {
      scale: 1,
      fill: 0,
      duration: RELEASE_DURATION,
      ease: RELEASE_EASE,
      onUpdate: applyPressVisuals,
    });
  }
}

window.addEventListener('pointermove', (event) => {
  px = event.clientX;
  py = event.clientY;
  coordsEl.textContent = `${Math.round(px)} × ${Math.round(py)}`;
  highlightPad(px, py);
  if (down && Math.hypot(px - lastWakeX, py - lastWakeY) >= WAKE_SPACING) {
    lastWakeX = px;
    lastWakeY = py;
    spawnWake(px, py, false);
  }
});

window.addEventListener('pointerdown', (event) => {
  px = event.clientX;
  py = event.clientY;
  rx = px;
  ry = py;
  coordsEl.textContent = `${Math.round(px)} × ${Math.round(py)}`;
  setPressed(true, px, py);
});

window.addEventListener('pointerup', (event) => setPressed(false, event.clientX, event.clientY));
window.addEventListener('pointercancel', (event) => setPressed(false, event.clientX, event.clientY));

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const k = 1 - Math.exp(-FOLLOW * dt);
  rx += (px - rx) * k;
  ry += (py - ry) * k;

  gsap.set(ring, { x: rx, y: ry, scale: press.scale });
  gsap.set(dot, { x: px, y: py, scale: down ? 1.25 : 1 });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
