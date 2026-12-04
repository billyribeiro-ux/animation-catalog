/**
 * Von Karman vortex street. A cylinder in a uniform current sheds a point vortex every
 * half period, alternating above and below the wake line; each eddy convects downstream
 * at 0.72 of the free stream while its circulation decays. Streak particles advect
 * through the free stream plus the sum of the regularized vortices, and their trails
 * (a gently lifted backing canvas) reveal the alternating street. The street is
 * pre-seeded analytically at load, so the wake is already developed in the first frame.
 */

// --- Tunables ---------------------------------------------------------------------------------
const U = 96; // free-stream speed, px/s
const CYL_FX = 0.5; // cylinder centre, share of width — clear of the headline copy
const CYL_FY = 0.68; // share of height
const CYL_FR = 0.095; // cylinder radius, share of min(width, height)
const SHED_PERIOD = 1.5; // seconds between eddies on the same side
const GAMMA = 10300; // shed circulation, px^2/s
const CORE = 46; // vortex core softening radius, px
const DECAY = 0.35; // 1/s — how fast an eddy's circulation decays
const VORTEX_LIFE = 9; // seconds an eddy survives
const STREAKS = 1200; // advected particles
const FADE_RATE = 0.34; // fraction of ink lifted per second
const INK_SCALE = 0.7; // backing canvas resolution factor
const WARM_FRAMES = 26; // frames rendered once before the loop starts
const WARM_AGE = 10; // seconds of street pre-computed analytically at load
const BUCKETS = [
  { c: 'rgba(64, 118, 162, 0.5)', w: 1.2 },
  { c: 'rgba(120, 180, 216, 0.62)', w: 1.35 },
  { c: 'rgba(190, 228, 250, 0.78)', w: 1.55 },
];
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const drum = document.querySelector('[data-drum]');
const drumLabel = document.querySelector('[data-drum-label]');
const vOut = document.querySelector('[data-v]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const MAXV = Math.ceil(WARM_AGE / (SHED_PERIOD / 2)) + 4;
const VX = new Float32Array(MAXV); // eddy x
const VY = new Float32Array(MAXV); // eddy lane y
const VG = new Float32Array(MAXV); // circulation (sign = spin)
const VA = new Float32Array(MAXV); // age
const VP = new Float32Array(MAXV); // wiggle phase

const COUNT = STREAKS;
const X = new Float32Array(COUNT);
const Y = new Float32Array(COUNT);
const PXA = new Float32Array(COUNT);
const PYA = new Float32Array(COUNT);
const AGE = new Float32Array(COUNT);
const BK = new Uint8Array(COUNT);

let W = 1, H = 1, SW = 2, SH = 2, cylX = 0, cylY = 0, cylR = 10;
const CORE2 = CORE * CORE;
let back = null;
let bctx = null;
let shedT = 0;
let nextSide = 1;
const field = { x: 0, y: 0 };

function addVortex(x, y, g, age, phase) {
  let slot = -1;
  let oldest = -1;
  let oldestAge = -1;
  for (let k = 0; k < MAXV; k++) {
    if (VG[k] === 0) {
      slot = k;
      break;
    }
    if (VA[k] > oldestAge) {
      oldestAge = VA[k];
      oldest = k;
    }
  }
  if (slot === -1) slot = oldest;
  VX[slot] = x;
  VY[slot] = y;
  VG[slot] = g;
  VA[slot] = age;
  VP[slot] = phase;
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  SW = Math.max(2, Math.round(W * INK_SCALE));
  SH = Math.max(2, Math.round(H * INK_SCALE));
  cylX = CYL_FX * W;
  cylY = CYL_FY * H;
  cylR = CYL_FR * Math.min(W, H);
  back = document.createElement('canvas');
  back.width = SW;
  back.height = SH;
  bctx = back.getContext('2d');
  bctx.lineCap = 'round';
  drum.style.left = `${Math.round(cylX - cylR)}px`;
  drum.style.top = `${Math.round(cylY - cylR)}px`;
  drum.style.width = `${Math.round(cylR * 2)}px`;
  drum.style.height = `${Math.round(cylR * 2)}px`;
  drumLabel.style.transform = `translate(${Math.round(cylX)}px, ${Math.round(cylY + cylR + 16)}px) translate(-50%, 0)`;
  for (let i = 0; i < COUNT; i++) {
    X[i] = Math.random() * W;
    Y[i] = Math.random() * H;
    PXA[i] = X[i];
    PYA[i] = Y[i];
    AGE[i] = Math.random() * 8;
  }
}

// Pre-seed the street analytically: eddies shed WARM_AGE seconds ago have convected
// 0.72 * U * age downstream and decayed by exp(-DECAY * age).
function warmStreet() {
  let side = 1;
  for (let age = WARM_AGE; age > 0; age -= SHED_PERIOD / 2) {
    const x = cylX + cylR * 0.55 + 0.72 * U * age;
    if (x < W + 120) {
      addVortex(x, cylY + side * cylR * 0.75, -side * GAMMA * Math.exp(-DECAY * age), age, side * 1.57);
    }
    side = -side;
  }
}

function shed() {
  const side = nextSide;
  nextSide = -nextSide;
  addVortex(cylX + cylR * 0.55, cylY + side * cylR * 1.05, -side * GAMMA, 0, side * 1.57);
}

function stepVortices(dt) {
  shedT += dt;
  const half = SHED_PERIOD / 2;
  while (shedT >= half) {
    shedT -= half;
    shed();
  }
  let alive = 0;
  for (let k = 0; k < MAXV; k++) {
    if (VG[k] === 0) continue;
    VA[k] += dt;
    VG[k] *= Math.exp(-DECAY * dt);
    VX[k] += 0.72 * U * dt;
    if (VA[k] > VORTEX_LIFE || VX[k] > W + 200) VG[k] = 0;
    else alive++;
  }
  if (vOut) vOut.textContent = String(alive);
}

// Free stream plus the regularized point vortices.
function velocity(x, y) {
  let u = U;
  let v = 0;
  for (let k = 0; k < MAXV; k++) {
    if (VG[k] === 0) continue;
    const dx = x - VX[k];
    const dy = y - (VY[k] + Math.sin(VA[k] * 2.1 + VP[k]) * 7);
    const r2 = dx * dx + dy * dy + CORE2;
    const s = VG[k] / r2;
    u += -dy * s;
    v += dx * s;
  }
  field.x = u;
  field.y = v;
}

function respawn(i) {
  X[i] = -12 - Math.random() * 50;
  Y[i] = Math.random() * H;
  PXA[i] = X[i];
  PYA[i] = Y[i];
  AGE[i] = 0;
}

function step(dt) {
  const dxr = cylR * 1.06;
  for (let i = 0; i < COUNT; i++) {
    AGE[i] += dt;
    velocity(X[i], Y[i]);
    PXA[i] = X[i];
    PYA[i] = Y[i];
    X[i] += field.x * dt;
    Y[i] += field.y * dt;
    const dcx = X[i] - cylX, dcy = Y[i] - cylY;
    if (dcx * dcx + dcy * dcy < dxr * dxr || X[i] > W + 14 || AGE[i] > 30) {
      respawn(i);
      continue;
    }
    const sp = Math.sqrt(field.x * field.x + field.y * field.y);
    BK[i] = sp > U * 1.45 ? 2 : sp > U * 0.8 ? 1 : 0;
  }
}

function draw(dt) {
  bctx.globalCompositeOperation = 'destination-out';
  bctx.fillStyle = `rgba(0, 0, 0, ${1 - Math.exp(-FADE_RATE * dt)})`;
  bctx.fillRect(0, 0, SW, SH);
  bctx.globalCompositeOperation = 'source-over';
  for (let b = 0; b < 3; b++) {
    const style = BUCKETS[b];
    bctx.beginPath();
    let any = false;
    for (let i = 0; i < COUNT; i++) {
      if (BK[i] !== b) continue;
      if (PXA[i] === X[i] && PYA[i] === Y[i]) continue;
      bctx.moveTo(PXA[i] * INK_SCALE, PYA[i] * INK_SCALE);
      bctx.lineTo(X[i] * INK_SCALE, Y[i] * INK_SCALE);
      any = true;
    }
    if (!any) continue;
    bctx.strokeStyle = style.c;
    bctx.lineWidth = style.w;
    bctx.stroke();
  }
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(back, 0, 0, W, H);
}

let last = -1;

function frame(now) {
  const t = now / 1000;
  const dt = last < 0 ? 0.016 : Math.min(0.1, t - last);
  last = t;
  stepVortices(dt);
  step(dt);
  draw(dt);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
warmStreet();
for (let i = 0; i < WARM_FRAMES; i++) {
  stepVortices(0.05);
  step(0.05);
  draw(0.05);
}
requestAnimationFrame(frame);
