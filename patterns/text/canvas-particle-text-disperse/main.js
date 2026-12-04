/**
 * Dust type: the display word is sampled to a lattice of graphite particles held by springs.
 * The pointer is a repulsor — particles inside its radius are pushed out, tint warm while
 * displaced, and spring back when it moves on or leaves. Physics integrates in fixed sub-steps
 * so the swarm behaves the same at any frame rate (including the gate's software rendering).
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'DUST';
const POINT_GAP = 5; // px lattice of the home positions
const MAX_PARTICLES = 3200;
const REPEL_RADIUS = 150; // px reach of the pointer
const REPEL_FORCE = 6000; // px/s^2 at the pointer's centre
const SPRING = 55; // 1/s^2 pull back to the home lattice
const FRICTION = 6; // 1/s velocity damping
const HOT_SPEED = 9; // px/s of travel above which a particle tints warm
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const dispEl = document.querySelector('[data-disp]');
const stateEl = document.querySelector('[data-state]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const PAPER = '#f1ede2';

const inkSprite = document.createElement('canvas');
inkSprite.width = 16;
inkSprite.height = 16;
{
  const g = inkSprite.getContext('2d');
  const grad = g.createRadialGradient(8, 8, 0, 8, 8, 8);
  grad.addColorStop(0, 'rgba(38, 34, 26, 0.95)');
  grad.addColorStop(0.7, 'rgba(38, 34, 26, 0.8)');
  grad.addColorStop(1, 'rgba(38, 34, 26, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 16, 16);
}
const hotSprite = document.createElement('canvas');
hotSprite.width = 20;
hotSprite.height = 20;
{
  const g = hotSprite.getContext('2d');
  const grad = g.createRadialGradient(10, 10, 0, 10, 10, 10);
  grad.addColorStop(0, 'rgba(212, 69, 31, 1)');
  grad.addColorStop(0.55, 'rgba(212, 69, 31, 0.75)');
  grad.addColorStop(1, 'rgba(212, 69, 31, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 20, 20);
}

let particles = [];
let W = 1;
let H = 1;
let wordFont = '';
let wordW = 0;
let wordH = 0;
let mx = -4000;
let my = -4000;
let px = -4000;
let py = -4000;
let pointerIn = false;

function build() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const probe = document.createElement('canvas');
  const pctx = probe.getContext('2d');
  const font100 = "800 100px 'Mona Sans Var', 'Inter Var', sans-serif";
  pctx.font = font100;
  const measured = pctx.measureText(WORD).width;
  const fontSize = Math.min((W * 0.78) / (measured / 100), (H * 0.44) / 1.4, 340);
  wordFont = `800 ${Math.round(fontSize)}px 'Mona Sans Var', 'Inter Var', sans-serif`;
  const off = document.createElement('canvas');
  const og = off.getContext('2d');
  og.font = wordFont;
  wordW = Math.ceil(og.measureText(WORD).width) + 4;
  wordH = Math.ceil(fontSize * 1.4);
  off.width = wordW;
  off.height = wordH;
  og.font = wordFont;
  og.textBaseline = 'middle';
  og.fillStyle = '#fff';
  og.fillText(WORD, 2, wordH / 2);
  const data = og.getImageData(0, 0, wordW, wordH).data;
  const pts = [];
  for (let y = 0; y < wordH; y += POINT_GAP) {
    for (let x = 0; x < wordW; x += POINT_GAP) {
      if (data[(y * wordW + x) * 4 + 3] > 120) pts.push([x, y]);
    }
  }
  const stride = Math.max(1, Math.ceil(pts.length / MAX_PARTICLES));
  particles = [];
  for (let i = 0; i < pts.length; i += stride) {
    particles.push({
      hx: pts[i][0],
      hy: pts[i][1],
      x: pts[i][0],
      y: pts[i][1],
      vx: 0,
      vy: 0,
      phase: Math.random() * Math.PI * 2,
    });
  }
}

hero.addEventListener('pointermove', (event) => {
  const rect = hero.getBoundingClientRect();
  mx = event.clientX - rect.left;
  my = event.clientY - rect.top;
  pointerIn = true;
});
hero.addEventListener('pointerleave', () => {
  pointerIn = false;
  mx = -4000;
  my = -4000;
});

function substep(dt) {
  const follow = 1 - Math.exp(-12 * dt);
  px += (mx - px) * follow;
  py += (my - py) * follow;
  const ox = W / 2 - wordW / 2;
  const oy = H * 0.5 - wordH / 2;
  const lx = px - ox; // pointer in word-box coordinates
  const ly = py - oy;
  const r2 = REPEL_RADIUS * REPEL_RADIUS;
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    let ax = (p.hx - p.x) * SPRING - p.vx * FRICTION;
    let ay = (p.hy - p.y) * SPRING - p.vy * FRICTION;
    const dx = p.x - lx;
    const dy = p.y - ly;
    const d2 = dx * dx + dy * dy;
    if (d2 < r2) {
      const d = Math.sqrt(d2) || 1;
      const f = (1 - d / REPEL_RADIUS) * REPEL_FORCE;
      ax += (dx / d) * f;
      ay += (dy / d) * f;
    }
    p.vx += ax * dt;
    p.vy += ay * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
}

let last = 0;
let acc = 0;
let lastDisp = -1;
let lastState = '';

function frame(nowMs) {
  requestAnimationFrame(frame);
  if (!last) last = nowMs;
  let dt = (nowMs - last) / 1000;
  last = nowMs;
  if (dt > 0.1) dt = 0.1;
  acc += dt;
  const fixed = 1 / 60;
  let steps = 0;
  while (acc >= fixed && steps < 6) {
    substep(fixed);
    acc -= fixed;
    steps += 1;
  }
  if (steps === 6) acc = 0;

  const t = nowMs / 1000;
  const ox = W / 2 - wordW / 2;
  const oy = H * 0.5 - wordH / 2;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  ctx.font = wordFont;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(38, 34, 26, 0.06)';
  ctx.fillText(WORD, ox, oy + wordH / 2);
  if (pointerIn) {
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(38, 34, 26, 0.22)';
    ctx.lineWidth = 1;
    ctx.arc(px, py, REPEL_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
  }
  let displaced = 0;
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    const speed = Math.abs(p.vx) + Math.abs(p.vy);
    const dx = p.x - p.hx;
    const dy = p.y - p.hy;
    const hot = dx * dx + dy * dy > 9 || speed > HOT_SPEED;
    if (hot) displaced += 1;
    const wx = Math.sin(t * 0.9 + p.phase) * 0.7;
    const wy = Math.cos(t * 0.7 + p.phase) * 0.7;
    const X = ox + p.x + wx;
    const Y = oy + p.y + wy;
    if (hot) {
      const heat = Math.min(1, (speed + 20) / 260);
      const s = 5 + heat * 5;
      ctx.globalAlpha = 0.95;
      ctx.drawImage(hotSprite, X - s / 2, Y - s / 2, s, s);
    } else {
      ctx.globalAlpha = 0.92;
      ctx.drawImage(inkSprite, X - 2.6, Y - 2.6, 5.2, 5.2);
    }
  }
  ctx.globalAlpha = 1;
  const pct = Math.round((displaced / particles.length) * 100);
  if (pct !== lastDisp) {
    lastDisp = pct;
    dispEl.textContent = String(pct).padStart(3, '0');
    const state = pct > 4 ? 'scattering' : pct > 0 ? 'drifting' : 'settled';
    if (state !== lastState) {
      lastState = state;
      stateEl.textContent = state;
    }
  }
}

let resizeTimer = 0;
async function start() {
  try {
    await document.fonts.load("800 100px 'Mona Sans Var'");
  } catch (err) {
    // font load is best-effort; the sampling stack still works
  }
  build();
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(build, 220);
  });
  requestAnimationFrame(frame);
}
start();
