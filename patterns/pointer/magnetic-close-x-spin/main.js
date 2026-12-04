/**
 * Magnetic close button. The dialog's X leans toward the cursor wherever it travels
 * inside the modal — the pull falls off with distance — while its two crossbars
 * counter-rotate up to 90 degrees with the same influence, so the X un-crosses toward a
 * pair of parallel bars as the cursor nears and re-crosses if it passes. Both the pull
 * and the spin ride springs, so the release snaps back with a small overshoot.
 */

// --- Tunables ---------------------------------------------------------------------------------
const REACH = 0.8;     // fraction of the modal diagonal across which the X feels the cursor
const MAX_PULL = 18;   // px the button leans toward the cursor at full influence
const SPIN = 90;       // degrees each crossbar travels at full influence
const STIFFNESS = 170;
const DAMPING = 16;
// ----------------------------------------------------------------------------------------------

const modal = document.querySelector('[data-modal]');
const close = document.querySelector('[data-close]');
const ring = document.querySelector('[data-ring]');
const barA = document.querySelector('[data-bar-a]');
const barB = document.querySelector('[data-bar-b]');

const pull = { x: 0, y: 0, vx: 0, vy: 0 };
const spin = { v: 0, vel: 0 };
let radius = 1;
let home = { x: 0, y: 0 };
let pointer = null;

const clamp01 = (v) => Math.min(1, Math.max(0, v));

function measure() {
  const m = modal.getBoundingClientRect();
  radius = Math.hypot(m.width, m.height) * REACH;
  const c = close.getBoundingClientRect();
  home.x = c.left + c.width / 2;
  home.y = c.top + c.height / 2;
}

window.addEventListener('pointermove', (event) => {
  pointer = { x: event.clientX, y: event.clientY };
});
document.documentElement.addEventListener('pointerleave', () => { pointer = null; });

function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  let influence = 0;
  let dx = 0;
  let dy = 0;
  let d = 0;
  if (pointer) {
    dx = pointer.x - home.x;
    dy = pointer.y - home.y;
    d = Math.max(Math.hypot(dx, dy), 0.001);
    influence = clamp01(1 - d / radius);
    influence = influence * influence * (3 - 2 * influence); // smoothstep
  }
  const damp = Math.exp(-DAMPING * dt);
  pull.vx = (pull.vx + ((dx / d) * influence * MAX_PULL - pull.x) * STIFFNESS * dt) * damp;
  pull.vy = (pull.vy + ((dy / d) * influence * MAX_PULL - pull.y) * STIFFNESS * dt) * damp;
  pull.x += pull.vx * dt;
  pull.y += pull.vy * dt;
  spin.vel = (spin.vel + (influence * SPIN - spin.v) * STIFFNESS * dt) * damp;
  spin.v += spin.vel * dt;
  close.style.transform = `translate(${pull.x.toFixed(2)}px, ${pull.y.toFixed(2)}px)`;
  ring.style.transform = `scale(${(1 + influence * 0.16).toFixed(3)})`;
  barA.style.transform = `translate(-50%, -50%) rotate(${(45 + spin.v).toFixed(2)}deg)`;
  barB.style.transform = `translate(-50%, -50%) rotate(${(-45 - spin.v).toFixed(2)}deg)`;
  close.classList.toggle('armed', influence > 0.3);
  requestAnimationFrame(frame);
}

let last = performance.now();
measure();
document.fonts.ready.then(measure);
window.addEventListener('resize', measure);
requestAnimationFrame(frame);
