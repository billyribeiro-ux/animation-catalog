/**
 * Magnetic play button orbit. The circular control parks at a designed anchor in the
 * poster's lower third; anywhere the cursor travels inside the poster frame, the button
 * glides to meet it — clamped to a safe inset so it never leaves the frame — on an
 * underdamped spring whose velocity also drives a fading halo ring. Leave the frame and
 * it swings home.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ANCHOR = { x: 0.18, y: 0.66 }; // poster fractions where the button parks
const INSET = 74;      // px the button keeps from the poster edges while orbiting
const STIFFNESS = 150; // spring stiffness
const DAMPING = 13;    // spring damping; below critical for the orbital overshoot
// ----------------------------------------------------------------------------------------------

const poster = document.querySelector('[data-poster]');
const play = document.querySelector('[data-play]');
const ring = document.querySelector('[data-ring]');

const state = { x: 0, y: 0, vx: 0, vy: 0, init: false };
let rect = null;
let anchorX = 0;
let anchorY = 0;
let pointer = null;

function measure() {
  rect = poster.getBoundingClientRect();
  anchorX = ANCHOR.x * rect.width;
  anchorY = ANCHOR.y * rect.height;
  if (!state.init) {
    state.x = anchorX;
    state.y = anchorY;
    state.init = true;
  }
  state.x = Math.min(Math.max(state.x, INSET), rect.width - INSET);
  state.y = Math.min(Math.max(state.y, INSET), rect.height - INSET);
}

window.addEventListener('pointermove', (event) => {
  pointer = { x: event.clientX, y: event.clientY };
});
document.documentElement.addEventListener('pointerleave', () => { pointer = null; });

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  let tx = anchorX;
  let ty = anchorY;
  if (pointer && rect) {
    const lx = pointer.x - rect.left;
    const ly = pointer.y - rect.top;
    const inside =
      lx >= 0 && lx <= rect.width &&
      ly >= 0 && ly <= rect.height;
    if (inside) {
      tx = clamp(lx, INSET, rect.width - INSET);
      ty = clamp(ly, INSET, rect.height - INSET);
    }
  }
  state.vx = (state.vx + (tx - state.x) * STIFFNESS * dt) * Math.exp(-DAMPING * dt);
  state.vy = (state.vy + (ty - state.y) * STIFFNESS * dt) * Math.exp(-DAMPING * dt);
  state.x += state.vx * dt;
  state.y += state.vy * dt;
  play.style.transform =
    `translate(${(state.x - anchorX).toFixed(2)}px, ${(state.y - anchorY).toFixed(2)}px)`;
  const speed = Math.hypot(state.vx, state.vy);
  ring.style.transform = `scale(${(1 + Math.min(0.55, speed * 0.01)).toFixed(3)})`;
  ring.style.opacity = Math.min(1, speed * 0.006).toFixed(3);
  requestAnimationFrame(frame);
}

let last = performance.now();
measure();
document.fonts.ready.then(measure);
window.addEventListener('resize', measure);
requestAnimationFrame(frame);
