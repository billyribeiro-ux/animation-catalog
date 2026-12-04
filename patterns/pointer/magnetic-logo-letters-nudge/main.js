/**
 * Magnetic wordmark. Each letter of the logo carries a like-signed charge: when the
 * cursor closes within its radius the letter nudges away with a smoothstep falloff and a
 * small swivel in the same direction, then springs home on an underdamped spring, so the
 * wordmark wobbles once and settles. Transforms only — the letters keep their layout.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 190;    // px at which a letter starts feeling the cursor
const MAX_NUDGE = 30;  // px a letter leans away at full influence
const SWIVEL = 8;      // degrees a letter turns as it nudges
const STIFFNESS = 150; // spring stiffness
const DAMPING = 9.5;   // spring damping; well below critical for the springy return
// ----------------------------------------------------------------------------------------------

const letters = [...document.querySelectorAll('[data-l]')].map((el) => ({
  el,
  cx: 0, cy: 0,
  x: 0, y: 0, vx: 0, vy: 0,
}));

let pointer = null;

function measure() {
  letters.forEach((letter) => { letter.el.style.transform = 'none'; });
  letters.forEach((letter) => {
    const r = letter.el.getBoundingClientRect();
    letter.cx = r.left + r.width / 2;
    letter.cy = r.top + r.height / 2;
  });
}

window.addEventListener('pointermove', (event) => {
  pointer = { x: event.clientX, y: event.clientY };
});
document.documentElement.addEventListener('pointerleave', () => { pointer = null; });

function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  const damp = Math.exp(-DAMPING * dt);
  for (const letter of letters) {
    let tx = 0;
    let ty = 0;
    let turn = 0;
    if (pointer) {
      const dx = pointer.x - letter.cx;
      const dy = pointer.y - letter.cy;
      const d = Math.max(Math.hypot(dx, dy), 6);
      if (d < RADIUS) {
        const t = 1 - d / RADIUS;
        const push = t * t * (3 - 2 * t); // smoothstep falloff
        tx = -(dx / d) * push * MAX_NUDGE; // away from the cursor
        ty = -(dy / d) * push * MAX_NUDGE;
        turn = -(dx / d) * push * SWIVEL;
      }
    }
    letter.vx = (letter.vx + (tx - letter.x) * STIFFNESS * dt) * damp;
    letter.vy = (letter.vy + (ty - letter.y) * STIFFNESS * dt) * damp;
    letter.x += letter.vx * dt;
    letter.y += letter.vy * dt;
    letter.el.style.transform =
      `translate(${letter.x.toFixed(2)}px, ${letter.y.toFixed(2)}px) rotate(${turn.toFixed(2)}deg)`;
  }
  requestAnimationFrame(frame);
}

let last = performance.now();
measure();
document.fonts.ready.then(measure);
window.addEventListener('resize', measure);
requestAnimationFrame(frame);
