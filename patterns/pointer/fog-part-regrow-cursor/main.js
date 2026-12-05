/**
 * Fog part and regrow. The scene sits under a layer of drifting fog puffs drawn on a
 * canvas. The pointer brushes the puffs aside and thins them along its whole travel
 * segment, and afterwards every puff slowly regrows its density, so the wake heals
 * itself a few seconds behind the cursor.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PUFF_COUNT = 320; // fog puffs in the layer
const PUFF_SIZE = [170, 260]; // min / max puff diameter in px
const CLEAR_RADIUS = 225; // px around the pointer that get parted
const THIN_RATE = 12; // how fast a puff at the pointer's centre loses density
const RECOVER_SECONDS = 5; // seconds for a cleared puff to regrow fully
const DRIFT_SPEED = 6; // wind carrying the fog sideways, px per second
const FOG_ALPHA = 0.34; // peak opacity of a single puff
const WAKE_PUSH = 46; // how far puffs are shoved sideways at the pointer's centre
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-fog]');
const ctx = canvas.getContext('2d');

let W = 1;
let H = 1;

// One soft round sprite, drawn once and blitted for every puff.
const sprite = document.createElement('canvas');
sprite.width = 128;
sprite.height = 128;
{
  const s = sprite.getContext('2d');
  const g = s.createRadialGradient(64, 58, 6, 64, 64, 62);
  g.addColorStop(0, 'rgba(215, 224, 233, 0.92)');
  g.addColorStop(0.45, 'rgba(206, 216, 227, 0.4)');
  g.addColorStop(1, 'rgba(206, 216, 227, 0)');
  s.fillStyle = g;
  s.fillRect(0, 0, 128, 128);
}

const puffs = [];
let seed = 41;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function build() {
  puffs.length = 0;
  seed = 41;
  for (let i = 0; i < PUFF_COUNT; i++) {
    puffs.push({
      hx: rand() * (W + 240) - 120,
      hy: rand() * (H + 240) - 120,
      size: PUFF_SIZE[0] + rand() * (PUFF_SIZE[1] - PUFF_SIZE[0]),
      phase: rand() * Math.PI * 2,
      sway: 8 + rand() * 18,
      health: 1,
      ox: 0,
      oy: 0,
    });
  }
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  build();
}
window.addEventListener('resize', resize);
resize();

const pointer = { x: -4000, y: -4000, px: -4000, py: -4000, has: false };

hero.addEventListener('pointermove', (event) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.has = true;
});
hero.addEventListener('pointerleave', () => {
  pointer.has = false;
  pointer.x = -4000;
  pointer.y = -4000;
});

function update(dt, t) {
  const x0 = pointer.px;
  const y0 = pointer.py;
  const x1 = pointer.x;
  const y1 = pointer.y;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len2 = dx * dx + dy * dy;

  for (const p of puffs) {
    p.health = Math.min(1, p.health + dt / RECOVER_SECONDS);

    let dirx = 0;
    let diry = 0;
    let push = 0;
    if (pointer.has) {
      // Distance from the puff to the segment the pointer travelled this frame, so a
      // fast sweep parts the fog just as well as a slow one.
      let u = 0;
      if (len2 > 0.001) {
        u = ((p.hx - x0) * dx + (p.hy - y0) * dy) / len2;
        u = Math.max(0, Math.min(1, u));
      }
      const cx = x0 + dx * u;
      const cy = y0 + dy * u;
      const ddx = p.hx - cx;
      const ddy = p.hy - cy;
      const d = Math.hypot(ddx, ddy);
      if (d < CLEAR_RADIUS && d > 0.001) {
        const f = 1 - d / CLEAR_RADIUS;
        p.health = Math.max(0, p.health - dt * THIN_RATE * f * f);
        dirx = ddx / d;
        diry = ddy / d;
        push = f * f * WAKE_PUSH;
      }
    }
    p.ox += (dirx * push - p.ox) * Math.min(1, dt * 7);
    p.oy += (diry * push - p.oy) * Math.min(1, dt * 7);

    p.hx += DRIFT_SPEED * dt * (0.6 + 0.4 * Math.sin(p.phase));
    if (p.hx > W + 160) p.hx = -160;
  }
  pointer.px = pointer.x;
  pointer.py = pointer.y;
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  for (const p of puffs) {
    const a = FOG_ALPHA * Math.min(1, p.health * 1.5) * (0.8 + 0.2 * Math.sin(t * 0.5 + p.phase));
    if (a < 0.015) continue;
    const x = p.hx + p.ox + Math.sin(t * 0.11 + p.phase) * p.sway;
    const y = p.hy + p.oy + Math.cos(t * 0.14 + p.phase * 1.7) * p.sway * 0.6;
    const s = p.size * (0.92 + 0.08 * Math.sin(t * 0.23 + p.phase));
    ctx.globalAlpha = a;
    ctx.drawImage(sprite, x - s / 2, y - s / 2, s, s);
  }
  ctx.globalAlpha = 1;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.09, (now - last) / 1000);
  last = now;
  update(dt, now / 1000);
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
