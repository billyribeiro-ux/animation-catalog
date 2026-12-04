/**
 * Soap-bubble trail: iridescent bubbles pinch off from the pointer every time it has moved
 * a set distance, then detach and drift upward on buoyancy with a sideways wobble, swelling
 * slightly until they pop. A bubble also rises from the bottom edge on its own now and then,
 * so the scene breathes even before the pointer moves.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPAWN_DISTANCE = 95; // px of pointer travel between bubbles
const SIZE_RANGE = [22, 60]; // px, diameter a bubble pinches off at
const BUOYANCY = 30; // px/s² of upward acceleration
const MAX_RISE = 85; // px/s terminal rise speed
const WOBBLE = 30; // px/s sideways sway amplitude
const WOBBLE_FREQ = 2.2; // rad/s of the sway
const SWELL = 0.1; // how fast a bubble grows, per second, up to 40%
const POP_TIME = [2.6, 4.4]; // s, lifetime range before a bubble pops
const AMBIENT_EVERY = 1.7; // seconds between bottom-edge bubbles
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const layer = document.querySelector('[data-bubbles]');

const rand = (min, max) => min + Math.random() * (max - min);

const bubbles = [];
let last = null;
let travelled = 0;
let clock = 0;
let ambientAt = 1.1;
let lastFrameMs = performance.now();

function makeBubble(x, y) {
  const size = rand(SIZE_RANGE[0], SIZE_RANGE[1]);
  const el = document.createElement('div');
  el.className = 'bubble';
  el.style.width = el.style.height = `${Math.round(size)}px`;
  const hueA = Math.round(rand(160, 300));
  const hueB = Math.round(hueA + rand(40, 90)) % 360;
  el.style.background = [
    'radial-gradient(circle at 31% 27%, rgba(255, 255, 255, 0.95) 0%, rgba(255, 255, 255, 0) 16%)',
    'radial-gradient(circle at 72% 76%, rgba(255, 255, 255, 0.4) 0%, rgba(255, 255, 255, 0) 12%)',
    `radial-gradient(circle at 50% 50%, hsla(${hueA}, 75%, 72%, 0.08) 0%, hsla(${hueA}, 80%, 68%, 0.24) 55%, hsla(${hueB}, 85%, 74%, 0.6) 80%, hsla(${hueA}, 60%, 90%, 0.68) 93%, rgba(255, 255, 255, 0.22) 100%)`,
  ].join(', ');
  el.style.boxShadow = `inset 0 0 ${Math.round(size * 0.26)}px hsla(${hueB}, 80%, 82%, 0.45)`;
  layer.appendChild(el);
  bubbles.push({
    el,
    size,
    x,
    y,
    vx: rand(-12, 12),
    vy: rand(-6, 6),
    phase: rand(0, Math.PI * 2),
    age: 0,
    pop: rand(POP_TIME[0], POP_TIME[1]),
    popping: -1,
  });
}

function frame(nowMs) {
  const dt = Math.min(0.09, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
  lastFrameMs = nowMs;
  clock += dt;

  if (clock >= ambientAt) {
    ambientAt = clock + AMBIENT_EVERY;
    makeBubble(rand(0.08, 0.92) * stage.clientWidth, stage.clientHeight + 26);
  }

  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i];
    b.age += dt;
    let scale = 1 + Math.min(0.4, b.age * SWELL);
    let alpha = Math.min(1, b.age / 0.22);
    if (b.popping >= 0) {
      b.popping += dt / 0.16;
      if (b.popping >= 1) {
        b.el.remove();
        bubbles.splice(i, 1);
        continue;
      }
      scale += b.popping * 0.4;
      alpha *= 1 - b.popping;
    } else {
      b.vy -= BUOYANCY * dt;
      if (b.vy < -MAX_RISE) b.vy = -MAX_RISE;
      b.x += (b.vx + Math.sin(b.age * WOBBLE_FREQ + b.phase) * WOBBLE) * dt;
      b.y += b.vy * dt;
      if (b.age >= b.pop) b.popping = 0;
      if (b.y < -b.size * 2) {
        b.el.remove();
        bubbles.splice(i, 1);
        continue;
      }
    }
    b.el.style.opacity = alpha.toFixed(3);
    b.el.style.transform = `translate3d(${(b.x - b.size / 2).toFixed(1)}px, ${(b.y - b.size / 2).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  if (last) travelled += Math.hypot(x - last.x, y - last.y);
  last = { x, y };
  if (travelled >= SPAWN_DISTANCE) {
    travelled = 0;
    makeBubble(x, y);
  }
});
