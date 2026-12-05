/**
 * Liquid slosh driven by pointer acceleration.
 *
 * The tumbler spring-follows the cursor. The spring's acceleration both tilts the glass and
 * bends the rest line of a one-dimensional wave tank across the surface, so the pour tips,
 * rings with travelling waves and settles only when damping wins.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW_K = 60; // stiffness pulling the glass toward the pointer
const FOLLOW_C = 9.5; // damping of the glass follow spring
const TILT_GAIN = 0.0022; // px of end slope per px/s^2 of glass acceleration
const TILT_MAX = 26; // max end slope of the rest line, px
const TILT_SMOOTH = 7; // how fast the tilt target is chased (1/s)
const TENSION = 26; // restoring pull of each column toward the tilted rest
const RIPPLE = 130; // neighbour coupling, sets the wave speed
const DAMP = 0.85; // wave damping (1/s)
const COLS = 44; // columns in the wave tank
const GLASS_W = 250; // outer width at the rim, px
const GLASS_H = 400; // glass height, px
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');
const energyEl = document.querySelector('[data-energy]');
const energyFill = document.querySelector('[data-energy-fill]');
const tiltEl = document.querySelector('[data-tilt]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let w = 1;
let h = 1;

// Geometry of the tumbler, in local coordinates centred on the glass.
const halfTop = GLASS_W / 2 - 6;
const halfBot = GLASS_W / 2 - 30;
const TOP_Y = -GLASS_H / 2 + 4;
const BOT_Y = GLASS_H / 2 - 6;
const FILL = 0.34; // fill level, as a share of the height below the rim
const LEVEL_Y = TOP_Y + (BOT_Y - TOP_Y) * FILL;
const HALF_L = halfTop + (halfBot - halfTop) * FILL;
const CORNER = 26;

// Wave tank state.
const hgt = new Float32Array(COLS);
const vel = new Float32Array(COLS);
let tilt = 0;
let energy = 0;

// Follow state.
let gx = 0;
let gy = 0;
let vxg = 0;
let vyg = 0;
let tx = 0;
let ty = 0;
let pointerSeen = false;

const bubbles = [];

const shadow = document.createElement('canvas');
shadow.width = 256;
shadow.height = 256;
{
  const sctx = shadow.getContext('2d');
  const grad = sctx.createRadialGradient(128, 128, 6, 128, 128, 124);
  grad.addColorStop(0, 'rgba(6, 4, 2, 0.9)');
  grad.addColorStop(1, 'rgba(6, 4, 2, 0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 256, 256);
}

let liquidGrad = null;
let glassGrad = null;
function buildGradients() {
  liquidGrad = ctx.createLinearGradient(0, LEVEL_Y - 40, 0, BOT_Y);
  liquidGrad.addColorStop(0, '#f2b350');
  liquidGrad.addColorStop(0.45, '#c47018');
  liquidGrad.addColorStop(1, '#6e3007');
  glassGrad = ctx.createLinearGradient(-GLASS_W / 2, 0, GLASS_W / 2, 0);
  glassGrad.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
  glassGrad.addColorStop(0.18, 'rgba(255, 255, 255, 0.04)');
  glassGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.1)');
  glassGrad.addColorStop(0.85, 'rgba(255, 255, 255, 0.03)');
  glassGrad.addColorStop(1, 'rgba(255, 255, 255, 0.14)');
}
buildGradients();

function resize() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!pointerSeen) {
    tx = w * 0.62;
    ty = h * 0.46;
    gx = tx;
    gy = ty;
  }
}
new ResizeObserver(resize).observe(hero);
resize();

window.addEventListener('pointermove', (event) => {
  pointerSeen = true;
  tx = event.clientX;
  ty = event.clientY;
});

function traceGlass(inset) {
  const ht = halfTop - inset;
  const hb = halfBot - inset;
  ctx.beginPath();
  ctx.moveTo(-ht, TOP_Y + inset);
  ctx.lineTo(-hb, BOT_Y - CORNER);
  ctx.quadraticCurveTo(-hb, BOT_Y, -hb + CORNER, BOT_Y);
  ctx.lineTo(hb - CORNER, BOT_Y);
  ctx.quadraticCurveTo(hb, BOT_Y, hb, BOT_Y - CORNER);
  ctx.lineTo(ht, TOP_Y + inset);
  ctx.closePath();
}

function traceLiquid() {
  ctx.beginPath();
  for (let i = 0; i < COLS; i++) {
    const x = -HALF_L + (i / (COLS - 1)) * HALF_L * 2;
    const y = LEVEL_Y - hgt[i];
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.lineTo(halfBot, BOT_Y - CORNER);
  ctx.quadraticCurveTo(halfBot, BOT_Y, halfBot - CORNER, BOT_Y);
  ctx.lineTo(-halfBot + CORNER, BOT_Y);
  ctx.quadraticCurveTo(-halfBot, BOT_Y, -halfBot, BOT_Y - CORNER);
  ctx.closePath();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;

  // The glass chases the pointer on a spring; the spring force is its acceleration.
  const ax = (tx - gx) * FOLLOW_K - vxg * FOLLOW_C;
  const ay = (ty - gy) * FOLLOW_K - vyg * FOLLOW_C;
  vxg += ax * dt;
  vyg += ay * dt;
  gx += vxg * dt;
  gy += vyg * dt;
  const mX = GLASS_W / 2 + 16;
  gx = Math.max(mX, Math.min(w - mX, gx));
  gy = Math.max(GLASS_H / 2 + 40, Math.min(h - GLASS_H / 2 - 46, gy));

  // Acceleration bends the surface's rest line, opposite the pull.
  const tiltTarget = Math.max(-TILT_MAX, Math.min(TILT_MAX, -ax * TILT_GAIN));
  tilt += (tiltTarget - tilt) * Math.min(1, dt * TILT_SMOOTH);

  // Wave tank: two substeps of half dt for stability.
  for (let step = 0; step < 2; step++) {
    const hh = dt / 2;
    for (let i = 0; i < COLS; i++) {
      const rest = tilt * ((i / (COLS - 1)) * 2 - 1);
      let lap;
      if (i === 0) lap = 2 * (hgt[1] - hgt[0]);
      else if (i === COLS - 1) lap = 2 * (hgt[COLS - 2] - hgt[COLS - 1]);
      else lap = hgt[i - 1] + hgt[i + 1] - 2 * hgt[i];
      vel[i] += (lap * RIPPLE + (rest - hgt[i]) * TENSION - vel[i] * DAMP) * hh;
    }
    for (let i = 0; i < COLS; i++) hgt[i] += vel[i] * hh;
  }
  hgt[COLS >> 1] += Math.sin(now * 0.0019) * 1.2 * dt; // faint idle breathing

  let sum = 0;
  for (let i = 0; i < COLS; i++) sum += Math.abs(vel[i]);
  energy += (Math.min(1, sum / 42) - energy) * Math.min(1, dt * 5);

  if (energy > 0.12 && bubbles.length < 16 && Math.random() < dt * energy * 9) {
    bubbles.push({
      x: (Math.random() * 2 - 1) * HALF_L * 0.75,
      y: BOT_Y - 10,
      r: 1 + Math.random() * 2.2,
      sp: 30 + Math.random() * 42,
      ph: Math.random() * 6.28,
    });
  }
  for (let i = bubbles.length - 1; i >= 0; i--) {
    const b = bubbles[i];
    b.y -= b.sp * dt;
    b.x += Math.sin(now * 0.003 + b.ph) * 8 * dt;
    if (b.y < LEVEL_Y - 6) bubbles.splice(i, 1);
  }

  ctx.clearRect(0, 0, w, h);
  const groundY = gy + GLASS_H / 2 + 24;
  const speedFactor = Math.min(1, Math.hypot(vxg, vyg) / 700);
  ctx.globalAlpha = 0.32 + speedFactor * 0.2;
  ctx.drawImage(shadow, gx - 175, groundY - 36, 350, 72);
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(tilt * 0.0042);

  traceGlass(0);
  ctx.fillStyle = glassGrad;
  ctx.fill();

  traceLiquid();
  ctx.fillStyle = liquidGrad;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(255, 232, 190, 0.5)';
  ctx.lineWidth = 1;
  for (const b of bubbles) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  ctx.beginPath();
  for (let i = 0; i < COLS; i++) {
    const x = -HALF_L + (i / (COLS - 1)) * HALF_L * 2;
    const y = LEVEL_Y - hgt[i];
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = 'rgba(255, 226, 170, 0.28)';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 240, 210, 0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.save();
  traceGlass(3);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.13)';
  ctx.fillRect(-halfTop * 0.66, TOP_Y + 14, 9, GLASS_H - 64);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.fillRect(halfTop * 0.5, TOP_Y + 14, 5, GLASS_H - 64);
  ctx.restore();

  traceGlass(0);
  ctx.strokeStyle = 'rgba(244, 230, 205, 0.6)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, TOP_Y + 2, halfTop, 9, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(244, 230, 205, 0.5)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.restore();

  energyEl.textContent = `${Math.round(energy * 100)}%`;
  energyFill.style.transform = `scaleX(${energy.toFixed(3)})`;
  tiltEl.textContent = `${((tilt / TILT_MAX) * 6).toFixed(1)}°`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
