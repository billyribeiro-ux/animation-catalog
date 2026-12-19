/**
 * Pogo stick at dawn. Holding PUMP loads the coil — the shaft crouches as pressure builds —
 * and releasing fires a deterministic chain of bounces: launch, air, landing compression,
 * next hop. The pointer's side of the frame leans the shaft and steers the landings. The
 * whole trajectory is a pure function of the wall clock, so it reads the same at any frame
 * rate the gate's software renderer manages.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MIN_ENERGY = 0.6; // energy of a quick click
const HOLD_GAIN = 0.34; // extra energy per second held
const MAX_ENERGY = 0.9; // ceiling for a long hold
const CHAIN_DECAY = 0.52; // share of energy each chained hop keeps
const CHAIN_MIN = 0.24; // below this the chain settles into its idle breath
const COMPRESS_T = 0.14; // seconds spent loading before launch
const HOLD_T = 0.2; // seconds held at the bottom of the compression
const LAUNCH_T = 0.18; // seconds extending off the ground
const IDLE_PERIOD = 2.4; // seconds per gentle idle breath
const STEER_RATE = 1.1; // how fast the stick drifts toward the pointer's side
const TILT_MAX = 6; // degrees the shaft leans toward the pointer
const STICK_H = 400; // px at 720p
const LAUNCH_H = 300; // px of apex per unit of energy
const PEAK_PX = 380; // apex px that reads as one metre on the chip
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const hopsOut = document.querySelector('[data-hops]');
const peakOut = document.querySelector('[data-peak]');
const pump = document.querySelector('.pump');
const fill = document.querySelector('[data-fill]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let w = 1;
let h = 1;
let u = 1;
let groundY = 0;
let fx = 0;
let skyGrad = null;
let asphaltGrad = null;
let glow = null;
let speck = null;
let chromeGrad = null;

const FAR = [
  [0.02, 0.07, 0.075], [0.1, 0.05, 0.05], [0.16, 0.09, 0.09], [0.27, 0.06, 0.06],
  [0.35, 0.1, 0.095], [0.47, 0.07, 0.065], [0.56, 0.05, 0.05], [0.63, 0.11, 0.085],
  [0.76, 0.06, 0.055], [0.84, 0.08, 0.08], [0.93, 0.06, 0.06],
];
const NEAR = [
  [0.06, 0.1, 0.04], [0.22, 0.07, 0.05], [0.4, 0.12, 0.035],
  [0.58, 0.08, 0.05], [0.72, 0.1, 0.03], [0.88, 0.09, 0.045],
];

function buildGlow() {
  glow = document.createElement('canvas');
  glow.width = 320;
  glow.height = 320;
  const gc = glow.getContext('2d');
  const g = gc.createRadialGradient(160, 160, 0, 160, 160, 160);
  g.addColorStop(0, 'rgba(255, 205, 140, 0.5)');
  g.addColorStop(0.45, 'rgba(255, 170, 110, 0.16)');
  g.addColorStop(1, 'rgba(255, 170, 110, 0)');
  gc.fillStyle = g;
  gc.fillRect(0, 0, 320, 320);
}

function buildSpeck() {
  speck = document.createElement('canvas');
  speck.width = 256;
  speck.height = 256;
  const sc = speck.getContext('2d');
  for (let i = 0; i < 420; i++) {
    sc.fillStyle = Math.random() < 0.5 ? 'rgba(255, 240, 220, 0.05)' : 'rgba(0, 0, 0, 0.18)';
    sc.beginPath();
    sc.arc(Math.random() * 256, Math.random() * 256, 0.7 + Math.random() * 1.3, 0, Math.PI * 2);
    sc.fill();
  }
}

function layout() {
  w = Math.max(1, stage.clientWidth);
  h = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.8, Math.min(1.3, Math.min(w / 1280, h / 720)));
  groundY = h * 0.88;
  fx = w * 0.58;
  skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.62);
  skyGrad.addColorStop(0, '#372a4e');
  skyGrad.addColorStop(0.45, '#8f5568');
  skyGrad.addColorStop(0.78, '#d99a7e');
  skyGrad.addColorStop(1, '#f2bd90');
  asphaltGrad = ctx.createLinearGradient(0, h * 0.62, 0, h);
  asphaltGrad.addColorStop(0, '#453a47');
  asphaltGrad.addColorStop(0.25, '#332b38');
  asphaltGrad.addColorStop(1, '#211c26');
  chromeGrad = ctx.createLinearGradient(-9, 0, 9, 0);
  chromeGrad.addColorStop(0, '#f6f9fc');
  chromeGrad.addColorStop(0.28, '#c3ccd6');
  chromeGrad.addColorStop(0.5, '#8b95a2');
  chromeGrad.addColorStop(0.62, '#5f6a78');
  chromeGrad.addColorStop(0.85, '#d8e1ea');
  chromeGrad.addColorStop(1, '#f6f9fc');
  if (!glow) buildGlow();
  if (!speck) buildSpeck();
}

// --- The bounce chain: a pure function of the wall clock -------------------------------------
let cycles = []; // { s, peak, H, air, land }
let storedHops = 0;
let charging = false;
let chargeT0 = 0;
let charge01 = 0;
let barVal = 0;
let tilt = 0;
let pointer = null;
let pointerMoved = false;
let lastPeak = 0;

function release(nowS, holdSec) {
  for (const c of cycles) if (nowS >= c.land) storedHops++;
  let e = Math.max(MIN_ENERGY, Math.min(MAX_ENERGY, MIN_ENERGY + holdSec * HOLD_GAIN));
  let s = nowS;
  const arr = [];
  for (;;) {
    const air = 0.3 + 0.4 * e;
    arr.push({
      s,
      peak: 0.3 + 0.36 * e,
      H: LAUNCH_H * u * e,
      air,
      land: s + COMPRESS_T + HOLD_T + LAUNCH_T + air,
    });
    if (e * CHAIN_DECAY < CHAIN_MIN) break;
    e *= CHAIN_DECAY;
    s = arr[arr.length - 1].land;
  }
  cycles = arr;
}

function evaluate(nowS) {
  let c = 0;
  let airH = 0;
  let activeH = 0;
  if (charging) {
    charge01 = Math.min(1, (nowS - chargeT0) / 1.1);
    c = 0.12 + 0.38 * charge01;
  } else if (cycles.length) {
    const lastC = cycles[cycles.length - 1];
    if (nowS >= lastC.land) {
      storedHops += cycles.length;
      cycles = [];
    } else {
      let cy = cycles[0];
      for (const cc of cycles) if (nowS >= cc.s) cy = cc;
      const local = nowS - cy.s;
      if (local < COMPRESS_T) {
        const k = local / COMPRESS_T;
        c = cy.peak * (1 - (1 - k) * (1 - k));
      } else if (local < COMPRESS_T + HOLD_T) {
        c = cy.peak;
      } else if (local < COMPRESS_T + HOLD_T + LAUNCH_T) {
        c = cy.peak * (1 - (local - COMPRESS_T - HOLD_T) / LAUNCH_T);
      } else {
        const au = (local - COMPRESS_T - HOLD_T - LAUNCH_T) / cy.air;
        airH = 4 * cy.H * au * (1 - au);
        c = 0.05;
        activeH = cy.H;
      }
    }
  }
  if (!charging && !cycles.length) {
    const ph = (nowS % IDLE_PERIOD) / IDLE_PERIOD;
    c = 0.1 + 0.05 * (0.5 + 0.5 * Math.cos(ph * Math.PI * 2));
  }
  return { c, airH, activeH };
}

function draw(nowS, c, airH) {
  const horizon = h * 0.62;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, horizon + 1);

  // Low sun behind the skyline
  const sunX = w * 0.74;
  const sunY = h * 0.6;
  const gs = 320 * u;
  ctx.drawImage(glow, sunX - gs / 2, sunY - gs / 2, gs, gs);
  ctx.fillStyle = '#ffe2ae';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 40 * u, 0, Math.PI * 2);
  ctx.fill();

  // Skyline silhouettes
  ctx.fillStyle = '#5a3f63';
  for (const b of FAR) ctx.fillRect(b[0] * w, horizon - b[2] * h, b[1] * w, b[2] * h);
  ctx.fillStyle = '#42304e';
  for (const b of NEAR) ctx.fillRect(b[0] * w, horizon - b[2] * h + 12 * u, b[1] * w, b[2] * h);

  // Asphalt at dawn
  ctx.fillStyle = asphaltGrad;
  ctx.fillRect(0, horizon, w, h - horizon);
  ctx.fillStyle = ctx.createPattern(speck, 'repeat');
  ctx.globalAlpha = 0.5;
  ctx.fillRect(0, horizon, w, h - horizon);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255, 205, 160, 0.4)';
  ctx.fillRect(0, horizon, w, 2);
  ctx.setLineDash([64 * u, 48 * u]);
  ctx.strokeStyle = 'rgba(232, 190, 120, 0.5)';
  ctx.lineWidth = 5 * u;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.8);
  ctx.lineTo(w, h * 0.8);
  ctx.stroke();
  ctx.setLineDash([]);

  // Ground shadow: small and light when airborne, wide and dark when loaded
  const shrink = Math.min(1, airH / 700);
  ctx.fillStyle = `rgba(12, 6, 12, ${0.38 * (1 - 0.6 * shrink)})`;
  ctx.beginPath();
  ctx.ellipse(fx, groundY + 6 * u, 150 * u * (1 - 0.45 * shrink), 16 * u * (1 - 0.3 * shrink), 0, 0, Math.PI * 2);
  ctx.fill();

  // The stick, squashed about its tip by the coil compression
  ctx.save();
  ctx.translate(fx, groundY - airH);
  ctx.rotate(tilt);
  ctx.scale(1, 1 - 0.2 * c);
  const topY = -STICK_H * u;
  const halfW = 9 * u;

  ctx.fillStyle = '#1e1a20';
  ctx.beginPath();
  ctx.roundRect(-halfW, -18 * u, halfW * 2, 18 * u, 6 * u);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fillRect(-halfW + 3 * u, -15 * u, 4 * u, 10 * u);

  // Spring coil
  const springTop = -18 * u - 120 * u * (1 - 0.45 * c);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  const coils = 7;
  for (let i = 0; i <= coils * 2; i++) {
    const k = i / (coils * 2);
    const yy = -18 * u + (springTop + 18 * u) * k;
    const xx = (i % 2 === 0 ? -1 : 1) * 17 * u * (i === 0 || i === coils * 2 ? 0.4 : 1);
    if (i === 0) ctx.moveTo(xx, yy);
    else ctx.lineTo(xx, yy);
  }
  ctx.strokeStyle = '#c9d2dc';
  ctx.lineWidth = 6.5 * u;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90, 100, 114, 0.7)';
  ctx.lineWidth = 2.5 * u;
  ctx.stroke();

  // Chrome shaft
  const shaftW = 13 * u;
  ctx.fillStyle = chromeGrad;
  ctx.beginPath();
  ctx.roundRect(-shaftW / 2, springTop, shaftW, topY - springTop, 5 * u);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillRect(-shaftW / 2 + 2 * u, springTop + 6 * u, 2.5 * u, topY - springTop - 12 * u);
  ctx.fillStyle = '#c2452f';
  ctx.fillRect(-shaftW / 2, topY + 150 * u, shaftW, 26 * u);

  // Footpegs
  ctx.fillStyle = '#333a44';
  ctx.beginPath();
  ctx.roundRect(-34 * u, springTop - 64 * u, 24 * u, 9 * u, 4 * u);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(10 * u, springTop - 64 * u, 24 * u, 9 * u, 4 * u);
  ctx.fill();

  // Handlebar
  ctx.fillStyle = '#22272f';
  ctx.beginPath();
  ctx.roundRect(-62 * u, topY, 124 * u, 15 * u, 7 * u);
  ctx.fill();
  ctx.fillStyle = '#14171c';
  ctx.beginPath();
  ctx.roundRect(-62 * u, topY, 30 * u, 15 * u, 7 * u);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(32 * u, topY, 30 * u, 15 * u, 7 * u);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.fillRect(-52 * u, topY + 3 * u, 104 * u, 2.5 * u);

  ctx.restore();
}

let lastHops = '';
let lastPeakTxt = '';
let last = 0;
function frame(now) {
  if (!last) last = now;
  const nowS = now / 1000;
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;

  const { c, airH, activeH } = evaluate(nowS);
  const airborne = airH > 2;
  if (activeH) lastPeak = activeH / PEAK_PX;

  // The pointer leans the shaft and steers the landings
  if (pointerMoved && pointer) {
    const tx = Math.max(w * 0.5, Math.min(w * 0.74, pointer.x));
    const tt = Math.max(-TILT_MAX, Math.min(TILT_MAX, ((pointer.x - fx) / w) * 14)) * (Math.PI / 180);
    tilt += (tt - tilt) * Math.min(1, 6 * dt);
    if (airborne) fx += (tx - fx) * Math.min(1, STEER_RATE * dt);
  } else {
    tilt *= Math.exp(-3 * dt);
  }

  draw(nowS, c, airH);

  const hops = String(storedHops + cycles.reduce((n, cy) => n + (nowS >= cy.land ? 1 : 0), 0)).padStart(2, '0');
  if (hops !== lastHops) {
    hopsOut.textContent = hops;
    lastHops = hops;
  }
  const peakTxt = `${lastPeak.toFixed(1)} m`;
  if (peakTxt !== lastPeakTxt) {
    peakOut.textContent = peakTxt;
    lastPeakTxt = peakTxt;
  }

  const target = charging ? charge01 : 0;
  barVal += (target - barVal) * Math.min(1, (charging ? 30 : 3.5) * dt);
  fill.style.transform = `scaleX(${barVal.toFixed(3)})`;
  requestAnimationFrame(frame);
}

pump.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  charging = true;
  chargeT0 = performance.now() / 1000;
});
window.addEventListener('pointerup', () => {
  if (charging) {
    charging = false;
    const nowS = performance.now() / 1000;
    release(nowS, nowS - chargeT0);
  }
});
window.addEventListener('pointermove', (e) => {
  pointer = { x: e.clientX, y: e.clientY };
  pointerMoved = true;
});
window.addEventListener('resize', layout);
layout();
requestAnimationFrame(frame);
