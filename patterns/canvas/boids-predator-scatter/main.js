/**
 * Predator scatter. A school of glowing fish runs the usual boid rules while an amber
 * predator patrols a loop of waypoints. Inside the flee radius each fish adds a strong
 * away-from-predator steering force and its speed cap spikes, so the school parts
 * smoothly around the patrol and closes behind it; panic level decays with distance.
 * Fish are pre-rendered glow sprites blitted with additive compositing, so the whole
 * scene stays cheap for the software compositor.
 */

// --- Tunables ---------------------------------------------------------------------------------
const FISH = 460; // fish in the school
const MAX_SPEED = 92; // px/s cruising
const PANIC_SPEED = 185; // px/s while bolting
const SEP_R = 22; // px separation radius
const ALI_R = 55; // px alignment radius
const COH_R = 112; // px cohesion radius
const W_SEP = 1.5; // weight of separation
const W_ALI = 0.9; // weight of alignment
const W_COH = 0.95; // weight of cohesion
const W_HOME = 0.45; // weight of the wandering roost point
const FLEE_R = 210; // px — inside this radius the fish bolt
const W_FLEE = 3.4; // weight of the flee force
const PRED_SPEED = 88; // px/s of the patrolling predator
const WAYPOINTS = 5; // stops on the patrol loop
const PING_EVERY = 2.4; // seconds between threat pings
const MOTES = 60; // drifting plankton motes
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const pOut = document.querySelector('[data-p]');
const wOut = document.querySelector('[data-w]');
const dOut = document.querySelector('[data-d]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const COUNT = FISH;
const X = new Float32Array(COUNT);
const Y = new Float32Array(COUNT);
const VX = new Float32Array(COUNT);
const VY = new Float32Array(COUNT);
const AX = new Float32Array(COUNT);
const AY = new Float32Array(COUNT);
const PL = new Float32Array(COUNT); // panic level 0..1
const LAYER = new Uint8Array(COUNT); // 0 = far, 1 = near

const MX = new Float32Array(MOTES);
const MY = new Float32Array(MOTES);
const MSP = new Float32Array(MOTES);

const WPX = new Float32Array(WAYPOINTS);
const WPY = new Float32Array(WAYPOINTS);

let W = 1, H = 1;
let predX = 0, predY = 0, predVX = 0, predVY = 0, wpIdx = 0;
let pingT = 0;

const fract = (x) => x - Math.floor(x);
const hash = (n, salt) => fract(Math.sin(n * 12.9898 + salt * 78.233) * 43758.5453);

function makeGlow(rgb) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  rg.addColorStop(0, `rgba(${rgb}, 0.9)`);
  rg.addColorStop(0.3, `rgba(${rgb}, 0.34)`);
  rg.addColorStop(1, `rgba(${rgb}, 0)`);
  g.fillStyle = rg;
  g.fillRect(0, 0, 128, 128);
  return c;
}
const fishGlow = makeGlow('96, 236, 216');
const predGlow = makeGlow('255, 170, 90');

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  for (let k = 0; k < WAYPOINTS; k++) {
    const a = (k / WAYPOINTS) * TAU - Math.PI / 2;
    WPX[k] = W * (0.5 + Math.cos(a) * 0.3);
    WPY[k] = H * (0.5 + Math.sin(a) * 0.26);
  }
  predX = WPX[0];
  predY = WPY[0];
  predVX = PRED_SPEED;
  predVY = 0;
  for (let i = 0; i < COUNT; i++) {
    X[i] = Math.random() * W;
    Y[i] = Math.random() * H;
    const a = Math.random() * TAU;
    const sp = 50 + Math.random() * 40;
    VX[i] = Math.cos(a) * sp;
    VY[i] = Math.sin(a) * sp;
    LAYER[i] = hash(i, 9) < 0.3 ? 0 : 1;
  }
  for (let m = 0; m < MOTES; m++) {
    MX[m] = hash(m, 21) * W;
    MY[m] = hash(m, 22) * H;
    MSP[m] = 4 + hash(m, 23) * 6;
  }
}

