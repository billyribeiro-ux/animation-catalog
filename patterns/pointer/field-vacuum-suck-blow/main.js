/**
 * Vacuum suck / blow. The pointer is a dust nozzle: inside the intake radius every particle
 * feels an inward pull plus a tangential swirl, so the cloud spirals in and is swallowed at
 * the core (swallowed particles re-enter on the rim, keeping the count constant). A click
 * fires a gust — an outward impulse over a wider radius, with streaks and a shock ring —
 * after which the vacuum reels everything back in.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 950; // dust particles
const VACUUM_RADIUS = 240; // px of the intake
const INHALE = 780; // inward pull, px/s^2 at the rim of the core
const SWIRL = 640; // tangential swirl, px/s^2
const CORE = 16; // px, particles inside this are swallowed and recycled to the rim
const GUST_POWER = 460; // outward impulse, px/s
const GUST_RADIUS = 620; // px reached by the gust
const GUST_TIME = 1.2; // s the nozzle reads as "gust"
const MAX_SPEED = 560; // px/s
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const modeOut = document.querySelector('[data-mode]');
const intakeOut = document.querySelector('[data-intake]');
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

const pointer = { x: w * 0.5, y: h * 0.5, inside: false, insideK: 0 };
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
const dust = [];
for (let i = 0; i < COUNT; i++) {
  dust.push({
    x: Math.random() * w,
    y: Math.random() * h,
    vx: rand(-12, 12),
    vy: rand(-12, 12),
    s: rand(1.5, 3.2),
    al: rand(0.45, 0.95),
    tw: rand(1.5, 4.5),
    hot: 0,
  });
}

let gustAt = -10;
const streaks = [];
const rings = [];
stage.addEventListener('pointerdown', (e) => {
  const r = stage.getBoundingClientRect();
  const gx = e.clientX - r.left;
  const gy = e.clientY - r.top;
  gustAt = performance.now() / 1000;
  for (const p of dust) {
    const dx = p.x - gx;
    const dy = p.y - gy;
    const d = Math.hypot(dx, dy);
    if (d < GUST_RADIUS && d > 0) {
      const imp = GUST_POWER * (1 - d / GUST_RADIUS) * rand(0.7, 1.3);
      p.vx += (dx / d) * imp;
      p.vy += (dy / d) * imp;
    }
  }
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * Math.PI * 2;
    streaks.push({ x: gx + Math.cos(a) * 30, y: gy + Math.sin(a) * 30, a, len: rand(40, 130), life: rand(0.5, 0.9) });
  }
  rings.push({ x: gx, y: gy, r: 12 });
});

function recycle(p, x, y) {
  const a = Math.random() * Math.PI * 2;
  const d = VACUUM_RADIUS * rand(1.5, 2.4);
  p.x = x + Math.cos(a) * d;
  p.y = y + Math.sin(a) * d;
  const tx = -Math.sin(a);
  const ty = Math.cos(a);
  p.vx = tx * 120 - Math.cos(a) * 60;
  p.vy = ty * 120 - Math.sin(a) * 60;
}

function update(dt, t) {
  pointer.insideK += ((pointer.inside ? 1 : 0) - pointer.insideK) * Math.min(1, dt * 8);
  const gusting = t - gustAt < GUST_TIME;
  for (const p of dust) {
    p.hot = Math.max(0, p.hot - 2.4 * dt);
    // Ambient curl so the dust never fully settles.
    p.vx += (Math.sin(p.y * 0.006 + t * 0.35) * 26 + Math.cos(p.x * 0.004 - t * 0.22) * 14) * dt;
    p.vy += (Math.cos(p.x * 0.005 + t * 0.3) * 26 + Math.sin(p.y * 0.006 + t * 0.27) * 14) * dt;
    // Intake.
    if (pointer.inside && pointer.insideK > 0.02) {
      const dx = pointer.x - p.x;
      const dy = pointer.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < VACUUM_RADIUS && d > 0) {
        const fall = 1 - d / VACUUM_RADIUS;
        if (fall > p.hot) p.hot = fall;
        p.vx += (dx / d) * INHALE * fall * dt;
        p.vy += (dy / d) * INHALE * fall * dt;
        p.vx += (-dy / d) * SWIRL * fall * dt;
        p.vy += (dx / d) * SWIRL * fall * dt;
        if (d < 90) {
          const damp = Math.max(0, 1 - (3.4 * (1 - d / 90) + 0.4) * dt);
          p.vx *= damp;
          p.vy *= damp;
        }
        if (d < CORE) recycle(p, pointer.x, pointer.y);
      }
    }
    const damp = Math.max(0, 1 - 0.55 * dt);
    p.vx *= damp;
    p.vy *= damp;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > MAX_SPEED) {
      p.vx = (p.vx / sp) * MAX_SPEED;
      p.vy = (p.vy / sp) * MAX_SPEED;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.x < -10) p.x = w + 10;
    if (p.x > w + 10) p.x = -10;
    if (p.y < -10) p.y = h + 10;
    if (p.y > h + 10) p.y = -10;
  }
  for (let i = streaks.length - 1; i >= 0; i--) {
    const s = streaks[i];
    s.life -= dt;
    s.x += Math.cos(s.a) * 520 * dt;
    s.y += Math.sin(s.a) * 520 * dt;
    if (s.life <= 0) streaks.splice(i, 1);
  }
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i];
    r.r += 1400 * dt;
    if (r.r > 500) rings.splice(i, 1);
  }
  return gusting;
}

function draw(t, gusting) {
  ctx.clearRect(0, 0, w, h);
  // Dust: motes caught in the intake glow hot and grow.
  ctx.fillStyle = '#ffe0b0';
  for (const p of dust) {
    const tw = 0.55 + 0.45 * Math.sin(t * p.tw);
    ctx.globalAlpha = Math.min(1, p.al * tw + p.hot * 0.8);
    const size = p.s + p.hot * 1.6;
    ctx.fillRect(p.x, p.y, size, size);
  }
  ctx.globalAlpha = 1;

  // Nozzle: glow, rotating intake arcs, a ring reticle.
  const k = pointer.insideK;
  if (k > 0.02) {
    const { x, y } = pointer;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 130);
    g.addColorStop(0, gusting ? 'rgba(255, 120, 60, 0.22)' : 'rgba(255, 178, 77, 0.16)');
    g.addColorStop(1, 'rgba(255, 178, 77, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 130, y - 130, 260, 260);
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = 'rgba(255, 214, 160, 0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(t * 0.9);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(32, 0);
      ctx.lineTo(40, 0);
      ctx.stroke();
    }
    ctx.restore();
    if (!gusting) {
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = 'rgba(255, 178, 77, 0.3)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 2; i++) {
        const rr = 62 + i * 36;
        ctx.setLineDash([26, 34]);
        ctx.beginPath();
        ctx.arc(0, 0, rr, t * (i ? -2.1 : 2.6), t * (i ? -2.1 : 2.6) + Math.PI * 1.4);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Gust streaks and shock ring.
  ctx.strokeStyle = 'rgba(255, 205, 140, 0.9)';
  ctx.lineWidth = 2;
  for (const s of streaks) {
    ctx.globalAlpha = Math.max(0, s.life);
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x + Math.cos(s.a) * s.len * s.life, s.y + Math.sin(s.a) * s.len * s.life);
    ctx.stroke();
  }
  for (const r of rings) {
    ctx.globalAlpha = Math.max(0, 0.5 * (1 - r.r / 500));
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

let last = performance.now();
let readoutAt = 0;
function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;
  const t = now / 1000;
  const steps = Math.max(1, Math.ceil(dt / 0.016));
  const sub = dt / steps;
  let gusting = false;
  for (let i = 0; i < steps; i++) gusting = update(sub, t - dt + i * sub);
  draw(t, gusting);
  if (now - readoutAt > 120) {
    readoutAt = now;
    modeOut.textContent = gusting ? 'gust' : 'inhale';
    const base = pointer.inside ? 2.3 + Math.sin(t * 3) * 0.7 : 0;
    intakeOut.textContent = (gusting ? base * 3.4 : base).toFixed(1) + ' m³/s';
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
