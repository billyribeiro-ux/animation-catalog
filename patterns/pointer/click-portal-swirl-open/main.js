/**
 * Portal swirl. A click tears open a glowing ring of dust at the click point: a pool of
 * particles orbits with differential rotation (inner rings spin faster, which reads as a
 * swirl), part of the pool streams in from far outside, and a hot rim with a dark void sits
 * in the middle. The portal stays anchored until a second click folds it shut, flinging the
 * dust outward. Glow sprites are pre-rendered once and blitted per particle.
 */

// --- Tunables ---------------------------------------------------------------------------------
const R_MAX = 165;    // px radius of the open portal, scaled to the stage
const OPEN = 1.1;     // seconds to tear open
const CLOSE = 0.7;    // seconds to fold shut
const POOL = 1400;    // swirl particles
const INFALL = 0.35;  // share of the pool streaming in from far outside
const SPIN = 1.15;    // base angular speed in rad/s at mid radius
const TIGHT = 0.9;    // vertical squash of the swirl
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readout = document.querySelector('[data-gate]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let scale = 1;
let portal = null;

const stars = [];
const motes = [];
let glowGold;
let glowViolet;
let glowBlue;
let glowWide;
let voidDisc;

function makeGlow(size, stops) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, col] of stops) grad.addColorStop(at, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function buildStage() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.min(W, H) / 760;
  stars.length = 0;
  for (let i = 0; i < 150; i++) {
    stars.push({ x: Math.random() * W, y: Math.random() * H, r: 0.4 + Math.random() * 1.1, ph: Math.random() * 7, sp: 0.5 + Math.random() * 1.8 });
  }
  motes.length = 0;
  for (let i = 0; i < 70; i++) {
    motes.push({ x: Math.random() * W, y: Math.random() * H, vx: Math.random() * 7 - 3.5, vy: Math.random() * 5 - 2.5, a: 0.06 + Math.random() * 0.14 });
  }
}

// The particle pool is allocated once and reused for every portal.
const pool = [];
for (let i = 0; i < POOL; i++) {
  pool.push({
    ang: 0, rad: 0, tw: Math.random() * 7, size: 3 + Math.random() * 6,
    infl: false, fall: 0, fallDur: 1.4 + Math.random() * 1.0,
    fx: 0, fy: 0, fvx: 0, fvy: 0, fa: 1,
  });
}

function seedPool() {
  for (const p of pool) {
    p.ang = Math.random() * Math.PI * 2;
    p.infl = Math.random() < INFALL;
    p.fall = p.infl ? Math.random() : 1;
    p.rad = 0.5 + Math.random() * 0.68;
    p.fa = 1;
  }
}

hero.addEventListener('click', (event) => {
  const box = hero.getBoundingClientRect();
  const x = Math.min(Math.max(event.clientX - box.left, 130), W - 130);
  const y = Math.min(Math.max(event.clientY - box.top, 120), H - 120);
  if (!portal) {
    portal = { x, y, mode: 'opening', t: 0, R: 0 };
    seedPool();
    readout.textContent = 'open';
  } else if (portal.mode !== 'closing') {
    portal.mode = 'closing';
    portal.t = 0;
    const rx = R_MAX * scale;
    for (const p of pool) {
      const px = portal.x + Math.cos(p.ang) * p.rad * rx;
      const py = portal.y + Math.sin(p.ang) * p.rad * rx * TIGHT;
      const dx = px - portal.x;
      const dy = py - portal.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      const fling = 170 + Math.random() * 300;
      p.fx = px;
      p.fy = py;
      p.fvx = (dx / len) * fling - (dy / len) * 130;
      p.fvy = (dy / len) * fling + (dx / len) * 130;
    }
    readout.textContent = 'sealed';
  }
});

function update(dt) {
  for (const m of motes) {
    m.x = (m.x + m.vx * dt + W) % W;
    m.y = (m.y + m.vy * dt + H) % H;
  }
  if (!portal) return;
  portal.t += dt;
  const base = R_MAX * scale;
  if (portal.mode === 'opening') {
    const u = Math.min(1, portal.t / OPEN);
    const c1 = 1.70158;
    const c3 = c1 + 1;
    portal.R = base * (1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2));
    if (u >= 1) portal.mode = 'open';
  } else if (portal.mode === 'open') {
    portal.R = base * (1 + 0.02 * Math.sin(portal.t * 2.1));
  } else {
    const u = Math.min(1, portal.t / CLOSE);
    const ease = u * u * u;
    portal.R = base * (1 - ease);
    for (const p of pool) {
      p.fx += p.fvx * dt;
      p.fy += p.fvy * dt;
      p.fa = Math.max(0, 1 - u * 1.15);
    }
    if (u >= 1) portal = null;
    return;
  }
  // Swirl kinematics live in update so render stays a pure function of state.
  const spin = SPIN * dt;
  for (const p of pool) {
    if (p.infl) {
      p.fall += dt / p.fallDur;
      if (p.fall >= 1) p.fall = 0;
      const f = p.fall * p.fall;
      p.ang += spin * (2.4 / (0.3 + (2.2 - 1.78 * f)));
    } else {
      const rad = p.rad + 0.03 * Math.sin(portal.t * 1.7 + p.tw);
      p.ang -= spin * (0.35 + 1.1 / (rad + 0.25));
    }
  }
}