let steerX = 0;
let steerY = 0;
function steer(dx, dy, vx, vy, speed, force) {
  const m = Math.hypot(dx, dy);
  if (m < 1e-4) {
    steerX = 0;
    steerY = 0;
    return;
  }
  let sx = (dx / m) * speed - vx;
  let sy = (dy / m) * speed - vy;
  const sm = Math.hypot(sx, sy);
  if (sm > force) {
    sx = (sx / sm) * force;
    sy = (sy / sm) * force;
  }
  steerX = sx;
  steerY = sy;
}

const sepR2 = SEP_R * SEP_R;
const aliR2 = ALI_R * ALI_R;
const cohR2 = COH_R * COH_R;
const fleeR2 = FLEE_R * FLEE_R;
const EDGE = 70;
let hx = 0, hy = 0;

function stepPredator(dt, t) {
  const tx = WPX[wpIdx], ty = WPY[wpIdx];
  const dx = tx - predX, dy = ty - predY;
  if (Math.hypot(dx, dy) < 30) wpIdx = (wpIdx + 1) % WAYPOINTS;
  const m = Math.hypot(dx, dy) || 1;
  const wvx = (dx / m) * PRED_SPEED;
  const wvy = (dy / m) * PRED_SPEED;
  const k = Math.min(1, dt * 2.2);
  predVX += (wvx - predVX) * k;
  predVY += (wvy + Math.sin(t * 2.3) * 14 - predVY) * k;
  predX += predVX * dt;
  predY += predVY * dt;
  hx = W * (0.5 + Math.cos(t * 0.09) * 0.2);
  hy = H * (0.5 + Math.sin(t * 0.061) * 0.17);
}

function computeForces(dt) {
  for (let i = 0; i < COUNT; i++) {
    let sx = 0, sy = 0, alx = 0, aly = 0, cx = 0, cy = 0, na = 0, nc = 0;
    const xi = X[i], yi = Y[i];
    for (let j = 0; j < COUNT; j++) {
      if (j === i) continue;
      const dx = X[j] - xi, dy = Y[j] - yi;
      const d2 = dx * dx + dy * dy;
      if (d2 > cohR2 || d2 < 1e-6) continue;
      cx += dx;
      cy += dy;
      nc++;
      if (d2 < aliR2) {
        alx += VX[j];
        aly += VY[j];
        na++;
      }
      if (d2 < sepR2) {
        const inv = 1 / d2;
        sx -= dx * inv;
        sy -= dy * inv;
      }
    }
    let ax = 0, ay = 0;
    if (nc > 0) {
      steer(cx, cy, VX[i], VY[i], MAX_SPEED, 320);
      ax += steerX * W_COH;
      ay += steerY * W_COH;
    }
    if (na > 0) {
      steer(alx, aly, VX[i], VY[i], MAX_SPEED, 320);
      ax += steerX * W_ALI;
      ay += steerY * W_ALI;
    }
    if (sx !== 0 || sy !== 0) {
      steer(sx, sy, VX[i], VY[i], MAX_SPEED, 360);
      ax += steerX * W_SEP;
      ay += steerY * W_SEP;
    }
    steer(hx - xi, hy - yi, VX[i], VY[i], MAX_SPEED, 260);
    ax += steerX * W_HOME;
    ay += steerY * W_HOME;
    const dpx = predX - xi, dpy = predY - yi;
    const dp2 = dpx * dpx + dpy * dpy;
    let pl = 0;
    let fdx = 0, fdy = 0;
    if (dp2 < fleeR2) {
      const dp = Math.sqrt(dp2) || 1;
      pl = 1 - dp / FLEE_R;
      fdx = -dpx;
      fdy = -dpy;
    }
    PL[i] = Math.max(pl, PL[i] - 1.6 * dt);
    if (PL[i] > 0 && (fdx !== 0 || fdy !== 0)) {
      steer(fdx, fdy, VX[i], VY[i], PANIC_SPEED, 900);
      const wgt = W_FLEE * (0.35 + PL[i]);
      ax += steerX * wgt;
      ay += steerY * wgt;
    }
    if (xi < EDGE) ax += (EDGE - xi) * 6;
    else if (xi > W - EDGE) ax -= (xi - (W - EDGE)) * 6;
    if (yi < EDGE) ay += (EDGE - yi) * 6;
    else if (yi > H - EDGE) ay -= (yi - (H - EDGE)) * 6;
    AX[i] = ax;
    AY[i] = ay;
  }
}

