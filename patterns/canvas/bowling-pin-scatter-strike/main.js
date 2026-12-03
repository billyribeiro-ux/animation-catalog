/**
 * Strike, from behind the ball. The lane is a light pseudo-3D projection (lane x, depth z,
 * everything scaled by depth). The roll is a precomputed spline; the scatter is a real
 * offline collision simulation (ball mass six, restitution, topple thresholds, chain
 * reactions) recorded to snapshots and played back as a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ROLL_T = 1.7; // seconds the ball takes down the lane
const SIM_T = 2.9; // seconds of recorded pin scatter after impact
const BALL_M = 6; // ball mass in pin masses
const TOPPLE_V = 0.5; // lane-units/s of pin speed that knocks it over
const FADE_T = 0.55; // seconds of black fade at the loop point
// ---------------------------------------------------------------------------------------------

const LOOP = ROLL_T + SIM_T + FADE_T;
const SIM_DT = 1 / 120, SNAP_EVERY = 3; // snapshots at 40 Hz

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const readoutEl = document.querySelector('[data-readout]');
const flashEl = document.querySelector('[data-flash]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1, H = 1, cx = 0, foulY = 0, pitY = 0, halfW0 = 0;
let statics = null, sprite = null, spriteSize = 0;
const RX = [], RZ = [], RRA = [];
const PIN_SPOTS = [];
{
  const rows = [[0], [-0.26, 0.26], [-0.52, 0, 0.52], [-0.78, -0.26, 0.26, 0.78]];
  rows.forEach((row, r) => row.forEach((x) => PIN_SPOTS.push([x, 0.855 + r * 0.032])));
}
let snaps = [], firstHit = 0, endX = 0, endZ = 0;
const cur = new Float32Array(4 + 40);
let lastText = '', flashOn = false;

const zToY = (z) => foulY + (pitY - foulY) * z;
const scl = (z) => 1 - 0.62 * z;
const halfW = (z) => halfW0 * (1 - 0.62 * z);

function buildRoll() {
  RX.length = RZ.length = RRA.length = 0;
  const steps = Math.round(ROLL_T * 60);
  for (let k = 1; k <= steps; k++) {
    const u = k / steps;
    const sm = u * u * (3 - 2 * u);
    RX.push(-0.30 + 0.42 * sm);
    RZ.push(0.02 + 0.84 * u);
    RRA.push(u * 13);
  }
  endX = RX[RX.length - 1];
  endZ = RZ[RZ.length - 1];
}

function simulate() {
  const pins = PIN_SPOTS.map(([x, z]) => ({ x, z, vx: 0, vz: 0, topple: 0, dir: 0, down: false }));
  const ball = { x: endX, z: endZ - 0.02, vx: (0.08 - endX) / 0.35, vz: 0.85, alive: 1 };
  const R_B = 0.075, R_P = 0.052, R_D = 0.09;
  snaps = [];
  firstHit = -1;
  const steps = Math.round(SIM_T / SIM_DT);
  for (let s = 0; s < steps; s++) {
    ball.x += ball.vx * SIM_DT;
    ball.z += ball.vz * SIM_DT;
    ball.vx *= 1 - 0.10 * SIM_DT;
    ball.vz *= 1 - 0.10 * SIM_DT;
    for (const p of pins) {
      p.x += p.vx * SIM_DT;
      p.z += p.vz * SIM_DT;
      const f = p.down ? 2.4 : 1.6;
      p.vx *= 1 - f * SIM_DT;
      p.vz *= 1 - f * SIM_DT;
    }
    const rb = ball.alive > 0 ? R_B : 0;
    for (const p of pins) {
      const rr = rb + (p.down ? R_D : R_P);
      let dx = p.x - ball.x, dz = p.z - ball.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < rr * rr && d2 > 1e-8) {
        const d = Math.sqrt(d2);
        dx /= d;
        dz /= d;
        const rel = (ball.vx - p.vx) * dx + (ball.vz - p.vz) * dz;
        if (rel > 0) {
          const j = (1.45 * rel) / (1 / BALL_M + 1);
          ball.vx -= (j / BALL_M) * dx;
          ball.vz -= (j / BALL_M) * dz;
          p.vx += j * dx;
          p.vz += j * dz;
          if (firstHit < 0) firstHit = s * SIM_DT;
        }
        const push = rr - d;
        p.x += dx * push * 0.8;
        p.z += dz * push * 0.8;
      }
    }
    for (let i = 0; i < pins.length; i++) {
      for (let k = i + 1; k < pins.length; k++) {
        const a = pins[i], b = pins[k];
        const ra = a.down ? R_D : R_P, rb2 = b.down ? R_D : R_P;
        let dx = b.x - a.x, dz = b.z - a.z;
        const d2 = dx * dx + dz * dz, rr = ra + rb2;
        if (d2 < rr * rr && d2 > 1e-8) {
          const d = Math.sqrt(d2);
          dx /= d;
          dz /= d;
          const rel = (a.vx - b.vx) * dx + (a.vz - b.vz) * dz;
          if (rel > 0) {
            const j = (1.3 * rel) / 2;
            a.vx -= j * dx;
            a.vz -= j * dz;
            b.vx += j * dx;
            b.vz += j * dz;
          }
          const push = (rr - d) * 0.5;
          a.x -= dx * push;
          a.z -= dz * push;
          b.x += dx * push;
          b.z += dz * push;
        }
      }
    }
    for (const p of pins) {
      const sp = Math.hypot(p.vx, p.vz);
      if (!p.down && sp > TOPPLE_V) {
        p.down = true;
        p.dir = Math.atan2(p.vz * (pitY - foulY), p.vx * halfW0);
      }
      if (p.down) p.topple = Math.min(1, p.topple + SIM_DT / 0.34);
      if (p.x > 1.12) { p.x = 1.12; p.vx *= -0.3; }
      if (p.x < -1.12) { p.x = -1.12; p.vx *= -0.3; }
      if (p.z > 1.06) { p.z = 1.06; p.vz *= -0.3; }
      if (p.z < 0.82) { p.z = 0.82; p.vz *= -0.3; }
    }
    if (ball.z > 1.1) ball.alive = Math.max(0, ball.alive - SIM_DT * 3);
    if (ball.z > 1.18) ball.alive = 0;
    if (s % SNAP_EVERY === 0) {
      const snap = new Float32Array(4 + pins.length * 4);
      snap[0] = ball.x;
      snap[1] = ball.z;
      snap[2] = ball.alive;
      for (let i = 0; i < pins.length; i++) {
        const p = pins[i], o = 4 + i * 4;
        snap[o] = p.x;
        snap[o + 1] = p.z;
        snap[o + 2] = p.down ? p.topple : -1;
        snap[o + 3] = p.dir;
      }
      snaps.push(snap);
    }
  }
  if (snaps.length) cur.set(snaps[0]);
}

function paintStatics() {
  statics = document.createElement('canvas');
  statics.width = canvas.width;
  statics.height = canvas.height;
  const c = statics.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#060708');
  bg.addColorStop(1, '#0d0e12');
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);
  const glow = c.createRadialGradient(cx, pitY - 20, 4, cx, pitY - 20, W * 0.4);
  glow.addColorStop(0, 'rgba(255,120,60,0.16)');
  glow.addColorStop(1, 'rgba(255,120,60,0)');
  c.fillStyle = glow;
  c.fillRect(0, 0, W, H);
  // gutters
  c.fillStyle = '#12100b';
  c.beginPath();
  c.moveTo(cx - halfW0, foulY);
  c.lineTo(cx - halfW0 * 1.24, foulY);
  c.lineTo(cx - halfW(1) * 1.24, pitY);
  c.lineTo(cx - halfW(1), pitY);
  c.closePath();
  c.fill();
  c.beginPath();
  c.moveTo(cx + halfW0, foulY);
  c.lineTo(cx + halfW0 * 1.24, foulY);
  c.lineTo(cx + halfW(1) * 1.24, pitY);
  c.lineTo(cx + halfW(1), pitY);
  c.closePath();
  c.fill();
  // lane
  const wood = c.createLinearGradient(0, pitY, 0, foulY);
  wood.addColorStop(0, '#5a3a1c');
  wood.addColorStop(1, '#9a6a38');
  c.fillStyle = wood;
  c.beginPath();
  c.moveTo(cx - halfW0, foulY);
  c.lineTo(cx - halfW(1), pitY);
  c.lineTo(cx + halfW(1), pitY);
  c.lineTo(cx + halfW0, foulY);
  c.closePath();
  c.fill();
  c.strokeStyle = 'rgba(20,10,4,0.28)';
  c.lineWidth = 1;
  for (let k = -5; k <= 5; k++) {
    c.beginPath();
    c.moveTo(cx + (k / 5.5) * halfW0, foulY);
    c.lineTo(cx + (k / 5.5) * halfW(1), pitY);
    c.stroke();
  }
  // pin deck and pit
  c.fillStyle = 'rgba(30,18,8,0.55)';
  c.beginPath();
  c.moveTo(cx - halfW(0.83), zToY(0.83));
  c.lineTo(cx - halfW(1), pitY);
  c.lineTo(cx + halfW(1), pitY);
  c.lineTo(cx + halfW(0.83), zToY(0.83));
  c.closePath();
  c.fill();
  c.fillStyle = '#050505';
  c.fillRect(0, 0, W, pitY - 14);
  c.fillStyle = 'rgba(255,110,50,0.55)';
  c.fillRect(0, pitY - 16, W, 3);
  // arrows and dots
  c.fillStyle = 'rgba(255,235,200,0.5)';
  for (let k = -3; k <= 3; k++) {
    const ax = cx + (k / 4) * halfW(0.2), ay = zToY(0.22);
    const s = scl(0.2) * 7;
    c.beginPath();
    c.moveTo(ax, ay - s);
    c.lineTo(ax + s * 0.5, ay + s * 0.6);
    c.lineTo(ax - s * 0.5, ay + s * 0.6);
    c.closePath();
    c.fill();
  }
  c.fillStyle = 'rgba(255,235,200,0.4)';
  for (let k = -2; k <= 2; k++) {
    c.beginPath();
    c.arc(cx + (k / 2.6) * halfW(0.08), zToY(0.09), 3 * scl(0.08), 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = 'rgba(255,235,200,0.7)';
  c.fillRect(0, foulY, W, 3);
  // approach area
  c.fillStyle = '#0b0a08';
  c.fillRect(0, foulY + 3, W, H - foulY - 3);
  const spot = c.createRadialGradient(cx, foulY + 40, 2, cx, foulY + 40, W * 0.3);
  spot.addColorStop(0, 'rgba(255,200,140,0.1)');
  spot.addColorStop(1, 'rgba(255,200,140,0)');
  c.fillStyle = spot;
  c.fillRect(0, foulY, W, H - foulY);
}

function makeSprite() {
  spriteSize = 76;
  const res = 2;
  sprite = document.createElement('canvas');
  sprite.width = sprite.height = spriteSize * res;
  const c = sprite.getContext('2d');
  c.scale(res, res);
  const r = spriteSize / 2;
  const gr = c.createRadialGradient(r - 12, r - 14, 6, r, r, r - 2);
  gr.addColorStop(0, '#5a74e8');
  gr.addColorStop(0.6, '#2b3db0');
  gr.addColorStop(1, '#141f6e');
  c.fillStyle = gr;
  c.beginPath();
  c.arc(r, r, r - 2, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(8,12,40,0.8)';
  c.lineWidth = 2;
  c.stroke();
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx = W / 2;
  foulY = H * 0.96;
  pitY = H * 0.3;
  halfW0 = W * 0.36;
  buildRoll();
  simulate();
  paintStatics();
  makeSprite();
}

function drawPin(x, z, topple, dir) {
  const s = scl(z);
  const px = cx + x * halfW(z);
  const py = zToY(z);
  ctx.save();
  ctx.translate(px, py);
  if (topple > 0) ctx.rotate(dir * topple * 1.4);
  const u = 26 * s;
  ctx.fillStyle = 'rgba(10,6,4,0.4)';
  ctx.beginPath();
  ctx.ellipse(0, 0, u * 0.5, u * 0.15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2ead9';
  ctx.strokeStyle = 'rgba(60,40,20,0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0, -u * 0.55, u * 0.34, u * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, -u * 1.22, u * 0.19, u * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -u * 1.6, u * 0.21, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#c8352a';
  ctx.beginPath();
  ctx.ellipse(0, -u * 1.08, u * 0.21, u * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -u * 0.88, u * 0.27, u * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBall(x, z, alive, roll) {
  if (alive <= 0) return;
  const s = scl(z), r = 30 * s;
  const px = cx + x * halfW(z), py = zToY(z);
  ctx.save();
  ctx.globalAlpha = alive;
  ctx.fillStyle = 'rgba(8,5,3,0.45)';
  ctx.beginPath();
  ctx.ellipse(px, py + r * 0.12, r * 0.95, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(px, py - r * 0.72);
  ctx.rotate(roll);
  const bs = r * 2 + 6;
  ctx.drawImage(sprite, -bs / 2, -bs / 2, bs, bs);
  ctx.fillStyle = 'rgba(6,8,26,0.9)';
  for (let hIdx = 0; hIdx < 3; hIdx++) {
    const a = roll * 0.9 + hIdx * 2.1;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, r * 0.09, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function render(nowSec) {
  const t = nowSec % LOOP;
  let bx = RX[0], bz = RZ[0], ba = 1, bra = 0;
  if (t < ROLL_T) {
    const u = Math.min(0.999, (t / ROLL_T) * 60 / RX.length);
    const i0 = (u * RX.length) | 0, fr = u * RX.length - i0;
    bx = RX[i0] + (RX[i0 + 1] - RX[i0]) * fr;
    bz = RZ[i0] + (RZ[i0 + 1] - RZ[i0]) * fr;
    bra = RRA[i0] + (RRA[i0 + 1] - RRA[i0]) * fr;
  } else {
    const fi = Math.min(snaps.length - 1.001, (t - ROLL_T) * 40);
    const i0 = fi | 0, fr = fi - i0;
    const A = snaps[i0], B = snaps[i0 + 1];
    for (let k = 0; k < cur.length; k++) cur[k] = A[k] + (B[k] - A[k]) * fr;
  }

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(statics, 0, 0, W, H);

  const ballZ = t < ROLL_T ? bz : cur[1];
  const ballX = t < ROLL_T ? bx : cur[0];
  const ballA = t < ROLL_T ? 1 : cur[2];
  const ballR = t < ROLL_T ? bra : 0;
  for (let i = 0; i < 10; i++) {
    const o = 4 + i * 4;
    if (cur[o + 1] > ballZ) drawPin(cur[o], cur[o + 1], cur[o + 2], cur[o + 3]);
  }
  drawBall(ballX, ballZ, ballA, ballR);
  for (let i = 0; i < 10; i++) {
    const o = 4 + i * 4;
    if (cur[o + 1] <= ballZ) drawPin(cur[o], cur[o + 1], cur[o + 2], cur[o + 3]);
  }

  const fade = Math.max(
    Math.max(0, (t - (LOOP - FADE_T)) / FADE_T),
    Math.max(0, 1 - t / 0.2)
  );
  if (fade > 0) {
    ctx.fillStyle = 'rgba(4,4,6,' + Math.min(1, fade).toFixed(3) + ')';
    ctx.fillRect(0, 0, W, H);
  }

  const loopNo = Math.floor(nowSec / LOOP);
  let up = 0;
  for (let i = 0; i < 10; i++) if (cur[4 + i * 4 + 2] < -0.5) up++;
  const impact = ROLL_T + Math.max(0, firstHit);
  const inFlash = firstHit >= 0 && t > impact + 0.5 && t < impact + 1.7;
  const text = inFlash
    ? 'STRIKE · 10 DOWN'
    : 'BALL ' + (5 + loopNo) + ' · ' + up + ' STANDING';
  if (text !== lastText) {
    readoutEl.innerHTML = inFlash ? 'STRIKE · <b>10 DOWN</b>' : 'BALL ' + (5 + loopNo) + ' · <b>' + up + ' STANDING</b>';
    lastText = text;
  }
  if (inFlash !== flashOn) {
    flashEl.classList.toggle('on', inFlash);
    flashOn = inFlash;
  }
}

layout();
render(0);
function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
