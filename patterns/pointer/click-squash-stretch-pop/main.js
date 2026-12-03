/**
 * Squash and stretch on press/release. While the pointer is down the button squashes wide
 * and short; on release an underdamped spring on each axis snaps it back with a springy
 * overshoot — taller than it started, then a counter-squash, then rest. A ring and a shadow
 * bloom echo the pop. Transforms are integrated with a small spring solver so the overshoot
 * stays visibly in flight for about two seconds.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PRESS_SX = 1.1; // scaleX while pressed (wide)
const PRESS_SY = 0.86; // scaleY while pressed (short)
const PRESS_K = 900; // stiffness while pressing — fast squash
const PRESS_C = 44; // damping while pressing
const RELEASE_K = 150; // stiffness on release
const RELEASE_C = 4.6; // damping on release — underdamped, overshoots hard
const KICK_Y = 8.4; // velocity injected into the vertical spring on release
const KICK_X = -6.6; // horizontal counter-kick
const IDLE_ENERGY = 0.0015; // below this the solver stops touching the element
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const buttons = [...document.querySelectorAll('[data-btn]')];

const state = new WeakMap();
for (const btn of buttons) {
  state.set(btn, { sx: 1, sy: 1, vx: 0, vy: 0, tx: 1, ty: 1, k: RELEASE_K, c: RELEASE_C, pressed: false, live: false });
}

function integrate(s, dt) {
  // Sub-step so the stiff press spring stays stable at any frame rate.
  const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    s.vx += (s.k * (s.tx - s.sx) - s.c * s.vx) * h;
    s.vy += (s.k * (s.ty - s.sy) - s.c * s.vy) * h;
    s.sx += s.vx * h;
    s.sy += s.vy * h;
  }
}

function apply(btn, s) {
  const energy = Math.abs(s.sx - 1) + Math.abs(s.sy - 1) + Math.abs(s.vx) + Math.abs(s.vy);
  if (!s.pressed && energy < IDLE_ENERGY) {
    s.sx = 1;
    s.sy = 1;
    s.vx = 0;
    s.vy = 0;
    s.live = false;
    btn.style.transform = '';
    return;
  }
  btn.style.transform = `scale(${s.sx.toFixed(4)}, ${s.sy.toFixed(4)})`;
}

function loop(now) {
  let anyLive = false;
  for (const btn of buttons) {
    const s = state.get(btn);
    if (!s.live) continue;
    integrate(s, Math.min(0.05, (now - s.last) / 1000));
    s.last = now;
    apply(btn, s);
    if (s.live) anyLive = true;
  }
  if (anyLive) requestAnimationFrame(loop);
  else running = false;
}

let running = false;
function wake() {
  if (running) return;
  running = true;
  const now = performance.now();
  for (const btn of buttons) state.get(btn).last = now;
  requestAnimationFrame(loop);
}

for (const btn of buttons) {
  btn.addEventListener('pointerdown', () => {
    if (reduced) return;
    const s = state.get(btn);
    s.pressed = true;
    s.k = PRESS_K;
    s.c = PRESS_C;
    s.tx = PRESS_SX;
    s.ty = PRESS_SY;
    s.live = true;
    btn.classList.add('is-pressed');
    wake();
  });
}

window.addEventListener('pointerup', (event) => {
  for (const btn of buttons) {
    const s = state.get(btn);
    if (!s.pressed) continue;
    s.pressed = false;
    btn.classList.remove('is-pressed');
    if (reduced) continue;
    s.k = RELEASE_K;
    s.c = RELEASE_C;
    s.tx = 1;
    s.ty = 1;
    s.vy += KICK_Y;
    s.vx += KICK_X;
    s.live = true;

    const ring = btn.querySelector('.ring');
    if (ring) {
      ring.animate(
        [
          { transform: 'scale(0.72)', opacity: 0.95 },
          { transform: 'scale(1.06)', opacity: 0.6, offset: 0.42 },
          { transform: 'scale(1.3)', opacity: 0.32, offset: 0.75 },
          { transform: 'scale(1.46)', opacity: 0 },
        ],
        { duration: 1500, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
      );
    }
    btn.classList.add('pop');
    setTimeout(() => btn.classList.remove('pop'), 130);
  }
  if (event) wake();
});

window.addEventListener('pointercancel', () => {
  for (const btn of buttons) {
    const s = state.get(btn);
    if (!s.pressed) continue;
    s.pressed = false;
    s.k = RELEASE_K;
    s.c = RELEASE_C;
    s.tx = 1;
    s.ty = 1;
    s.live = true;
    btn.classList.remove('is-pressed');
  }
  wake();
});
