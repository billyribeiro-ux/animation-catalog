/**
 * Boids that flee the pointer. Classic Reynolds rules — separation, alignment, cohesion —
 * as steering forces with capped acceleration, plus a strong repulsion inside the flee
 * radius and a gentle curl that keeps the flock wheeling when nothing threatens it. Edges
 * steer inward, so the murmuration always stays composed in frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 88; // number of boids
const SEPARATION = 1.6; // weight of keep-your-distance
const ALIGNMENT = 1.0; // weight of match your neighbours
const COHESION = 0.9; // weight of steer together
const FLEE = 3.4; // weight of the pointer alarm
const SEP_R = 24; // px
const ALI_R = 46; // px
const COH_R = 95; // px
const FLEE_R = 175; // px
const MAX_SPEED = 330; // px/s
const MIN_SPEED = 150; // px/s
const MAX_FORCE = 700; // px/s^2 of steering authority
const ROOST = 0.36; // share of the smaller viewport dimension the flock roams around
const MARGIN = 90; // px, soft walls steer back inside this
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let w = 1;
let h = 1;
function resize() {
  w = Math.max(1, stage.clientWidth);
  h = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
new ResizeObserver(resize).observe(stage);
resize();

const pointer = { x: -9999, y: -9999, inside: false };
stage.addEventListener('pointermove', (e) => {
  const r = stage.getBoundingClientRect();
  pointer.x = e.clientX - r.left;
  pointer.y = e.clientY - r.top;
  pointer.inside = true;
});
stage.addEventListener('pointerleave', () => {
  pointer.inside = false;
});

const rand = (a, b) => a + Math.random() * (b - a);
const boids = [];
for (let i = 0; i < COUNT; i++) {
  const ang = Math.random() * Math.PI * 2;
  boids.push({
    x: rand(w * 0.25, w * 0.75),
    y: rand(h * 0.2, h * 0.7),
    vx: Math.cos(ang) * 150,
    vy: Math.sin(ang) * 150,
    size: rand(0.8, 1.3),
    phase: Math.random() * Math.PI * 2,
    hist: [],
    tick: 0,
  });
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function update(dt, t) {
  for (const b of boids) {
    let fx = 0;
    let fy = 0;
    let sepX = 0;
    let sepY = 0;
    let aliX = 0;
    let aliY = 0;
    let cohX = 0;
    let cohY = 0;
    let nAli = 0;
    let nCoh = 0;
    for (const o of boids) {
      if (o === b) continue;
      const dx = o.x - b.x;
      const dy = o.y - b.y;
      const d = Math.hypot(dx, dy);
      if (d < SEP_R && d > 0) {
        const push = (1 - d / SEP_R) / d;
        sepX -= dx * push;
        sepY -= dy * push;
      }
      if (d < ALI_R) {
        aliX += o.vx;
        aliY += o.vy;
        nAli++;
      }
      if (d < COH_R) {
        cohX += o.x;
        cohY += o.y;
        nCoh++;
      }
    }
    if (nAli > 0) {
      aliX = (aliX / nAli) * MAX_SPEED;
      aliY = (aliY / nAli) * MAX_SPEED;
      fx += (aliX - b.vx) * ALIGNMENT * 1.6;
      fy += (aliY - b.vy) * ALIGNMENT * 1.6;
    }
    if (nCoh > 0) {
      cohX = (cohX / nCoh - b.x);
      cohY = (cohY / nCoh - b.y);
      const d = Math.hypot(cohX, cohY) || 1;
      fx += (cohX / d) * MAX_SPEED * COHESION;
      fy += (cohY / d) * MAX_SPEED * COHESION;
    }
    fx += sepX * SEPARATION * 2600;
    fy += sepY * SEPARATION * 2600;
    // The alarm: scatter away from the pointer, hardest at the centre.
    if (pointer.inside) {
      const dx = b.x - pointer.x;
      const dy = b.y - pointer.y;
      const d = Math.hypot(dx, dy);
      if (d < FLEE_R && d > 0) {
        const panic = Math.pow(1 - d / FLEE_R, 1.2);
        fx += (dx / d) * MAX_FORCE * FLEE * panic;
        fy += (dy / d) * MAX_FORCE * FLEE * panic;
      }
    }
    // Gentle curl so the flock never sits still.
    fx += Math.sin(b.y * 0.011 + t * 0.7) * 150;
    fy += Math.cos(b.x * 0.009 - t * 0.6) * 150;
    // Roost: never stray too far from the middle of the frame.
    const rx = b.x - w / 2;
    const ry = b.y - h / 2;
    const rd = Math.hypot(rx, ry);
    const roam = ROOST * Math.min(w, h);
    if (rd > roam) {
      fx -= (rx / rd) * (rd - roam) * 6;
      fy -= (ry / rd) * (rd - roam) * 6;
    }
    // Soft walls.
    if (b.x < MARGIN) fx += (MARGIN - b.x) * 12;
    if (b.x > w - MARGIN) fx -= (b.x - (w - MARGIN)) * 12;
    if (b.y < MARGIN) fy += (MARGIN - b.y) * 12;
    if (b.y > h - MARGIN) fy -= (b.y - (h - MARGIN)) * 12;
    // Cap the total steering force, integrate, clamp speed.
    const fl = Math.hypot(fx, fy);
    if (fl > MAX_FORCE) {
      fx = (fx / fl) * MAX_FORCE;
      fy = (fy / fl) * MAX_FORCE;
    }
    b.vx += fx * dt;
    b.vy += fy * dt;
    const sp = Math.hypot(b.vx, b.vy) || 1;
    const capped = clamp(sp, MIN_SPEED, MAX_SPEED);
    b.vx = (b.vx / sp) * capped;
    b.vy = (b.vy / sp) * capped;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.tick += dt;
    if (b.tick > 0.024) {
      b.tick = 0;
      b.hist.push({ x: b.x, y: b.y });
      if (b.hist.length > 8) b.hist.shift();
    }
  }
}

function draw(t) {
  ctx.clearRect(0, 0, w, h);
  ctx.lineCap = 'round';
  for (const b of boids) {
    const ang = Math.atan2(b.vy, b.vx);
    // Fading wake.
    if (b.hist.length > 1) {
      ctx.strokeStyle = 'rgba(233, 228, 214, 0.18)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(b.hist[0].x, b.hist[0].y);
      for (let i = 1; i < b.hist.length; i++) ctx.lineTo(b.hist[i].x, b.hist[i].y);
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(ang);
    const s = b.size;
    const flap = 0.72 + 0.34 * Math.sin(b.phase + t * 13);
    const len = 19 * s;
    const wing = 7.5 * s * flap;
    ctx.fillStyle = 'rgba(244, 241, 234, 0.98)';
    ctx.beginPath();
    ctx.moveTo(len, 0);
    ctx.lineTo(-len * 0.7, -wing);
    ctx.lineTo(-len * 0.3, 0);
    ctx.lineTo(-len * 0.7, wing);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

let last = performance.now();
function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;
  const t = now / 1000;
  const steps = Math.max(1, Math.ceil(dt / 0.02));
  const sub = dt / steps;
  for (let i = 0; i < steps; i++) update(sub, t - dt + i * sub);
  draw(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
