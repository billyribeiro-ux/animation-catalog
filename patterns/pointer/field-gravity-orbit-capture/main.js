/**
 * Gravity orbit capture. An ambient dust field drifts through a dark hero; particles that
 * come inside the pointer's capture radius are pulled onto glowing concentric rings and
 * orbit the cursor until it moves on, then relax back into the drift. Pure 2D canvas, no
 * library: every quantity is either a timestamp read or an exponentially smoothed value, so
 * the loop stays stable at any frame rate.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 1500;          // particles in the field
const CAPTURE_RADIUS = 300;  // px around the pointer where gravity takes hold
const RING_SHARES = [0.24, 0.48, 0.72, 0.96]; // orbit rings as a share of the capture radius
const RING_JITTER = 26;      // px of radial scatter around each ring
const PULL = 6.5;            // how quickly a captured particle locks onto its ring
const RELEASE = 2.0;         // how quickly a released particle returns to the drift
const DRIFT = 30;            // px amplitude of the ambient wander
const TRAIL = 0.42;          // per-frame fade; lower = longer trails
const MAX_GLOWS = 320;       // glow sprites drawn per frame (software-render budget)
const CHASE = 8;             // how fast the orbit centre chases the pointer
// ----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-field]');
const ctx = canvas.getContext('2d');
const locksOut = document.querySelector('[data-locks]');

const TAU = Math.PI * 2;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 1;
let H = 1;

function resize() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#090b12';
  ctx.fillRect(0, 0, W, H);
}
new ResizeObserver(resize).observe(hero);
resize();

function makeSprite(r, g, b) {
  const sprite = document.createElement('canvas');
  sprite.width = 96;
  sprite.height = 96;
  const sctx = sprite.getContext('2d');
  const grad = sctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  grad.addColorStop(0, 'rgba(' + r + ', ' + g + ', ' + b + ', 0.75)');
  grad.addColorStop(0.4, 'rgba(' + r + ', ' + g + ', ' + b + ', 0.2)');
  grad.addColorStop(1, 'rgba(' + r + ', ' + g + ', ' + b + ', 0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 96, 96);
  return sprite;
}
const SPRITE_WARM = makeSprite(255, 179, 107);
const SPRITE_COOL = makeSprite(111, 214, 200);

let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const particles = [];
for (let i = 0; i < COUNT; i++) {
  particles.push({
    fx: rnd(),
    fy: rnd(),
    ph: rnd() * TAU,
    sp: 0.22 + rnd() * 0.5,
    ring: RING_SHARES[Math.floor(rnd() * RING_SHARES.length)],
    jit: (rnd() - 0.5) * RING_JITTER,
    orbA: rnd() * TAU,
    orbW: (rnd() < 0.5 ? -1 : 1) * (0.55 + rnd() * 1.05),
    t: 0,
    x: null,
    y: 0,
    cool: rnd() < 0.18,
    warm: 0.5 + rnd() * 0.5,
  });
}

const pointer = { x: 0, y: 0, init: false };
const target = { x: 0, y: 0 };
window.addEventListener('pointermove', (event) => {
  target.x = event.clientX;
  target.y = event.clientY;
  if (!pointer.init) {
    pointer.x = target.x;
    pointer.y = target.y;
    pointer.init = true;
  }
});

let last = performance.now();
let shown = -1;

function frame(now) {
  const dt = Math.min(0.5, (now - last) / 1000);
  last = now;
  const time = now / 1000;

  if (pointer.init) {
    const k = 1 - Math.exp(-dt * CHASE);
    pointer.x += (target.x - pointer.x) * k;
    pointer.y += (target.y - pointer.y) * k;
  } else {
    pointer.x = W * 0.62;
    pointer.y = H * 0.46;
  }

  ctx.fillStyle = 'rgba(9, 11, 18, ' + TRAIL + ')';
  ctx.fillRect(0, 0, W, H);

  let captured = 0;
  let glows = 0;

  for (let i = 0; i < COUNT; i++) {
    const p = particles[i];
    const dx = p.x === null ? 0 : p.x - pointer.x;
    const dy = p.y === null ? 0 : p.y - pointer.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    // Hysteresis: a particle on a ring only lets go once it is well outside the radius.
    const hold = p.t > 0.5 ? CAPTURE_RADIUS * 1.18 : CAPTURE_RADIUS;
    const want = dist < hold ? 1 : 0;
    if (want) captured++;
    p.t += (want - p.t) * Math.min(1, dt * (want ? PULL : RELEASE));
    p.orbA += p.orbW * dt * (0.3 + p.t);

    const ringR = CAPTURE_RADIUS * p.ring + p.jit;
    const ox = pointer.x + Math.cos(p.orbA) * ringR;
    const oy = pointer.y + Math.sin(p.orbA) * ringR;
    const tx = p.fx * W + Math.sin(time * p.sp + p.ph) * DRIFT;
    const ty = p.fy * H + Math.cos(time * p.sp * 0.83 + p.ph * 1.7) * DRIFT;
    const blend = p.t * p.t * (3 - 2 * p.t);
    const gx = tx + (ox - tx) * blend;
    const gy = ty + (oy - ty) * blend;
    if (p.x === null) {
      p.x = gx;
      p.y = gy;
    } else {
      const f = 1 - Math.exp(-dt * (2.1 + 9 * blend));
      p.x += (gx - p.x) * f;
      p.y += (gy - p.y) * f;
    }

    if (p.t > 0.45 && glows < MAX_GLOWS) {
      glows++;
      const size = 22 + 54 * blend * p.warm;
      ctx.globalAlpha = Math.min(0.85, 0.15 + blend);
      ctx.drawImage(p.cool ? SPRITE_COOL : SPRITE_WARM, p.x - size / 2, p.y - size / 2, size, size);
      ctx.globalAlpha = 1;
      ctx.fillStyle = p.cool ? '#c8f6ee' : '#ffe3c0';
      ctx.fillRect(p.x - 1.1, p.y - 1.1, 2.2, 2.2);
    } else {
      ctx.globalAlpha = 0.22 + 0.26 * (0.5 + 0.5 * Math.sin(time * 1.6 + p.ph));
      ctx.fillStyle = p.cool ? '#7fd8cb' : '#e6b687';
      ctx.fillRect(p.x - 0.8, p.y - 0.8, 1.6, 1.6);
    }
  }
  ctx.globalAlpha = 1;

  if (captured !== shown) {
    shown = captured;
    locksOut.textContent = String(Math.min(999, captured)).padStart(3, '0');
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
