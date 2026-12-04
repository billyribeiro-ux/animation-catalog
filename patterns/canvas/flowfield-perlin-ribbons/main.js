/**
 * Perlin ribbons. A few hundred three-ply ink strands ride a slowly evolving 2D Perlin
 * curl field: each strand reads the noise angle at its own position, takes a step along
 * it, and a translucent dissolve keeps old ink fading, so the sheet behaves like a
 * long-exposure plotter drawing that never repeats. Strokes go to a half-scale backing
 * canvas that is blitted up, which keeps the software-composited cost low.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RIBBONS = 240; // ribbons plotted at once (each is PLIES strands wide)
const PLIES = 3; // strands per ribbon
const SPEED = 46; // px/s a strand travels along the field
const FLOW_SCALE = 0.0019; // noise frequency per pixel; higher = tighter curls
const DRIFT = 0.05; // how fast the field itself evolves (noise z per second)
const CURL = 1.5; // how far around the circle the noise angle may steer
const FADE_RATE = 0.16; // fraction of ink dissolved per second
const INK_SCALE = 0.6; // backing canvas resolution; lower = softer and cheaper
const WARM_FRAMES = 30; // plot frames rendered once before the loop starts
const INKS = [
  { rgb: '45, 37, 25', alpha: 0.5, width: 1.6 }, // sepia
  { rgb: '37, 49, 88', alpha: 0.46, width: 1.15 }, // indigo
  { rgb: '151, 64, 33', alpha: 0.4, width: 0.95 }, // rust
];
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;

// Classic improved Perlin noise (Ken Perlin, 2002) on a seeded permutation table.
const PERM = new Uint8Array(512);
(() => {
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  let seed = 1337;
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
const plotOut = document.querySelector('[data-plot]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const COUNT = RIBBONS * PLIES;
const X = new Float32Array(COUNT);
const Y = new Float32Array(COUNT);
const PXA = new Float32Array(COUNT);
const PYA = new Float32Array(COUNT);
const LIFE = new Float32Array(COUNT);
const MAXLIFE = new Float32Array(COUNT);
const ZOFF = new Float32Array(COUNT);
const inkOf = new Uint8Array(COUNT);

let W = 1, H = 1, SW = 2, SH = 2;
let speedB = SPEED;
let fsB = FLOW_SCALE;
let fieldZ = 0;
let back = null;
let bctx = null;

const fract = (x) => x - Math.floor(x);
const hash = (n, salt) => fract(Math.sin(n * 12.9898 + salt * 78.233) * 43758.5453);

// All plies of a ribbon share an anchor, a heading for the ply offsets and a lifetime,
// so a ribbon spawns, wanders and dissolves as one bundle of near-parallel strands.
function spawn(i) {
  const ribbon = (i / PLIES) | 0;
  const ply = (i % PLIES) - (PLIES - 1) / 2;
  const ax = hash(ribbon, 1) * SW;
  const ay = hash(ribbon, 2) * SH;
  const oa = hash(ribbon, 3) * TAU;
  const off = ply * 2.4;
  X[i] = ax + Math.cos(oa) * off;
  Y[i] = ay + Math.sin(oa) * off;
  PXA[i] = X[i];
  PYA[i] = Y[i];
  ZOFF[i] = ribbon * 0.31;
  LIFE[i] = MAXLIFE[i];
  inkOf[i] = ribbon % INKS.length;
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  SW = Math.max(2, Math.round(W * INK_SCALE));
  SH = Math.max(2, Math.round(H * INK_SCALE));
  back = document.createElement('canvas');
  back.width = SW;
  back.height = SH;
  bctx = back.getContext('2d');
  bctx.lineCap = 'round';
  speedB = SPEED * INK_SCALE;
  fsB = FLOW_SCALE * INK_SCALE;
  for (let i = 0; i < COUNT; i++) {
    const ribbon = (i / PLIES) | 0;
    MAXLIFE[i] = 6 + hash(ribbon, 4) * 6;
    spawn(i);
    LIFE[i] = hash(ribbon, 5) * MAXLIFE[i];
  }
}

function step(dt) {
  fieldZ += DRIFT * dt;
  for (let i = 0; i < COUNT; i++) {
    if (LIFE[i] <= dt) {
      spawn(i);
      continue;
    }
    LIFE[i] -= dt;
    const ang = perlin3(X[i] * fsB, Y[i] * fsB, fieldZ + ZOFF[i]) * TAU * CURL;
    PXA[i] = X[i];
    PYA[i] = Y[i];
    X[i] += Math.cos(ang) * speedB * dt;
    Y[i] += Math.sin(ang) * speedB * dt;
    if (X[i] < -10 || X[i] > SW + 10 || Y[i] < -10 || Y[i] > SH + 10) spawn(i);
  }
}

function draw(dt) {
  bctx.globalCompositeOperation = 'destination-out';
  bctx.fillStyle = `rgba(0, 0, 0, ${1 - Math.exp(-FADE_RATE * dt)})`;
  bctx.fillRect(0, 0, SW, SH);
  bctx.globalCompositeOperation = 'source-over';
  for (let k = 0; k < INKS.length; k++) {
    const ink = INKS[k];
    bctx.beginPath();
    let any = false;
    for (let i = 0; i < COUNT; i++) {
      if (inkOf[i] !== k) continue;
      if (PXA[i] === X[i] && PYA[i] === Y[i]) continue;
      bctx.moveTo(PXA[i], PYA[i]);
      bctx.lineTo(X[i], Y[i]);
      any = true;
    }
    if (!any) continue;
    bctx.strokeStyle = `rgba(${ink.rgb}, ${ink.alpha})`;
    bctx.lineWidth = ink.width;
    bctx.stroke();
  }
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(back, 0, 0, W, H);
}

const clock = (t) =>
  `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}.${Math.floor((t * 10) % 10)}`;

let last = -1;
let elapsed = 0;

function frame(now) {
  const t = now / 1000;
  const dt = last < 0 ? 0.016 : Math.min(0.12, t - last);
  last = t;
  elapsed += dt;
  step(dt);
  draw(dt);
  if (plotOut) plotOut.textContent = clock(elapsed);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
for (let i = 0; i < WARM_FRAMES; i++) {
  step(0.05);
  draw(0.05);
}
requestAnimationFrame(frame);
