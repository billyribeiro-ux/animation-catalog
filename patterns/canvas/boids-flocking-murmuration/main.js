/**
 * Murmuration. Classic Reynolds boids — separation, alignment, cohesion — plus three
 * extras that make the flock read as ribbons rather than a blob: a wandering roost
 * point the whole flock leans toward, a slowly rotating gust that bends everyone the
 * same way, and soft edge margins that turn birds around before they leave. Boids are
 * filled darts in two depth layers over a dusk sky; forces are computed once per frame
 * and integrated in two substeps.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BOIDS = 380; // birds in the flock
const MAX_SPEED = 150; // px/s
const MIN_SPEED = 62; // px/s — birds never hover
const MAX_FORCE = 420; // px/s^2 of steering authority
const SEP_R = 26; // px — closer than this, push apart
const ALI_R = 62; // px — match heading with these neighbours
const COH_R = 118; // px — drift toward these neighbours
const W_SEP = 1.55; // weight of separation
const W_ALI = 1.0; // weight of alignment
const W_COH = 0.85; // weight of cohesion
const W_HOME = 0.4; // weight of the wandering roost point
const W_GUST = 0.3; // weight of the rotating gust
const EDGE = 90; // px — soft margin that steers birds back inside
const SUB = 2; // integration substeps per frame
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const bOut = document.querySelector('[data-b]');
const sOut = document.querySelector('[data-s]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Improved Perlin noise, seeded — the gust direction wanders on it.
const PERM = new Uint8Array(512);
(() => {
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  let seed = 611;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 255; i > 0; i--) {
    const j = (rnd() * (i + 1)) | 0;
    const t = p[i];
    p[i] = p[j];
    p[j] = t;
  }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];
})();
const fadeCurve = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const mix = (t, a, b) => a + t * (b - a);
const grad = (h, x, y, z) => {
  const u = h < 8 ? x : y;
  const v = h < 4 ? y : h === 12 || h === 14 ? x : z;
  return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
};
function perlin3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const X = xi & 255, Y = yi & 255, Z = zi & 255;
  x -= xi;
  y -= yi;
  z -= zi;
  const u = fadeCurve(x), v = fadeCurve(y), w = fadeCurve(z);
  const a = PERM[X] + Y, aa = PERM[a] + Z, ab = PERM[a + 1] + Z;
  const b = PERM[X + 1] + Y, ba = PERM[b] + Z, bb = PERM[b + 1] + Z;
  return mix(
    w,
    mix(v, mix(u, grad(PERM[aa], x, y, z), grad(PERM[ba], x - 1, y, z)),
           mix(u, grad(PERM[ab], x, y - 1, z), grad(PERM[bb], x - 1, y - 1, z))),
    mix(v, mix(u, grad(PERM[aa + 1], x, y, z - 1), grad(PERM[ba + 1], x - 1, y, z - 1)),
           mix(u, grad(PERM[ab + 1], x, y - 1, z - 1), grad(PERM[bb + 1], x - 1, y - 1, z - 1))),
  );
}

const COUNT = BOIDS;
const X = new Float32Array(COUNT);
const Y = new Float32Array(COUNT);
const VX = new Float32Array(COUNT);
const VY = new Float32Array(COUNT);
const AX = new Float32Array(COUNT);
const AY = new Float32Array(COUNT);
const LAYER = new Uint8Array(COUNT); // 0 = far, 1 = near

const STARS = 46;
const SX = new Float32Array(STARS);
const SY = new Float32Array(STARS);
const SPH = new Float32Array(STARS);

let W = 1, H = 1;

const fract = (x) => x - Math.floor(x);
const hash = (n, salt) => fract(Math.sin(n * 12.9898 + salt * 78.233) * 43758.5453);

function makeGlow(rgb) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(128, 128, 4, 128, 128, 128);
  rg.addColorStop(0, `rgba(${rgb}, 0.9)`);
  rg.addColorStop(0.28, `rgba(${rgb}, 0.38)`);
  rg.addColorStop(1, `rgba(${rgb}, 0)`);
  g.fillStyle = rg;
  g.fillRect(0, 0, 256, 256);
  return c;
}
const sunGlow = makeGlow('255, 176, 116');

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  for (let i = 0; i < COUNT; i++) {
    X[i] = Math.random() * W;
    Y[i] = Math.random() * H;
    const a = Math.random() * TAU;
    const sp = MIN_SPEED + Math.random() * 50;
    VX[i] = Math.cos(a) * sp;
    VY[i] = Math.sin(a) * sp;
    LAYER[i] = hash(i, 9) < 0.28 ? 0 : 1;
  }
  for (let s = 0; s < STARS; s++) {
    SX[s] = hash(s, 11) * W;
    SY[s] = hash(s, 12) * H * 0.45;
    SPH[s] = hash(s, 13) * TAU;
  }
}

let steerX = 0;
let steerY = 0;
function steer(dx, dy, vx, vy) {
  const m = Math.hypot(dx, dy);
  if (m < 1e-4) {
    steerX = 0;
    steerY = 0;
    return;
  }
  let sx = (dx / m) * MAX_SPEED - vx;
  let sy = (dy / m) * MAX_SPEED - vy;
  const sm = Math.hypot(sx, sy);
  if (sm > MAX_FORCE) {
    sx = (sx / sm) * MAX_FORCE;
    sy = (sy / sm) * MAX_FORCE;
  }
  steerX = sx;
  steerY = sy;
}

const sepR2 = SEP_R * SEP_R;
const aliR2 = ALI_R * ALI_R;
const cohR2 = COH_R * COH_R;
let hx = 0, hy = 0, gx = 0, gy = 0;

function computeForces(t) {
  const ga = perlin3(t * 0.07, 3.7, 1.2) * TAU;
  const gsm = 0.5 + 0.5 * Math.sin(t * 0.045);
  gx = Math.cos(ga) * MAX_FORCE * W_GUST * gsm;
  gy = Math.sin(ga) * MAX_FORCE * W_GUST * gsm;
  const ha = t * 0.15 + 2.4;
  hx = W * (0.5 + Math.cos(ha) * 0.24);
  hy = H * (0.5 + Math.sin(ha * 1.31) * 0.2);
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
      steer(cx, cy, VX[i], VY[i]);
      ax += steerX * W_COH;
      ay += steerY * W_COH;
    }
    if (na > 0) {
      steer(alx, aly, VX[i], VY[i]);
      ax += steerX * W_ALI;
      ay += steerY * W_ALI;
    }
    if (sx !== 0 || sy !== 0) {
      steer(sx, sy, VX[i], VY[i]);
      ax += steerX * W_SEP;
      ay += steerY * W_SEP;
    }
    steer(hx - xi, hy - yi, VX[i], VY[i]);
    ax += steerX * W_HOME;
    ay += steerY * W_HOME;
    ax += gx;
    ay += gy;
    if (xi < EDGE) ax += (EDGE - xi) * 6;
    else if (xi > W - EDGE) ax -= (xi - (W - EDGE)) * 6;
    if (yi < EDGE) ay += (EDGE - yi) * 6;
    else if (yi > H - EDGE) ay -= (yi - (H - EDGE)) * 6;
    AX[i] = ax;
    AY[i] = ay;
  }
}

function integrate(dt) {
  const sdt = dt / SUB;
  for (let s = 0; s < SUB; s++) {
    for (let i = 0; i < COUNT; i++) {
      VX[i] += AX[i] * sdt;
      VY[i] += AY[i] * sdt;
      const sp = Math.hypot(VX[i], VY[i]);
      if (sp > MAX_SPEED) {
        VX[i] *= MAX_SPEED / sp;
        VY[i] *= MAX_SPEED / sp;
      } else if (sp < MIN_SPEED) {
        if (sp > 1e-4) {
          VX[i] *= MIN_SPEED / sp;
          VY[i] *= MIN_SPEED / sp;
        } else {
          VX[i] = Math.cos(i * 2.4) * MIN_SPEED;
          VY[i] = Math.sin(i * 2.4) * MIN_SPEED;
        }
      }
      X[i] += VX[i] * sdt;
      Y[i] += VY[i] * sdt;
    }
  }
}

function drawSky(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#f7e9cd';
  for (let s = 0; s < STARS; s++) {
    ctx.globalAlpha = 0.16 + 0.2 * (0.5 + 0.5 * Math.sin(t * 0.7 + SPH[s]));
    ctx.fillRect(SX[s], SY[s], 2, 2);
  }
  ctx.globalAlpha = 0.55;
  ctx.globalCompositeOperation = 'lighter';
  const size = Math.min(W, H) * 0.55;
  ctx.drawImage(sunGlow, W * 0.74 - size / 2, H * 0.78 - size / 2, size, size);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

function drawBoids() {
  for (let layer = 0; layer < 2; layer++) {
    ctx.beginPath();
    let any = false;
    for (let i = 0; i < COUNT; i++) {
      if (LAYER[i] !== layer) continue;
      const sp = Math.hypot(VX[i], VY[i]);
      if (sp < 1e-4) continue;
      const s = layer === 1 ? 1 : 0.62;
      const fx = VX[i] / sp, fy = VY[i] / sp;
      const nx = -fy, ny = fx;
      const px = X[i], py = Y[i];
      ctx.moveTo(px + fx * 10.5 * s, py + fy * 10.5 * s);
      ctx.lineTo(px - fx * 5.5 * s + nx * 3.6 * s, py - fy * 5.5 * s + ny * 3.6 * s);
      ctx.lineTo(px - fx * 2.6 * s, py - fy * 2.6 * s);
      ctx.lineTo(px - fx * 5.5 * s - nx * 3.6 * s, py - fy * 5.5 * s - ny * 3.6 * s);
      ctx.closePath();
      any = true;
    }
    if (!any) continue;
    ctx.fillStyle = layer === 1 ? 'rgba(20, 11, 24, 0.92)' : 'rgba(30, 18, 34, 0.5)';
    ctx.fill();
  }
}

let last = -1;

function frame(now) {
  const t = now / 1000;
  const dt = last < 0 ? 0.016 : Math.min(0.1, t - last);
  last = t;
  computeForces(t);
  integrate(dt);
  drawSky(t);
  drawBoids();
  let mvx = 0, mvy = 0, msp = 0;
  for (let i = 0; i < COUNT; i++) {
    mvx += VX[i];
    mvy += VY[i];
    msp += Math.hypot(VX[i], VY[i]);
  }
  const deg = (Math.atan2(mvy, mvx) * 180 / Math.PI + 450) % 360;
  if (bOut) bOut.textContent = String(Math.round(deg) % 360).padStart(3, '0');
  if (sOut) sOut.textContent = String(Math.round(msp / COUNT));
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