function spriteFor(p) {
  if (p.rad < 0.72) return glowGold;
  if (p.rad < 0.95) return glowViolet;
  return glowBlue;
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#050308';
  ctx.fillRect(0, 0, W, H);

  for (const st of stars) {
    ctx.globalAlpha = 0.3 + 0.4 * Math.abs(Math.sin(st.ph + t * st.sp));
    ctx.fillStyle = '#cfd4e8';
    ctx.beginPath();
    ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const m of motes) {
    ctx.globalAlpha = m.a;
    ctx.fillStyle = '#b48cff';
    ctx.fillRect(m.x, m.y, 1.5, 1.5);
  }
  ctx.globalAlpha = 1;

  if (!portal) return;
  const { x, y, R } = portal;

  ctx.globalAlpha = 0.5;
  const wide = R * 3.4;
  ctx.drawImage(glowWide, x - wide / 2, y - wide / 2, wide, wide);

  if (portal.mode === 'closing') {
    for (const p of pool) {
      if (p.fa <= 0) continue;
      const s = p.size * 1.6 * scale;
      ctx.globalAlpha = p.fa * 0.75;
      ctx.drawImage(glowViolet, p.fx - s / 2, p.fy - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
    return;
  }

  const hot = portal.mode === 'opening' ? Math.min(1, portal.t / (OPEN * 0.6)) : 1;

  // Rim: layered strokes plus two hot arcs rotating at different speeds.
  ctx.globalAlpha = 0.16 * hot;
  ctx.lineWidth = 13 * scale;
  ctx.strokeStyle = '#c9a2ff';
  ctx.beginPath();
  ctx.arc(x, y, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.45 * hot;
  ctx.lineWidth = 5 * scale;
  ctx.strokeStyle = '#b48cff';
  ctx.beginPath();
  ctx.arc(x, y, R * 0.99, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.95 * hot;
  ctx.lineWidth = 2 * scale;
  ctx.strokeStyle = '#ffe9c4';
  ctx.beginPath();
  ctx.arc(x, y, R * 0.985, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.85 * hot;
  ctx.lineWidth = 3 * scale;
  ctx.strokeStyle = '#fff4dd';
  ctx.beginPath();
  ctx.arc(x, y, R * 0.985, t * 2.2, t * 2.2 + 1.15);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, R * 0.985, t * 2.2 + Math.PI, t * 2.2 + Math.PI + 0.7);
  ctx.stroke();

  // Dark void in the throat of the gate.
  const vd = R * 1.7;
  ctx.globalAlpha = 0.92 * hot;
  ctx.drawImage(voidDisc, x - vd / 2, y - vd / 2, vd, vd);

  // Swirl: orbiters hold a radius, infallers spiral in and respawn at the rim.
  for (const p of pool) {
    let rad;
    if (p.infl) {
      const f = p.fall * p.fall;
      rad = 2.2 - 1.78 * f;
    } else {
      rad = p.rad + 0.03 * Math.sin(portal.t * 1.7 + p.tw);
    }
    const px = x + Math.cos(p.ang) * rad * R;
    const py = y + Math.sin(p.ang) * rad * R * TIGHT;
    const s = p.size * 1.15 * scale * (p.infl ? 0.8 : 1);
    const depth = Math.max(0, Math.min(1, (rad - 0.3) * 2.2));
    ctx.globalAlpha = (0.3 + 0.6 * depth) * hot * (0.65 + 0.35 * Math.sin(p.tw + t * 3));
    ctx.drawImage(spriteFor(p), px - s / 2, py - s / 2, s, s);
  }
  ctx.globalAlpha = 1;
}

glowGold = makeGlow(48, [[0, 'rgba(255,226,168,1)'], [0.45, 'rgba(255,196,110,0.5)'], [1, 'rgba(255,180,90,0)']]);
glowViolet = makeGlow(48, [[0, 'rgba(214,186,255,1)'], [0.45, 'rgba(178,140,255,0.5)'], [1, 'rgba(150,110,255,0)']]);
glowBlue = makeGlow(48, [[0, 'rgba(178,204,255,1)'], [0.45, 'rgba(122,166,255,0.5)'], [1, 'rgba(90,140,255,0)']]);
glowWide = makeGlow(512, [[0, 'rgba(150,110,255,0.30)'], [0.4, 'rgba(110,80,220,0.12)'], [1, 'rgba(80,60,200,0)']]);
voidDisc = makeGlow(256, [[0, 'rgba(4,2,9,1)'], [0.62, 'rgba(4,2,9,1)'], [0.82, 'rgba(8,4,14,0.45)'], [1, 'rgba(8,4,14,0)']]);
buildStage();
render(0);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  update(dt);
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', buildStage);
