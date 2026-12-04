/**
 * Magnetic social orb cluster. Each orb is a little spring-mass: while the cursor is
 * inside its radius the spring chases an attraction point that slides toward the cursor
 * with a smoothstep falloff, and past the radius the target is rest, so a released orb
 * overshoots and settles back with an elastic snap. Lean and scale are read off the
 * springed displacement, so they ease and spring back with the position.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 270;    // px at which an orb starts feeling the cursor
const MAX_PULL = 34;   // px an orb leans toward the cursor at full influence
const LEAN = 9;        // degrees an orb swivels toward the cursor at full pull
const GROW = 0.1;      // extra scale at full pull
const STIFFNESS = 150; // spring stiffness
const DAMPING = 10.5;  // spring damping; below critical gives the elastic snap-back
// ----------------------------------------------------------------------------------------------

const zone = document.querySelector('[data-zone]');
const orbs = [...document.querySelectorAll('[data-orb]')].map((el) => ({
  el,
  x: 0, y: 0, vx: 0, vy: 0,
  cx: 0, cy: 0, // rest centre in viewport px
}));

let pointer = null; // null until the first real pointer event, so the page loads at rest

function measure() {
  orbs.forEach((orb) => { orb.el.style.transform = 'none'; });
  const zr = zone.getBoundingClientRect();
  orbs.forEach((orb) => {
    const fx = parseFloat(orb.el.style.getPropertyValue('--x')) / 100;
    const fy = parseFloat(orb.el.style.getPropertyValue('--y')) / 100;
    orb.cx = zr.left + fx * zr.width;
    orb.cy = zr.top + fy * zr.height;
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
  for (const orb of orbs) {
    let tx = 0;
    let ty = 0;
    if (pointer) {
      const dx = pointer.x - orb.cx;
      const dy = pointer.y - orb.cy;
      const d = Math.max(Math.hypot(dx, dy), 0.001);
      if (d < RADIUS) {
        const t = 1 - d / RADIUS;
        const pull = t * t * (3 - 2 * t); // smoothstep falloff
        tx = (dx / d) * pull * MAX_PULL;
        ty = (dy / d) * pull * MAX_PULL;
      }
    }
    orb.vx = (orb.vx + (tx - orb.x) * STIFFNESS * dt) * damp;
    orb.vy = (orb.vy + (ty - orb.y) * STIFFNESS * dt) * damp;
    orb.x += orb.vx * dt;
    orb.y += orb.vy * dt;
    const travel = Math.min(Math.hypot(orb.x, orb.y) / MAX_PULL, 1.2);
    const sway = (orb.x / MAX_PULL) * LEAN;
    orb.el.style.transform =
      `translate(${orb.x.toFixed(2)}px, ${orb.y.toFixed(2)}px) rotate(${sway.toFixed(2)}deg) scale(${(1 + travel * GROW).toFixed(3)})`;
  }
  requestAnimationFrame(frame);
}

let last = performance.now();
measure();
document.fonts.ready.then(measure);
window.addEventListener('resize', measure);
requestAnimationFrame(frame);
