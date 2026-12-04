/**
 * Trail calligraphy. Twenty-two brush bots wander a slowly evolving Perlin field plus
 * a sweeping global bias that changes stroke session by stroke session. Each bot draws
 * tapered quads: its width eases from a speed reading (slow = broad press, fast = dry
 * hairline), so the trails carry calligraphic weight. Bots periodically lift, teleport
 * and begin again; the paper lifts its ink extremely slowly, so the passage lingers.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SCRIBES = 28; // brush bots writing at once
const FLOW_SCALE = 0.0032; // noise frequency per pixel
const FIELD_CURL = 0.9; // how far around the circle the noise angle may steer
const DRIFT = 0.05; // how fast the field evolves (noise z per second)
const SPEED_MIN = 30; // px/s of the slowest press
const SPEED_MAX = 78; // px/s of the fastest hairline
const WIDTH_MAX = 6.8; // px width of the broadest press
const WIDTH_MIN = 1.0; // px width of the driest hairline
const INK_ALPHA = 0.85; // opacity of a stroke pass
const FADE_RATE = 0.02; // fraction of ink lifted per second — very slow
const STROKE_SPAN = 10; // seconds of drawing between lifts, ±1.5
const LIFT_TIME = 1.0; // seconds a bot stays off the paper between strokes
const VERMILION = 5; // the first N bots write in vermilion, the rest in sumi ink
const WARM_STEPS = 260; // writing steps rendered once before the loop starts
const SUMI = '33, 26, 18';
const VERM = '179, 64, 31';
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;

// Improved Perlin noise on a seeded permutation table.
const PERM = new Uint8Array(512);
(() => {
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  let seed = 77;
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

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const sOut = document.querySelector('[data-s]');
const aOut = document.querySelector('[data-a]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const COUNT = SCRIBES;
const X = new Float32Array(COUNT);
const Y = new Float32Array(COUNT);
const PXA = new Float32Array(COUNT);
const PYA = new Float32Array(COUNT);
const BW = new Float32Array(COUNT); // current brush width
const PWD = new Float32Array(COUNT); // width of the previous segment
const TIMER = new Float32Array(COUNT);
const PHASE = new Float32Array(COUNT);
const DOWN = new Uint8Array(COUNT); // 1 = drawing, 0 = lifted
const INK = new Uint8Array(COUNT); // 0 = sumi, 1 = vermilion

let W = 1, H = 1;
let fieldZ = 0;
let sweep = 0.5;
let sweepTarget = 0.5;
let sweepT = 0;
let nextSweepAt = 6;
let strokes = 0;

function retarget(i) {
  X[i] = Math.random() * W;
  Y[i] = Math.random() * H;
  PXA[i] = X[i];
  PYA[i] = Y[i];
  BW[i] = WIDTH_MAX;
  PWD[i] = BW[i];
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.lineJoin = 'round';
  for (let i = 0; i < COUNT; i++) {
    PHASE[i] = i * 1.37;
    DOWN[i] = 1;
    TIMER[i] = STROKE_SPAN * (0.4 + Math.random() * 0.9);
    INK[i] = i < VERMILION ? 1 : 0;
    retarget(i);
  }
}

function lift(i) {
  DOWN[i] = 0;
  TIMER[i] = LIFT_TIME * (0.7 + Math.random() * 0.6);
  strokes++;
  retarget(i);
}

function step(dt) {
  fieldZ += DRIFT * dt;
  sweepT += dt;
  if (sweepT > nextSweepAt) {
    sweepT = 0;
    nextSweepAt = 5 + Math.random() * 4;
    sweepTarget = Math.random() * TAU;
  }
  let d = sweepTarget - sweep;
  d = ((d + Math.PI * 3) % TAU) - Math.PI;
  sweep += d * Math.min(1, dt * 0.5);
  for (let i = 0; i < COUNT; i++) {
    TIMER[i] -= dt;
    if (DOWN[i] === 1) {
      if (TIMER[i] <= 0) {
        lift(i);
        continue;
      }
      const ang = perlin3(X[i] * FLOW_SCALE, Y[i] * FLOW_SCALE, fieldZ + PHASE[i]) * TAU * FIELD_CURL + sweep;
      const press = perlin3(X[i] * FLOW_SCALE * 1.7 + 11, Y[i] * FLOW_SCALE * 1.7, fieldZ + PHASE[i]);
      const speed = SPEED_MIN + (SPEED_MAX - SPEED_MIN) * (0.5 + 0.5 * press);
      const target = WIDTH_MAX + (WIDTH_MIN - WIDTH_MAX) * ((speed - SPEED_MIN) / (SPEED_MAX - SPEED_MIN));
      PWD[i] = BW[i];
      PXA[i] = X[i];
      PYA[i] = Y[i];
      X[i] += Math.cos(ang) * speed * dt;
      Y[i] += Math.sin(ang) * speed * dt;
      BW[i] += (target - BW[i]) * Math.min(1, dt * 4);
      if (X[i] < -6 || X[i] > W + 6 || Y[i] < -6 || Y[i] > H + 6) lift(i);
    } else if (TIMER[i] <= 0) {
      DOWN[i] = 1;
      TIMER[i] = STROKE_SPAN * (0.55 + Math.random() * 1);
    }
  }
}

function draw(dt) {
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = `rgba(0, 0, 0, ${1 - Math.exp(-FADE_RATE * dt)})`;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';
  for (let ink = 0; ink < 2; ink++) {
    ctx.beginPath();
    let any = false;
    for (let i = 0; i < COUNT; i++) {
      if (INK[i] !== ink || DOWN[i] !== 1) continue;
      const dx = X[i] - PXA[i], dy = Y[i] - PYA[i];
      const len = Math.hypot(dx, dy);
      if (len < 0.4) continue;
      const nx = -dy / len, ny = dx / len;
      const w1 = PWD[i] / 2, w2 = BW[i] / 2;
      ctx.moveTo(PXA[i] + nx * w1, PYA[i] + ny * w1);
      ctx.lineTo(X[i] + nx * w2, Y[i] + ny * w2);
      ctx.lineTo(X[i] - nx * w2, Y[i] - ny * w2);
      ctx.lineTo(PXA[i] - nx * w1, PYA[i] - ny * w1);
      ctx.closePath();
      any = true;
    }
    if (!any) continue;
    ctx.fillStyle = ink === 1 ? `rgba(${VERM}, ${INK_ALPHA})` : `rgba(${SUMI}, ${INK_ALPHA})`;
    ctx.fill();
  }
  if (sOut) sOut.textContent = String(strokes);
  if (aOut) aOut.textContent = String(Math.round(((sweep * 180 / Math.PI) % 360 + 360) % 360));
}

let last = -1;

function frame(now) {
  const t = now / 1000;
  const dt = last < 0 ? 0.016 : Math.min(0.1, t - last);
  last = t;
  step(dt);
  draw(dt);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
for (let i = 0; i < WARM_STEPS; i++) {
  step(0.05);
  draw(0.05);
}
requestAnimationFrame(frame);
