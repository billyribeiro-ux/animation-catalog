/**
 * Shockwave ring kick. Each click spawns an expanding ring; when its wavefront crosses a
 * grid point the point is shoved radially outward, then springs back to its home position
 * with damped motion. The canvas loop only runs while something is still moving, so the
 * idle page costs nothing.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SPACING = 30; // px between grid points
const DOT_R = 1.7; // resting point radius, px
const RING_DURATION = 2.1; // seconds a shockwave lives
const RING_MAX_R = 560; // px the ring has travelled when it dies
const RING_THICKNESS = 30; // px of the ring at birth
const BAND = 46; // px-wide wavefront that can kick a point
const KICK = 950; // outward impulse strength at the wave crest
const STIFFNESS = 36; // spring pulling a point home
const DAMPING = 4.6; // velocity decay, per second
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-field]');
const pulsesEl = document.querySelector('[data-pulses]');
const pointsEl = document.querySelector('[data-points]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const BASE = [214, 218, 228];
const ACCENT = [255, 120, 71];

let width = 1;
let height = 1;
let points = [];
const rings = [];
let pulses = 0;
let rafId = 0;
let last = 0;

function build() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  points = [];
  const cols = Math.ceil(width / SPACING) + 1;
  const rows = Math.ceil(height / SPACING) + 1;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const hx = col * SPACING + SPACING / 2;
      const hy = row * SPACING + SPACING / 2;
      points.push({ hx, hy, x: hx, y: hy, vx: 0, vy: 0, phase: (hx + hy) * 0.013 });
    }
  }
  pointsEl.textContent = String(points.length).padStart(4, '0');
}

const easeOutCubic = (t) => 1 - (1 - t) ** 3;

function spawn(x, y) {
  rings.push({ x, y, age: 0 });
  pulses += 1;
  pulsesEl.textContent = String(pulses).padStart(2, '0');
  wake();
}

function wake() {
  if (!rafId) {
    last = performance.now();
    rafId = requestAnimationFrame(frame);
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  for (let i = rings.length - 1; i >= 0; i--) {
    rings[i].age += dt;
    if (rings[i].age >= RING_DURATION) rings.splice(i, 1);
  }

  const damp = Math.exp(-DAMPING * dt);
  let energy = 0;

  ctx.fillStyle = '#0a0b0e';
  ctx.fillRect(0, 0, width, height);

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    let ax = (p.hx - p.x) * STIFFNESS;
    let ay = (p.hy - p.y) * STIFFNESS;

    for (let r = 0; r < rings.length; r++) {
      const ring = rings[r];
      const dx = p.x - ring.x;
      const dy = p.y - ring.y;
      const d = Math.hypot(dx, dy);
      const front = RING_MAX_R * easeOutCubic(ring.age / RING_DURATION);
      const band = Math.abs(d - front);
      if (band < BAND && d > 1) {
        const f = ((1 - band / BAND) * (1 - ring.age / RING_DURATION) * KICK) / d;
        ax += dx * f;
        ay += dy * f;
      }
    }

    p.vx = (p.vx + ax * dt) * damp;
    p.vy = (p.vy + ay * dt) * damp;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    const speed = Math.hypot(p.vx, p.vy);
    energy += speed;
    const mix = Math.min(1, speed / 460);
    const glow = 0.5 * (1 + Math.sin(last * 0.0016 + p.phase));
    const cr = BASE[0] + (ACCENT[0] - BASE[0]) * mix;
    const cg = BASE[1] + (ACCENT[1] - BASE[1]) * mix;
    const cb = BASE[2] + (ACCENT[2] - BASE[2]) * mix;
    ctx.fillStyle = `rgba(${cr | 0}, ${cg | 0}, ${cb | 0}, ${0.26 + mix * 0.6 + glow * 0.08})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, DOT_R + mix * 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const prog = ring.age / RING_DURATION;
    const radius = RING_MAX_R * easeOutCubic(prog);
    const fade = 1 - prog;
    const lw = RING_THICKNESS * fade + 2;

    ctx.strokeStyle = `rgba(255, 120, 71, ${0.34 * fade})`;
    ctx.lineWidth = lw * 2.1;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 176, 140, ${0.9 * fade})`;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 255, 255, ${0.5 * fade})`;
    ctx.lineWidth = Math.max(1, lw * 0.28);
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, radius + lw * 0.9, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (rings.length > 0 || energy / points.length > 0.4) {
    rafId = requestAnimationFrame(frame);
  } else {
    rafId = 0;
  }
}

stage.addEventListener('pointerdown', (event) => {
  const box = stage.getBoundingClientRect();
  spawn(event.clientX - box.left, event.clientY - box.top);
});

window.addEventListener('resize', build);
build();
