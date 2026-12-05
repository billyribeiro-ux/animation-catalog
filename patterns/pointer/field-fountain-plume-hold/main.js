/**
 * Fountain plume. While the pointer is held down a nozzle emits droplets that rocket up,
 * stall under gravity and rain back to the water line, where a few of them splash. The
 * emitter eases toward the pointer and inherits its horizontal motion, so a drag carries
 * and bends the whole plume. Droplets draw as velocity-stretched segments under additive
 * compositing, which is what gives the plume its sheen.
 */

// --- Tunables ---------------------------------------------------------------------------------
const EMISSION = 250; // droplets per second while held
const JET_VY_MIN = 440; // px/s launch speed, slow end
const JET_VY_MAX = 700; // px/s launch speed, fast end
const JET_SPREAD = 170; // px/s of lateral spread
const INHERIT = 0.35; // share of pointer horizontal motion the jet inherits
const GRAVITY = 980; // px/s^2
const AIR_DRAG = 0.12; // share of velocity lost per second
const DROPLET_LIFE = 2.3; // seconds a droplet lives if it never lands
const GROUND_YF = 0.82; // water line as a fraction of the viewport
const MAX_DROPS = 620;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stateEl = document.querySelector('[data-state]');
const jetsEl = document.querySelector('[data-jets]');
const apexEl = document.querySelector('[data-apex]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let groundY = 0;
const bg = document.createElement('canvas');
const bgCtx = bg.getContext('2d');
const drops = [];

let pressed = false;
let ex = 0;
let ey = 0;
let tx = 0;
let ty = 0;
let emitAcc = 0;
let holdT = 0;
let apexY = 0;
let pointerVx = 0;
let lastPX = 0;
let lastPT = -1;
let lastState = '';
let lastJets = -1;
let lastApex = -1;

function paintBackground() {
  bg.width = Math.round(W * DPR);
  bg.height = Math.round(H * DPR);
  const g = bgCtx;
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0a1420');
  sky.addColorStop(0.65, '#0b1725');
  sky.addColorStop(1, '#060d15');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  const halo = g.createRadialGradient(W * 0.5, H * 0.2, 20, W * 0.5, H * 0.2, W * 0.5);
  halo.addColorStop(0, 'rgba(96, 158, 205, 0.12)');
  halo.addColorStop(1, 'rgba(96, 158, 205, 0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#0d1a28';
  g.fillRect(0, groundY, W, H - groundY);
  g.strokeStyle = 'rgba(140, 200, 230, 0.3)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(0, groundY + 0.5);
  g.lineTo(W, groundY + 0.5);
  g.stroke();
  g.strokeStyle = 'rgba(140, 200, 230, 0.08)';
  for (let i = 0; i < 7; i++) {
    const y = groundY + 12 + i * 14;
    g.beginPath();
    g.moveTo(W * (0.1 + i * 0.06), y);
    g.lineTo(W * (0.4 + i * 0.08), y);
    g.stroke();
  }
}

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  groundY = H * GROUND_YF;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  paintBackground();
}

stage.addEventListener('pointerdown', (e) => {
  const r = stage.getBoundingClientRect();
  tx = e.clientX - r.left;
  ty = e.clientY - r.top;
  ex = tx;
  ey = ty;
  pressed = true;
  holdT = 0;
  apexY = H;
  lastPX = tx;
  lastPT = e.timeStamp;
});
stage.addEventListener('pointermove', (e) => {
  const r = stage.getBoundingClientRect();
  const x = e.clientX - r.left;
  const y = e.clientY - r.top;
  if (pressed) {
    const dt = Math.max(6, e.timeStamp - lastPT);
    pointerVx += (((x - lastPX) / dt) * 1000 - pointerVx) * 0.4;
    tx = x;
    ty = y;
  }
  lastPX = x;
  lastPT = e.timeStamp;
});
const release = () => {
  pressed = false;
  pointerVx = 0;
};
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);
stage.addEventListener('pointerleave', release);

window.addEventListener('resize', layout);
layout();

