/**
 * A glowing swarm of 200 stars orbits a shifting barycenter with soft velocity-colored motion
 * trails. Uses a lightweight quadtree-style softened gravity + barycenter pull with wall-clock
 * sub-stepping so motion stays consistent at any frame rate.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STAR_COUNT = 200; // number of orbiting stars
const TRAIL_LEN = 12; // trail history points per star
const GRAVITY = 26000; // central barycenter gravitational constant
const SOFTENING = 900; // Plummer softening squared to prevent slingshots
const BARYCENTER_DRIFT = 46; // pixel orbit radius of the shifting barycenter
const SUBSTEP = 1 / 60; // fixed simulation step in seconds
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let stars = [];
let simTime = 0;
let lastNow = null;

// Pre-rendered glow sprites (cool blue and warm amber) to avoid per-frame gradients.
function makeGlow(inner, mid, outer) {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const gCtx = c.getContext('2d');
  const g = gCtx.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, mid);
  g.addColorStop(1, outer);
  gCtx.fillStyle = g;
  gCtx.fillRect(0, 0, 32, 32);
  return c;
}
const blueGlow = makeGlow('rgba(210, 232, 255, 0.95)', 'rgba(110, 170, 255, 0.4)', 'rgba(110, 170, 255, 0)');
const warmGlow = makeGlow('rgba(255, 240, 210, 0.95)', 'rgba(255, 168, 90, 0.45)', 'rgba(255, 168, 90, 0)');

let rng = 9187;
function rand() {
  rng = (rng * 16807) % 2147483647;
  return (rng - 1) / 2147483646;
}

function initCluster() {
  rng = 9187;
  simTime = 0;
  stars = [];
  const cx = width * 0.58;
  const cy = height * 0.52;
  const maxR = Math.min(width, height) * 0.36;

  for (let i = 0; i < STAR_COUNT; i++) {
    const angle = rand() * Math.PI * 2;
    const r = 28 + Math.pow(rand(), 0.72) * maxR;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    const speed = Math.sqrt(GRAVITY / Math.sqrt(r * r + SOFTENING)) * (0.86 + rand() * 0.28);
    const vx = -Math.sin(angle) * speed;
    const vy = Math.cos(angle) * speed;
    const trail = [];
    for (let k = 0; k < TRAIL_LEN; k++) trail.push([x, y]);
    stars.push({
      x,
      y,
      vx,
      vy,
      size: 1.2 + rand() * 2.1,
      trail,
      speed,
    });
  }

  // Warm up 24 steps so trails are already formed on the first frame.
  for (let s = 0; s < 24; s++) stepSim(SUBSTEP);
}

function stepSim(dt) {
  simTime += dt;
  const bx = width * 0.58 + Math.cos(simTime * 0.55) * BARYCENTER_DRIFT;
  const by = height * 0.52 + Math.sin(simTime * 0.85) * BARYCENTER_DRIFT * 0.7;

  // Compute cluster center of mass for subtle mutual-attraction shift.
  let cmx = 0;
  let cmy = 0;
  for (let i = 0; i < stars.length; i++) {
    cmx += stars[i].x;
    cmy += stars[i].y;
  }
  cmx /= stars.length;
  cmy /= stars.length;

  const gx = bx * 0.72 + cmx * 0.28;
  const gy = by * 0.72 + cmy * 0.28;

  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    const dx = gx - s.x;
    const dy = gy - s.y;
    const distSq = dx * dx + dy * dy + SOFTENING;
    const invDist = 1 / Math.sqrt(distSq);
    const accel = (GRAVITY / distSq) * invDist;

    s.vx += dx * accel * dt;
    s.vy += dy * accel * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.speed = Math.hypot(s.vx, s.vy);

    s.trail.pop();
    s.trail.unshift([s.x, s.y]);
  }
}

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  initCluster();
}

function render(now) {
  if (lastNow === null) lastNow = now;
  const elapsed = Math.min(0.25, Math.max(0, now - lastNow));
  lastNow = now;
  const steps = Math.max(1, Math.round(elapsed / SUBSTEP));
  for (let s = 0; s < steps; s++) stepSim(SUBSTEP);

  ctx.fillStyle = '#05060c';
  ctx.fillRect(0, 0, width, height);

  // Subtle barycenter halo.
  const bx = width * 0.58 + Math.cos(simTime * 0.55) * BARYCENTER_DRIFT;
  const by = height * 0.52 + Math.sin(simTime * 0.85) * BARYCENTER_DRIFT * 0.7;
  ctx.drawImage(warmGlow, bx - 90, by - 90, 180, 180);

  // Draw velocity-colored trails and glowing stars.
  ctx.lineCap = 'round';
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    const fast = Math.min(1, Math.max(0, (s.speed - 95) / 150));
    const hue = Math.round(218 - fast * 182); // cool blue (218) -> warm amber (36)
    const sat = 82;
    const light = 62 + fast * 16;

    ctx.strokeStyle = `hsla(${hue}, ${sat}%, ${light}%, 0.42)`;
    ctx.lineWidth = Math.max(0.8, s.size * 0.75);
    ctx.beginPath();
    ctx.moveTo(s.trail[0][0], s.trail[0][1]);
    for (let k = 1; k < s.trail.length; k++) {
      ctx.lineTo(s.trail[k][0], s.trail[k][1]);
    }
    ctx.stroke();

    const sprite = fast > 0.48 ? warmGlow : blueGlow;
    const gs = s.size * 6.5;
    ctx.drawImage(sprite, s.x - gs * 0.5, s.y - gs * 0.5, gs, gs);

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
}

new ResizeObserver(resize).observe(hero);
resize();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
