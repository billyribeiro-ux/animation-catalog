/**
 * Magnetic FAB bloom. A floating action button opens its satellite actions when the
 * cursor enters its zone, or merely drifts close, and the whole bloom is magnetic: the
 * button and every satellite lean toward the cursor under spring integration, so the fan
 * sways to greet the pointer and snaps shut with a little overshoot when it moves on.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FAN = [-152, -112, -68, -28]; // screen degrees; -90 is straight up
const OPEN_RADIUS = 96;  // px satellites sit from the button when fully bloomed
const NEAR = 150;        // px from the button where the bloom reaches full
const FAR = 430;         // px where a passing cursor begins to open the bloom
const PULL_RADIUS = 240; // px at which the button and satellites feel the cursor
const SAT_PULL = 15;     // px a satellite leans toward the cursor at full influence
const FAB_PULL = 9;      // px the button itself leans
const STIFFNESS = 180;   // bloom spring (near critically damped)
const DAMPING = 19;
const SAT_STIFFNESS = 170;
const SAT_DAMPING = 12;
// ----------------------------------------------------------------------------------------------

const zone = document.querySelector('[data-zone]');
const fab = document.querySelector('[data-fab]');
const sats = [...document.querySelectorAll('[data-sat]')].map((el, i) => ({
  el,
  i,
  x: 0, y: 0, vx: 0, vy: 0,
}));
const bloom = { v: 0, vel: 0 };
const fabSpring = { x: 0, y: 0, vx: 0, vy: 0 };
let zoneRect = null;
let pointer = null;

const clamp01 = (v) => Math.min(1, Math.max(0, v));

function measure() {
  zoneRect = zone.getBoundingClientRect();
}

window.addEventListener('pointermove', (event) => {
  pointer = { x: event.clientX, y: event.clientY };
});
document.documentElement.addEventListener('pointerleave', () => { pointer = null; });

function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  const cx = zoneRect.left + zoneRect.width / 2;
  const cy = zoneRect.top + zoneRect.height / 2;
  let bloomTarget = 0;
  let pdx = 0;
  let pdy = 0;
  let pd = Infinity;
  if (pointer) {
    pdx = pointer.x - cx;
    pdy = pointer.y - cy;
    pd = Math.hypot(pdx, pdy);
    const inside =
      pointer.x >= zoneRect.left && pointer.x <= zoneRect.right &&
      pointer.y >= zoneRect.top && pointer.y <= zoneRect.bottom;
    bloomTarget = inside ? 1 : clamp01(1 - (pd - NEAR) / (FAR - NEAR));
  }
  bloom.vel = (bloom.vel + (bloomTarget - bloom.v) * STIFFNESS * dt) * Math.exp(-DAMPING * dt);
  bloom.v += bloom.vel * dt;
  const b = clamp01(bloom.v);

  let ftx = 0;
  let fty = 0;
  if (pointer && pd > 0.001 && pd < PULL_RADIUS) {
    const inf = 1 - pd / PULL_RADIUS;
    ftx = (pdx / pd) * inf * FAB_PULL;
    fty = (pdy / pd) * inf * FAB_PULL;
  }
  fabSpring.vx = (fabSpring.vx + (ftx - fabSpring.x) * STIFFNESS * dt) * Math.exp(-DAMPING * dt);
  fabSpring.vy = (fabSpring.vy + (fty - fabSpring.y) * STIFFNESS * dt) * Math.exp(-DAMPING * dt);
  fabSpring.x += fabSpring.vx * dt;
  fabSpring.y += fabSpring.vy * dt;
  fab.style.transform =
    `translate(${fabSpring.x.toFixed(2)}px, ${fabSpring.y.toFixed(2)}px) rotate(${(b * 45).toFixed(2)}deg) scale(${(1 + b * 0.06).toFixed(3)})`;

  const satDamp = Math.exp(-SAT_DAMPING * dt);
  for (const sat of sats) {
    const ang = (FAN[sat.i] * Math.PI) / 180;
    const t = clamp01(b * 1.3 - sat.i * 0.1);
    const eased = 1 - Math.pow(1 - t, 3);
    const bx = Math.cos(ang) * OPEN_RADIUS * eased;
    const by = Math.sin(ang) * OPEN_RADIUS * eased;
    let ptx = 0;
    let pty = 0;
    if (pointer) {
      const dx = pointer.x - (cx + bx);
      const dy = pointer.y - (cy + by);
      const d = Math.max(Math.hypot(dx, dy), 0.001);
      if (d < PULL_RADIUS) {
        const inf = 1 - d / PULL_RADIUS;
        ptx = (dx / d) * inf * SAT_PULL;
        pty = (dy / d) * inf * SAT_PULL;
      }
    }
    sat.vx = (sat.vx + (bx + ptx - sat.x) * SAT_STIFFNESS * dt) * satDamp;
    sat.vy = (sat.vy + (by + pty - sat.y) * SAT_STIFFNESS * dt) * satDamp;
    sat.x += sat.vx * dt;
    sat.y += sat.vy * dt;
    sat.el.style.transform =
      `translate(${sat.x.toFixed(2)}px, ${sat.y.toFixed(2)}px) scale(${(0.4 + 0.6 * eased).toFixed(3)})`;
    sat.el.style.opacity = eased.toFixed(3);
  }
  requestAnimationFrame(frame);
}

let last = performance.now();
measure();
document.fonts.ready.then(measure);
window.addEventListener('resize', measure);
requestAnimationFrame(frame);