function integrate(dt) {
  for (let i = 0; i < COUNT; i++) {
    VX[i] += AX[i] * dt;
    VY[i] += AY[i] * dt;
    const cap = MAX_SPEED + (PANIC_SPEED - MAX_SPEED) * PL[i];
    const sp = Math.hypot(VX[i], VY[i]);
    if (sp > cap) {
      VX[i] *= cap / sp;
      VY[i] *= cap / sp;
    } else if (sp < 40) {
      if (sp > 1e-4) {
        VX[i] *= 40 / sp;
        VY[i] *= 40 / sp;
      } else {
        VX[i] = 40;
        VY[i] = 12;
      }
    }
    X[i] += VX[i] * dt;
    Y[i] += VY[i] * dt;
  }
}

function draw(t, dt) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(159, 216, 232, 0.14)';
  for (let m = 0; m < MOTES; m++) {
    MY[m] -= MSP[m] * dt;
    if (MY[m] < -4) {
      MY[m] = H + 4;
      MX[m] = Math.random() * W;
    }
    ctx.fillRect(MX[m], MY[m], 2, 2);
  }
  pingT += dt;
  if (pingT > PING_EVERY) pingT = 0;
  if (pingT < 1.1) {
    const k = pingT / 1.1;
    ctx.beginPath();
    ctx.arc(predX, predY, 14 + k * 140, 0, TAU);
    ctx.strokeStyle = `rgba(255, 170, 90, ${(1 - k) * 0.32})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'lighter';
  for (let layer = 0; layer < 2; layer++) {
    const size = layer === 1 ? 24 : 13;
    ctx.globalAlpha = layer === 1 ? 0.85 : 0.42;
    for (let i = 0; i < COUNT; i++) {
      if (LAYER[i] !== layer) continue;
      ctx.drawImage(fishGlow, X[i] - size / 2, Y[i] - size / 2, size, size);
    }
  }
  const psize = 130 + 10 * Math.sin(t * 2.6);
  ctx.globalAlpha = 0.9;
  ctx.drawImage(predGlow, predX - psize / 2, predY - psize / 2, psize, psize);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  const pd = Math.hypot(predVX, predVY) || 1;
  const fx = predVX / pd, fy = predVY / pd;
  const nx = -fy, ny = fx;
  ctx.beginPath();
  ctx.moveTo(predX + fx * 17, predY + fy * 17);
  ctx.lineTo(predX - fx * 7 + nx * 6, predY - fy * 7 + ny * 6);
  ctx.lineTo(predX - fx * 3, predY - fy * 3);
  ctx.lineTo(predX - fx * 7 - nx * 6, predY - fy * 7 - ny * 6);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 179, 107, 0.95)';
  ctx.fill();
  let panic = 0;
  for (let i = 0; i < COUNT; i++) if (PL[i] > 0.5) panic++;
  if (pOut) pOut.textContent = String(panic);
  if (wOut) wOut.textContent = `${wpIdx + 1}/${WAYPOINTS}`;
  if (dOut) dOut.textContent = (14 + 2 * Math.sin(t * 0.05)).toFixed(1);
}

let last = -1;

function frame(now) {
  const t = now / 1000;
  const dt = last < 0 ? 0.016 : Math.min(0.1, t - last);
  last = t;
  stepPredator(dt, t);
  computeForces(dt);
  integrate(dt);
  draw(t, dt);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
