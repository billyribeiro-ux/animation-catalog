/**
 * A 22-degree ice halo over a snowfield. The halo is a stack of ring strokes with a warm
 * inner edge and a cool outer tinge around the sun; two sundogs — elongated bright patches
 * with red-inner, blue-outer fringes — ride the halo, sliding slowly along the ring with
 * the cloud while flaring on their own clocks. Cirrus streaks drift and snow sparkles below.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SUN_R = 0.075;      // sun disc radius, share of the viewport min side
const HALO_R = 0.34;      // halo radius, share of the viewport min side
const CIRRUS_COUNT = 9;
const DRIFT = 1;          // cirrus drift speed multiplier
const FLARE_SPEED = 2.6;  // rad/s of the sundog flare clock
const SPARK_COUNT = 46;
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readoutEl = document.querySelector('[data-readout]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let seed = 55121;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

function makeGlow(rgb) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, `rgba(${rgb},1)`);
  grad.addColorStop(0.3, `rgba(${rgb},0.4)`);
  grad.addColorStop(0.65, `rgba(${rgb},0.1)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return c;
}
function makePillar() {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 320;
  const g = c.getContext('2d');
  const hz = g.createLinearGradient(0, 0, 32, 0);
  hz.addColorStop(0, 'rgba(255,216,166,0)');
  hz.addColorStop(0.5, 'rgba(255,216,166,0.9)');
  hz.addColorStop(1, 'rgba(255,216,166,0)');
  g.fillStyle = hz;
  g.fillRect(0, 0, 32, 320);
  const v = g.createLinearGradient(0, 0, 0, 320);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(0.45, 'rgba(0,0,0,1)');
  v.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = v;
  g.fillRect(0, 0, 32, 320);
  return c;
}
const GLOW_SUN = makeGlow('255,240,208');
const GLOW_BEAD = makeGlow('255,253,246');
const PILLAR = makePillar();

const CIRRUS = [];
for (let i = 0; i < CIRRUS_COUNT; i++) {
  CIRRUS.push({
    u: rnd(),
    len: 0.22 + 0.28 * rnd(),
    y0: 0.06 + 0.62 * rnd(),
    amp1: 5 + 13 * rnd(), f1: 0.008 + 0.008 * rnd(), p1: rnd() * TAU,
    amp2: 3 + 7 * rnd(), f2: 0.02 + 0.012 * rnd(), p2: rnd() * TAU,
    w: 9 + 24 * rnd(), a: 0.08 + 0.09 * rnd(), sp: 0.03 + 0.045 * rnd(),
  });
}
const SPARKS = [];
for (let i = 0; i < SPARK_COUNT; i++) {
  SPARKS.push({ x: rnd(), y: 0.875 + 0.11 * rnd(), s: 1 + 1.6 * rnd(), ph: rnd() * TAU, sp: 1 + 2.4 * rnd() });
}

let width = 1;
let height = 1;
let HR = 10;
let discR = 4;
const sun = { x: 0, y: 0 };
let skyGrad = null;
let groundGrad = null;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const m = Math.min(width, height);
  HR = m * HALO_R;
  discR = m * SUN_R;
  sun.x = width * 0.62;
  sun.y = height * 0.38;
  skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, '#9fc2dd');
  skyGrad.addColorStop(0.55, '#c9ddea');
  skyGrad.addColorStop(0.8, '#e9f0f3');
  skyGrad.addColorStop(1, '#f6f9fa');
  groundGrad = ctx.createLinearGradient(0, height * 0.82, 0, height);
  groundGrad.addColorStop(0, '#f8fbfd');
  groundGrad.addColorStop(1, '#dde8f0');
}

function ring(r, lw, a, color) {
  ctx.globalAlpha = a;
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.arc(sun.x, sun.y, r, 0, TAU);
  ctx.stroke();
}

function drawCirrus(st, wall, yShift) {
  const x0 = (((st.u + wall * st.sp * DRIFT) % 1.9) - 0.45) * width;
  const L = st.len * width;
  ctx.beginPath();
  for (let x = 0; x <= L; x += 24) {
    const y = st.y0 * height * 0.72 + Math.sin(x * st.f1 + st.p1 + wall * 0.4) * st.amp1 + Math.sin(x * st.f2 + st.p2) * st.amp2 + yShift;
    if (x === 0) ctx.moveTo(x0 + x, y);
    else ctx.lineTo(x0 + x, y);
  }
}

function draw(nowMs) {
  const wall = nowMs / 1000;

  ctx.globalAlpha = 1;
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  ctx.lineCap = 'round';
  ctx.strokeStyle = '#ffffff';
  for (let i = 0; i < CIRRUS.length; i++) {
    const st = CIRRUS[i];
    ctx.globalAlpha = st.a * (0.55 + 0.45 * Math.sin(wall * 0.5 + st.p1));
    ctx.lineWidth = st.w;
    drawCirrus(st, wall, 0);
    ctx.stroke();
    ctx.save();
    ctx.translate(0, 4);
    ctx.strokeStyle = '#7d9cbd';
    ctx.globalAlpha = st.a * 0.9;
    ctx.lineWidth = st.w * 0.8;
    ctx.stroke();
    ctx.restore();
  }

  ctx.globalAlpha = 0.4 + 0.15 * Math.sin(wall * 1.1);
  ctx.drawImage(GLOW_SUN, sun.x - discR * 4.5, sun.y - discR * 4.5, discR * 9, discR * 9);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#fffdf2';
  ctx.beginPath();
  ctx.arc(sun.x, sun.y, discR, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 0.5;
  ctx.drawImage(GLOW_BEAD, sun.x - discR, sun.y - discR, discR * 2, discR * 2);

  const shimmer = 0.6 + 0.4 * Math.sin(wall * 0.9 + 1);
  ring(HR, HR * 0.2, 0.1 * shimmer, '#ffffff');
  ring(HR, HR * 0.08, 0.22 * shimmer, '#f3f9ff');
  ring(HR * 0.984, HR * 0.03, 0.42, '#ffb894');
  ring(HR * 1.03, HR * 0.022, 0.16, '#8fbdf2');
  ring(HR * 1.1, HR * 0.22, 0.04, '#ffffff');
  const arcA = Math.PI + wall * 0.55;
  ctx.globalAlpha = 0.3 + 0.2 * shimmer;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = HR * 0.09;
  ctx.beginPath();
  ctx.arc(sun.x, sun.y, HR, arcA, arcA + 1.5);
  ctx.stroke();
  ctx.globalAlpha = 0.2 * shimmer;
  ctx.beginPath();
  ctx.arc(sun.x, sun.y, HR * 1.06, arcA + 0.5, arcA + 1.9);
  ctx.stroke();

  let flareL = 0;
  let flareR = 0;
  for (let side = -1; side <= 1; side += 2) {
    const flare = 0.1 + 0.9 * (0.5 + 0.5 * Math.sin(wall * FLARE_SPEED * (side === -1 ? 1 : 1.18) + side * 2.1));
    const grow = 0.55 + 0.65 * flare;
    if (side === -1) flareL = flare;
    else flareR = flare;
    // The dogs ride the halo: each slides a few degrees along the ring, keeping its
    // fringes pointed along the radius, so the drift reads across any two frames.
    const ride = Math.sin(wall * 0.5 + side * 1.9) * 0.34;
    ctx.save();
    ctx.translate(sun.x + side * HR * Math.cos(ride), sun.y - HR * Math.sin(ride));
    ctx.rotate(-side * ride);
    ctx.globalAlpha = 0.6 * flare;
    ctx.drawImage(GLOW_SUN, -HR * 0.34 * grow, -HR * 0.3 * grow, HR * 0.68 * grow, HR * 0.6 * grow);
    ctx.globalAlpha = 0.9 * flare;
    ctx.drawImage(GLOW_BEAD, -HR * 0.09 * grow, -HR * 0.09 * grow, HR * 0.18 * grow, HR * 0.18 * grow);
    ctx.globalAlpha = 0.55 * flare;
    ctx.fillStyle = '#ff8a5f';
    ctx.beginPath();
    ctx.ellipse(-side * HR * 0.085, 0, HR * 0.06, HR * 0.34, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#6ea8ff';
    ctx.beginPath();
    ctx.ellipse(side * HR * 0.11, 0, HR * 0.06, HR * 0.36, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  ctx.globalAlpha = 0.08 + 0.14 * Math.sin(wall * 1.3);
  ctx.drawImage(PILLAR, sun.x - 26, sun.y - height * 0.34, 52, height * 0.62);

  ctx.globalAlpha = 1;
  ctx.fillStyle = groundGrad;
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, height * 0.88);
  ctx.quadraticCurveTo(width * 0.3, height * 0.845, width * 0.62, height * 0.86);
  ctx.quadraticCurveTo(width * 0.85, height * 0.875, width, height * 0.855);
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#8fb8d8';
  for (let i = 0; i < SPARKS.length; i++) {
    const sp = SPARKS[i];
    const tw = Math.sin(wall * sp.sp + sp.ph);
    ctx.globalAlpha = 0.15 + 0.45 * tw * tw;
    ctx.fillRect(sp.x * width, sp.y * height, sp.s, sp.s);
  }
  ctx.globalAlpha = 0.1;
  ctx.drawImage(PILLAR, sun.x - 40, sun.y, 80, height * 0.48);

  ctx.globalAlpha = 1;
  readoutEl.textContent = `halo 22° · dogs ${Math.round(flareL * 100)}% W / ${Math.round(flareR * 100)}% E`;
}

new ResizeObserver(layout).observe(hero);
layout();
draw(performance.now());
function frame(nowMs) {
  draw(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
