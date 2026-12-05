/**
 * Locomotive valve gear, side view.
 *
 * Both driving wheels turn at the same angle (theta from the clock, so the phase is exact);
 * their crank pins sit in line and carry one coupling rod, a bar that translates in a circle.
 * The main rod runs from the front pin to a crosshead constrained to the cylinder axis, its
 * position solved from the rod length each frame. Steam puffs spawn on crank quarter events -
 * two chuffs per revolution - drift backward with the world scroll and dissolve, while
 * sleepers and telegraph poles slide past at the no-slip speed omega * R.
 */

// --- Tunables ---------------------------------------------------------------------------------
const REV = 1.9;           // seconds per wheel revolution
const WHEEL_R = 62;        // driving wheel radius, px at 720p scale
const WHEEL_BASE = 156;    // px between the two drivers at 720p scale
const CRANK = 0.42;        // crank pin radius, fraction of wheel radius
const ROD_LEN = 158;       // main rod length, px at 720p scale
const SLEEPER_GAP = 54;    // px between sleepers at 720p scale
const CHUFFS_PER_REV = 2;  // steam puffs per revolution
const PUFF_LIFE = 2.3;     // seconds a steam puff lives
const ENGINE_CX = 0.56;    // engine centre, fraction of the frame width
const RAIL_LINE = 0.78;    // rail height, fraction of the frame
const POLE_GAP = 430;      // px between telegraph poles at 720p scale
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let w = 1;
let h = 1;
let u = 1;
let skyGrad = null;

function makeGlow(size, stops) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

const PUFF_SPRITE = makeGlow(96, [
  [0, 'rgba(252, 252, 250, 0.85)'],
  [0.5, 'rgba(250, 250, 246, 0.38)'],
  [1, 'rgba(250, 250, 246, 0)'],
]);

const PUFF_MAX = 18;
const puffs = new Float32Array(PUFF_MAX * 6); // x, y, vx, vy, age, seed
let pCur = 0;
let lastChuff = -1;

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.65, Math.min(1.3, Math.min(w / 1280, h / 720)));
  skyGrad = ctx.createLinearGradient(0, 0, 0, RAIL_LINE * h);
  skyGrad.addColorStop(0, '#d9dee2');
  skyGrad.addColorStop(1, '#f0eadb');
}

function spawnPuff(x, y) {
  const k = pCur * 6;
  puffs[k] = x;
  puffs[k + 1] = y;
  puffs[k + 2] = -20 - Math.random() * 30; // own drift, px/s
  puffs[k + 3] = -(105 + Math.random() * 55); // rise, px/s
  puffs[k + 4] = 0;
  puffs[k + 5] = Math.random();
  pCur = (pCur + 1) % PUFF_MAX;
}

function updateSteam(t, dt, chX, chY, v) {
  const theta = (t / REV) * TAU;
  const idx = Math.floor((theta / TAU) * CHUFFS_PER_REV);
  if (idx !== lastChuff) {
    lastChuff = idx;
    spawnPuff(chX, chY);
  }
  for (let i = 0; i < PUFF_MAX; i++) {
    const k = i * 6;
    let age = puffs[k + 4];
    if (age <= 0 || age >= PUFF_LIFE) continue;
    age += dt;
    puffs[k + 4] = age >= PUFF_LIFE ? 0 : age;
    // The puff stays with the world, so it drifts back relative to the engine.
    puffs[k] += (puffs[k + 2] - v * 0.9) * dt + Math.sin(age * 4 + puffs[k + 5] * 10) * 6 * u * dt;
    puffs[k + 3] -= 26 * u * dt; // buoyancy
    puffs[k + 1] += puffs[k + 3] * dt;
  }
}