function step(dt) {
  if (pressed) {
    holdT += dt;
    const k = Math.min(1, dt * 18);
    ex += (tx - ex) * k;
    ey += (ty - ey) * k;
    emitAcc += EMISSION * dt;
    while (emitAcc >= 1 && drops.length < MAX_DROPS) {
      emitAcc -= 1;
      drops.push({
        x: ex + (Math.random() - 0.5) * 8,
        y: ey,
        vx: (Math.random() - 0.5) * JET_SPREAD + pointerVx * INHERIT,
        vy: -(JET_VY_MIN + Math.random() * (JET_VY_MAX - JET_VY_MIN)),
        age: 0,
        life: DROPLET_LIFE * (0.75 + Math.random() * 0.5),
        w: 1 + Math.random() * 1.5,
        splash: false,
      });
    }
  } else {
    emitAcc = 0;
  }
  const drag = Math.exp(-AIR_DRAG * dt);
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.age += dt;
    d.vy += GRAVITY * dt;
    d.vx *= drag;
    d.vy *= drag;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    if (!d.splash && d.y < apexY) apexY = d.y;
    const landed = d.y >= groundY;
    if (landed && !d.splash && drops.length < MAX_DROPS && Math.random() < 0.5) {
      drops.push({
        x: d.x,
        y: groundY - 2,
        vx: (Math.random() - 0.5) * 170,
        vy: -(40 + Math.random() * 130),
        age: 0,
        life: 0.35 + Math.random() * 0.25,
        w: 1,
        splash: true,
      });
    }
    if (d.age > d.life || (landed && d.splash) || d.x < -30 || d.x > W + 30) drops.splice(i, 1);
  }
}

function render(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(bg, 0, 0, W, H);

  // the pool glows where the plume comes down
  const heat = pressed ? 1 : Math.max(0, 1 - drops.length / 220);
  const pool = ctx.createRadialGradient(ex, groundY, 4, ex, groundY, 190);
  pool.addColorStop(0, `rgba(110, 200, 240, ${0.2 * heat + 0.04})`);
  pool.addColorStop(1, 'rgba(110, 200, 240, 0)');
  ctx.fillStyle = pool;
  ctx.fillRect(ex - 200, groundY - 190, 400, 200);

  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const d of drops) {
    const lifeLeft = 1 - d.age / d.life;
    const a = d.splash ? lifeLeft * 0.7 : Math.min(1, lifeLeft * 2.4) * 0.8;
    ctx.strokeStyle = `rgba(186, 228, 255, ${a})`;
    ctx.lineWidth = d.w;
    ctx.beginPath();
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - d.vx * 0.022, d.y - d.vy * 0.022);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';

  if (pressed || drops.length > 40) {
    const alpha = pressed ? 1 : 0.4;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = 'rgba(220, 240, 255, 0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ex, ey, 11, 0, Math.PI * 2);
    ctx.stroke();
    if (pressed) {
      ctx.strokeStyle = '#7fd4ff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(ex, ey, 11, -Math.PI / 2, -Math.PI / 2 + (holdT % 1.6) * (Math.PI * 2 / 1.6));
      ctx.stroke();
    }
    ctx.fillStyle = '#dfe9f2';
    ctx.beginPath();
    ctx.arc(ex, ey, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt);
  render(now / 1000);

  const state = pressed ? 'PRESSURISED' : drops.length > 40 ? 'SETTLING' : 'IDLE';
  if (state !== lastState) {
    stateEl.textContent = state;
    stateEl.classList.toggle('live', state !== 'IDLE');
    lastState = state;
  }
  const jets = Math.min(999, drops.filter((d) => !d.splash).length);
  if (jets !== lastJets) {
    jetsEl.textContent = String(jets).padStart(3, '0');
    lastJets = jets;
  }
  const apexM = pressed && apexY < H ? ((groundY - apexY) / 240).toFixed(1) : null;
  if (apexM !== null && apexM !== lastApex) {
    apexEl.textContent = `${apexM} m`;
    lastApex = apexM;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
