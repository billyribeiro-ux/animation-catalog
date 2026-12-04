/**
 * Color strata. Streamers advect horizontally through eight horizontal contour bands
 * whose boundaries are warped by Perlin noise. A streamer's band decides its pigment
 * (terracotta on warm beds, indigo on cool ones), its direction (bands alternate east
 * and west, so the stack weaves) and its speed. Crossing a wavy boundary recolors the
 * strand mid-flight, which is what makes the strata read as flowing contour lines.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BANDS = 8; // contour bands stacked across the height
const STREAMS = 1300; // advected streamers
const DRIFT_SPEED = 74; // px/s of the fastest band; bands vary around this
const DRIFT = 0.045; // how fast the band boundaries evolve (noise z per second)
const WEAVE = 0.55; // boundary wobble, share of a band's height
const FADE_RATE = 0.11; // fraction of ink dissolved per second
const INK_SCALE = 0.65; // backing canvas resolution factor
const WARM_FRAMES = 24; // frames rendered once before the loop starts
const WARM = [[176, 83, 44], [194, 106, 58], [143, 61, 34]]; // terracotta shades
const COOL = [[60, 76, 142], [46, 58, 110], [85, 97, 158]]; // indigo shades
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;

// Improved Perlin noise on a seeded permutation table.
const PERM = new Uint8Array(512);
(() => {
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  let seed = 909;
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
const zOut = document.querySelector('[data-z]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const COUNT = STREAMS;
const X = new Float32Array(COUNT);
const Y = new Float32Array(COUNT);
const PXA = new Float32Array(COUNT);
const PYA = new Float32Array(COUNT);
const BK = new Uint8Array(COUNT);

const fract = (x) => x - Math.floor(x);
const hash = (n, salt) => fract(Math.sin(n * 12.9898 + salt * 78.233) * 43758.5453);

// One row per band: pigment, direction, speed and stroke weight.
const BAND_STYLE = [];
for (let k = 0; k < BANDS; k++) {
  const warm = k % 2 === 0;
  BAND_STYLE.push({
    rgb: (warm ? WARM : COOL)[((k / 2) | 0) % 3],
    dir: warm ? 1 : -1,
    sp: DRIFT_SPEED * (0.72 + hash(k, 6) * 0.55),
    w: warm ? 1.5 : 1.05,
    a: warm ? 0.4 : 0.36,
  });
}

let W = 1, H = 1, SW = 2, SH = 2, bandH = 1;
let fieldZ = 0;
let back = null;
let bctx = null;

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  SW = Math.max(2, Math.round(W * INK_SCALE));
  SH = Math.max(2, Math.round(H * INK_SCALE));
  bandH = H / BANDS;
  back = document.createElement('canvas');
  back.width = SW;
  back.height = SH;
  bctx = back.getContext('2d');
  bctx.lineCap = 'round';
  for (let i = 0; i < COUNT; i++) {
    X[i] = Math.random() * W;
    Y[i] = Math.random() * H;
    PXA[i] = X[i];
    PYA[i] = Y[i];
  }
}

function bandOf(x, y) {
  const wob = perlin3(x * 0.0019, y * 0.0019, fieldZ * 0.7) * bandH * WEAVE;
  const k = Math.floor((y + wob) / bandH);
  return ((k % BANDS) + BANDS) % BANDS;
}

function step(dt) {
  fieldZ += DRIFT * dt;
  for (let i = 0; i < COUNT; i++) {
    const b = bandOf(X[i], Y[i]);
    BK[i] = b;
    const st = BAND_STYLE[b];
    const vy = perlin3(X[i] * 0.003, Y[i] * 0.003, fieldZ * 1.3) * 30;
    PXA[i] = X[i];
    PYA[i] = Y[i];
    X[i] += st.dir * st.sp * dt;
    Y[i] += vy * dt;
    if (X[i] > W + 12) {
      X[i] = -10;
      Y[i] = Math.random() * H;
      PXA[i] = X[i];
      PYA[i] = Y[i];
    } else if (X[i] < -12) {
      X[i] = W + 10;
      Y[i] = Math.random() * H;
      PXA[i] = X[i];
      PYA[i] = Y[i];
    }
    if (Y[i] < -14) {
      Y[i] = H + 12;
      PYA[i] = Y[i];
    } else if (Y[i] > H + 14) {
      Y[i] = -12;
      PYA[i] = Y[i];
    }
  }
}

function draw(dt) {
  bctx.globalCompositeOperation = 'destination-out';
  bctx.fillStyle = `rgba(0, 0, 0, ${1 - Math.exp(-FADE_RATE * dt)})`;
  bctx.fillRect(0, 0, SW, SH);
  bctx.globalCompositeOperation = 'source-over';
  for (let b = 0; b < BANDS; b++) {
    const st = BAND_STYLE[b];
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
    bctx.strokeStyle = `rgba(${st.rgb[0]}, ${st.rgb[1]}, ${st.rgb[2]}, ${st.a})`;
    bctx.lineWidth = st.w;
    bctx.stroke();
  }
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(back, 0, 0, W, H);
}

let last = -1;

function frame(now) {
  const t = now / 1000;
  const dt = last < 0 ? 0.016 : Math.min(0.12, t - last);
  last = t;
  step(dt);
  draw(dt);
  if (zOut) zOut.textContent = fieldZ.toFixed(2);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
for (let i = 0; i < WARM_FRAMES; i++) {
  step(0.05);
  draw(0.05);
}
requestAnimationFrame(frame);