function drawWheel(wx, wy, r, ang, spokes) {
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#191713';
  ctx.lineWidth = 7 * u;
  ctx.beginPath();
  ctx.arc(wx, wy, r - 3.5 * u, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = '#39352d';
  ctx.lineWidth = 4 * u;
  for (let i = 0; i < spokes; i++) {
    const a = ang + (i * TAU) / spokes;
    ctx.beginPath();
    ctx.moveTo(wx + Math.cos(a) * 12 * u, wy + Math.sin(a) * 12 * u);
    ctx.lineTo(wx + Math.cos(a) * (r - 6 * u), wy + Math.sin(a) * (r - 6 * u));
    ctx.stroke();
  }
  const ca = ang + Math.PI;
  ctx.fillStyle = '#2c2922';
  ctx.beginPath();
  ctx.moveTo(wx + Math.cos(ca - 0.5) * 16 * u, wy + Math.sin(ca - 0.5) * 16 * u);
  ctx.arc(wx, wy, r - 8 * u, ca - 0.5, ca + 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#4a443a';
  ctx.beginPath();
  ctx.arc(wx, wy, 9 * u, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#b8451a';
  ctx.beginPath();
  ctx.arc(wx, wy, 3.5 * u, 0, TAU);
  ctx.fill();
}

function draw(t, dt) {
  const railY = RAIL_LINE * h;
  const R = WHEEL_R * u;
  const wheelY = railY - R;
  const x1 = ENGINE_CX * w - (WHEEL_BASE * u) / 2;
  const x2 = x1 + WHEEL_BASE * u;
  const boilerY = wheelY - 26 * u;
  const boilerTop = boilerY - 52 * u;
  const cyH = wheelY - 14 * u;
  const cylX = x2 + 128 * u;
  const chX = x2 + 181 * u;
  const chY = boilerTop - 58 * u;

  const theta = (t / REV) * TAU;
  const omega = TAU / REV;
  const v = R * omega;
  const Rc = CRANK * R;
  const Lm = ROD_LEN * u;

  ctx.globalAlpha = 1;
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, railY);

  // Telegraph poles, parallax at half speed.
  const poleGap = POLE_GAP * u;
  const pOff = -((t * v * 0.5) % poleGap);
  ctx.strokeStyle = 'rgba(90, 82, 66, 0.3)';
  ctx.lineWidth = 3 * u;
  for (let x = pOff; x < w + poleGap; x += poleGap) {
    ctx.beginPath();
    ctx.moveTo(x, h * 0.2);
    ctx.lineTo(x, railY - 10 * u);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 22 * u, h * 0.2 + 10 * u);
    ctx.lineTo(x + 22 * u, h * 0.2 + 10 * u);
    ctx.stroke();
  }

  // Ground and track.
  ctx.fillStyle = '#d7d1c0';
  ctx.fillRect(0, railY, w, h - railY);
  ctx.fillStyle = '#cbc3ae';
  ctx.fillRect(0, railY, w, 22 * u);
  const gap = SLEEPER_GAP * u;
  const sOff = -((t * v) % gap);
  ctx.fillStyle = 'rgba(87, 80, 63, 0.9)';
  for (let x = sOff - gap; x < w + gap; x += gap) {
    ctx.fillRect(x, railY + 5 * u, 30 * u, 8 * u);
  }
  ctx.strokeStyle = '#464032';
  ctx.lineWidth = 3.5 * u;
  ctx.beginPath();
  ctx.moveTo(0, railY);
  ctx.lineTo(w, railY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(138, 129, 104, 0.4)';
  ctx.lineWidth = 1.5 * u;
  ctx.beginPath();
  ctx.moveTo(0, railY - 2 * u);
  ctx.lineTo(w, railY - 2 * u);
  ctx.stroke();

  // Steam puffs live behind the engine.
  updateSteam(t, dt, chX, chY, v);
  for (let i = 0; i < PUFF_MAX; i++) {
    const k = i * 6;
    const age = puffs[k + 4];
    if (age <= 0) continue;
    const p = age / PUFF_LIFE;
    const r = (13 + age * 44) * u;
    ctx.globalAlpha = Math.max(0, (1 - p) * (0.8 - age * 0.2));
    ctx.drawImage(PUFF_SPRITE, puffs[k] - r, puffs[k + 1] - r, r * 2, r * 2);
  }

  const bounce = Math.sin(theta * 2) * 1.2 * u;

  // Cab, then boiler over its right edge.
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#1d1b18';
  ctx.fillRect(x1 - 330 * u, boilerY - 92 * u + bounce, 102 * u, railY - (boilerY - 92 * u) - 6 * u);
  ctx.fillStyle = '#3d3a34';
  ctx.fillRect(x1 - 316 * u, boilerY - 78 * u + bounce, 46 * u, 40 * u);
  ctx.fillStyle = '#141210';
  ctx.fillRect(x1 - 338 * u, boilerY - 100 * u + bounce, 118 * u, 10 * u);

  ctx.fillStyle = '#26241f';
  ctx.beginPath();
  ctx.roundRect(x1 - 235 * u, boilerY - 52 * u + bounce, 595 * u, 104 * u, 34 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(240, 234, 219, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x1 - 200 * u, boilerY - 44 * u + bounce);
  ctx.lineTo(x2 + 168 * u, boilerY - 44 * u + bounce);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  for (let i = 0; i < 3; i++) {
    const bx = x1 - 40 * u + i * 130 * u;
    ctx.beginPath();
    ctx.moveTo(bx, boilerY - 52 * u + bounce);
    ctx.lineTo(bx, boilerY + 52 * u + bounce);
    ctx.stroke();
  }

  // Dome and chimney.
  ctx.fillStyle = '#2a2723';
  ctx.beginPath();
  ctx.arc(x1 + 12 * u, boilerTop + 2 * u + bounce, 17 * u, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#211f1b';
  ctx.fillRect(chX - 9 * u, chY + bounce, 18 * u, boilerTop - chY);
  ctx.fillRect(chX - 15 * u, chY + bounce, 30 * u, 11 * u);

  // Crank pins and rods, in front of the wheels.
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const p1x = x2 + c * Rc;
  const p1y = wheelY + s * Rc;
  const p2x = x1 + c * Rc;
  const p2y = wheelY + s * Rc;
  const dy = p1y - cyH;
  const crossX = p1x + Math.sqrt(Math.max(0, Lm * Lm - dy * dy));

  // Slide bars.
  ctx.strokeStyle = 'rgba(60, 56, 48, 0.7)';
  ctx.lineWidth = 3 * u;
  ctx.beginPath();
  ctx.moveTo(x2 + 20 * u, cyH - 10 * u);
  ctx.lineTo(cylX, cyH - 10 * u);
  ctx.moveTo(x2 + 20 * u, cyH + 10 * u);
  ctx.lineTo(cylX, cyH + 10 * u);
  ctx.stroke();

  // Driving wheels and the small leading wheel.
  drawWheel(x1, wheelY, R, theta, 8);
  drawWheel(x2, wheelY, R, theta, 8);
  drawWheel(x2 + 190 * u, railY - 0.42 * R, 0.42 * R, theta * (1 / 0.42), 4);

  // Coupling rod: both pins, one bar, pure translation.
  ctx.strokeStyle = '#454038';
  ctx.lineWidth = 7 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p2x, p2y);
  ctx.lineTo(p1x, p1y);
  ctx.stroke();
  // Main rod and crosshead.
  ctx.strokeStyle = '#3d3931';
  ctx.lineWidth = 6 * u;
  ctx.beginPath();
  ctx.moveTo(p1x, p1y);
  ctx.lineTo(crossX, cyH);
  ctx.stroke();
  ctx.strokeStyle = '#6a6458';
  ctx.lineWidth = 5 * u;
  ctx.beginPath();
  ctx.moveTo(crossX + 10 * u, cyH);
  ctx.lineTo(cylX + 68 * u, cyH);
  ctx.stroke();
  ctx.fillStyle = '#524d43';
  ctx.fillRect(crossX - 10 * u, cyH - 9 * u, 20 * u, 18 * u);

  // Cylinder block over the piston rod end.
  ctx.fillStyle = '#2a2723';
  ctx.fillRect(cylX, cyH - 28 * u, 76 * u, 56 * u);
  ctx.strokeStyle = 'rgba(240, 234, 219, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cylX, cyH - 20 * u);
  ctx.lineTo(cylX + 76 * u, cyH - 20 * u);
  ctx.stroke();

  // Crank pin caps on top of the rods.
  ctx.fillStyle = '#b8451a';
  ctx.beginPath();
  ctx.arc(p1x, p1y, 4.5 * u, 0, TAU);
  ctx.arc(p2x, p2y, 4.5 * u, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#8a2f10';
  ctx.beginPath();
  ctx.arc(crossX, cyH, 3.5 * u, 0, TAU);
  ctx.fill();

  ctx.globalAlpha = 1;
}

// Prewarm the steam so puffs are already rising in the first frame.
(function prewarm() {
  const railY = RAIL_LINE * 720;
  const R = WHEEL_R;
  const wheelY = railY - R;
  const x1 = ENGINE_CX * 1280 - WHEEL_BASE / 2;
  const x2 = x1 + WHEEL_BASE;
  const boilerTop = wheelY - 26 - 52;
  for (let k = 0; k < 150; k++) {
    updateSteam(k / 60, 1 / 60, x2 + 181, boilerTop - 58, R * TAU / REV);
  }
})();

let last = 0;
function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.05, Math.max(0.001, t - last));
  last = t;
  draw(t, dt);
  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
