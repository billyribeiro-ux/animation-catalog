/**
 * Magnetic tag cloud. Every pill carries a like-signed charge: inside its radius the
 * cursor pushes it away with a smoothstep falloff and a small swivel in the direction it
 * parts, and a soft spring carries it back with a gentle overshoot once the cursor moves
 * on. Nothing is laid out by script — the pills keep their positions and only ever
 * translate away from, and home to, their slot.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 210;    // px at which a pill starts feeling the cursor
const MAX_PUSH = 40;   // px a pill parts at full influence
const TWIST = 8;       // degrees a pill swivels as it parts
const STIFFNESS = 130; // spring stiffness
const DAMPING = 11.5;  // spring damping; below critical gives the gentle overshoot
// ----------------------------------------------------------------------------------------------

const pills = [...document.querySelectorAll('[data-pill]')].map((el) => ({
  el,
  slot: el.parentElement,
  cx: 0, cy: 0,
  x: 0, y: 0, vx: 0, vy: 0,
}));

let pointer = null;

function measure() {
  pills.forEach((pill) => { pill.el.style.transform = 'none'; });
  pills.forEach((pill) => {
    const r = pill.slot.getBoundingClientRect();
    pill.cx = r.left + r.width / 2;
    pill.cy = r.top + r.height / 2;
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
  for (const pill of pills) {
    let tx = 0;
    let ty = 0;
    let twist = 0;
    if (pointer) {
      const dx = pointer.x - pill.cx;
      const dy = pointer.y - pill.cy;
      const d = Math.max(Math.hypot(dx, dy), 0.001);
      if (d < RADIUS) {
        const t = 1 - d / RADIUS;
        const push = t * t * (3 - 2 * t); // smoothstep falloff
        tx = -(dx / d) * push * MAX_PUSH; // away from the cursor
        ty = -(dy / d) * push * MAX_PUSH;
        twist = (dx / d) * push * TWIST;
      }
    }
    pill.vx = (pill.vx + (tx - pill.x) * STIFFNESS * dt) * damp;
    pill.vy = (pill.vy + (ty - pill.y) * STIFFNESS * dt) * damp;
    pill.x += pill.vx * dt;
    pill.y += pill.vy * dt;
    pill.el.style.transform =
      `translate(${pill.x.toFixed(2)}px, ${pill.y.toFixed(2)}px) rotate(${twist.toFixed(2)}deg)`;
  }
  requestAnimationFrame(frame);
}

let last = performance.now();
measure();
document.fonts.ready.then(measure);
window.addEventListener('resize', measure);
requestAnimationFrame(frame);
