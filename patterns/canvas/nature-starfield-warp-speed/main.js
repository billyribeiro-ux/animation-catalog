/**
 * Classic 3D starfield accelerating smoothly into hyperspace. Stars hold (x, y, z) in a
 * unit cube and project through a pinhole; a slow drift eases into full warp and back over
 * a repeating cycle, stretching each star into a streak drawn from where it was at the
 * start of the frame to where it ended. Depth drives brightness and line width, and the
 * streaks are batched into eight stroke buckets to keep the frame allocation-free.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STAR_COUNT = 1400;
const DRIFT = 0.035; // idle speed, z units per second
const WARP = 0.9;    // hyperspace speed, z units per second
const LOOP = 9.5;    // seconds per drift-accelerate-hold-decelerate cycle
const FOV = 0.9;     // projection scale as a share of the smaller dimension
const CENTER_X = 0.62; // vanishing point, share of width (the copy sits left)
// ---------------------------------------------------------------------------------------------

function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const velEl = document.querySelector('[data-vel]');
const statusEl = document.querySelector('[data-status]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const ALPHA_OF = [0.28, 0.5, 0.75, 1];
const WIDTH_OF = [1, 1.9];

let width = 1;
let height = 1;
let unit = 1;
let bg = null;
const stars = {
  x: new Float32Array(STAR_COUNT),
  y: new Float32Array(STAR_COUNT),
  z: new Float32Array(STAR_COUNT),
};
const scratch = {
  sx: new Float32Array(STAR_COUNT),
  sy: new Float32Array(STAR_COUNT),
  tx: new Float32Array(STAR_COUNT),
  ty: new Float32Array(STAR_COUNT),
  bucket: new Uint8Array(STAR_COUNT),
};
const respawn = mulberry(2027);

function ss(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function rampAt(p) {
  return ss(0.14, 0.5, p) * (1 - ss(0.8, 0.96, p));
}

function respawnStar(i, rand) {
  stars.x[i] = rand() * 2 - 1;
  stars.y[i] = rand() * 2 - 1;
  stars.z[i] = 0.15 + rand() * 0.85;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.3, Math.min(width / 1280, height / 720)));

  bg = document.createElement('canvas');
  bg.width = canvas.width;
  bg.height = canvas.height;
  const g = bg.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.fillStyle = '#05070d';
  g.fillRect(0, 0, width, height);
  const nebula = (x, y, r, color) => {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, width, height);
  };
  nebula(width * 0.24, height * 0.72, width * 0.42, 'rgba(88, 62, 158, 0.14)');
  nebula(width * 0.78, height * 0.3, width * 0.36, 'rgba(44, 92, 150, 0.12)');
  const vig = g.createRadialGradient(width / 2, height / 2, height * 0.3, width / 2, height / 2, Math.max(width, height) * 0.72);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(1, 2, 6, 0.6)');
  g.fillStyle = vig;
  g.fillRect(0, 0, width, height);

  const rand = mulberry(411);
  for (let i = 0; i < STAR_COUNT; i++) respawnStar(i, rand);
}

let last = 0;
let uiClock = 1;

function render(now) {
  const t = now / 1000;
  let dt = Math.min(0.1, Math.max(0, t - last));
  last = t;

  ctx.drawImage(bg, 0, 0, width, height);

  const p = (t / LOOP) % 1;
  const ramp = rampAt(p);
  const speed = DRIFT + (WARP - DRIFT) * ramp;
  const f = Math.min(width, height) * FOV;
  const cx = width * CENTER_X;
  const cy = height * 0.5;
  const travel = speed * dt;

  let visible = 0;
  for (let i = 0; i < STAR_COUNT; i++) {
    let z = stars.z[i] - travel;
    if (z <= 0.04) {
      respawnStar(i, respawn);
      z = stars.z[i];
    } else {
      stars.z[i] = z;
    }
    const x = stars.x[i];
    const y = stars.y[i];
    const k = f / z;
    const sx = cx + x * k;
    const sy = cy + y * k;
    if (sx < -60 || sx > width + 60 || sy < -60 || sy > height + 60) {
      respawnStar(i, respawn);
      continue;
    }
    const z2 = Math.min(1, z + travel);
    const k2 = f / z2;
    scratch.sx[i] = sx;
    scratch.sy[i] = sy;
    scratch.tx[i] = cx + x * k2;
    scratch.ty[i] = cy + y * k2;
    const bright = 1 - z;
    scratch.bucket[i] = Math.min(3, (bright * 4) | 0) * 2 + (bright > 0.5 ? 1 : 0);
    visible++;
  }

  ctx.lineCap = 'round';
  for (let b = 0; b < 8; b++) {
    const aq = b >> 1;
    const wq = b & 1;
    ctx.beginPath();
    for (let i = 0; i < STAR_COUNT; i++) {
      if (scratch.bucket[i] !== b) continue;
      ctx.moveTo(scratch.tx[i], scratch.ty[i]);
      ctx.lineTo(scratch.sx[i], scratch.sy[i]);
    }
    ctx.strokeStyle = 'rgba(216, 230, 255, ' + ALPHA_OF[aq] + ')';
    ctx.lineWidth = WIDTH_OF[wq] * unit;
    ctx.stroke();
  }

  uiClock += dt;
  if (uiClock > 0.12) {
    uiClock = 0;
    velEl.textContent = (0.04 + ramp * 0.86).toFixed(2) + 'c';
    statusEl.textContent = ramp > 0.95 ? 'WARP' : ramp > 0.05 ? (p < 0.55 ? 'SPIN-UP' : 'BRAKING') : 'DRIFT';
  }
}

layout();
new ResizeObserver(layout).observe(hero);

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
