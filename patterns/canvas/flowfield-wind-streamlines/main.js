/**
 * Wind streamlines. Particles advect through a steady west wind with a potential-flow
 * term for each circular island (the 2D doublet that makes flow skirt a cylinder), a
 * slow meander and a whisper of noise. Strokes are inked onto a backing canvas that is
 * gently lifted each frame, so the chart shows living streamlines; speed decides the
 * ink colour, calm indigo through fast rust. Islands are DOM so their labels stay crisp.
 */

// --- Tunables ---------------------------------------------------------------------------------
const U = 118; // free-stream wind, px/s
const MEANDER = 0.24; // strength of the slow vertical sway of the wind
const STREAMS = 640; // advected particles drawing the chart
const FADE_RATE = 0.3; // fraction of ink lifted per second
const INK_SCALE = 0.7; // backing canvas resolution factor
const WARM_FRAMES = 30; // chart frames rendered once before the loop starts
const ISLANDS = [
  { fx: 0.3, fy: 0.6, fr: 0.115, name: 'Alder Isle' },
  { fx: 0.6, fy: 0.34, fr: 0.08, name: 'Brack Skerry' },
  { fx: 0.79, fy: 0.72, fr: 0.058, name: 'Cinder Rock' },
];
const BUCKETS = [
  { c: 'rgba(66, 84, 118, 0.3)', w: 1 }, // calm — slate indigo
  { c: 'rgba(23, 100, 109, 0.38)', w: 1.15 }, // steady — teal
  { c: 'rgba(162, 74, 38, 0.5)', w: 1.35 }, // fast — rust
];
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const knOut = document.querySelector('[data-kn]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Improved Perlin noise, seeded — a whisper of turbulence on top of the potential flow.
const PERM = new Uint8Array(512);
(() => {
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  let seed = 4242;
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

const COUNT = STREAMS;
const X = new Float32Array(COUNT);
const Y = new Float32Array(COUNT);
const PXA = new Float32Array(COUNT);
const PYA = new Float32Array(COUNT);
const AGE = new Float32Array(COUNT);
const BK = new Uint8Array(COUNT);

let W = 1, H = 1, SW = 2, SH = 2;
let back = null;
let bctx = null;
let islesBuilt = false;
const field = { x: 0, y: 0 };

function buildIsles() {
  if (islesBuilt) return;
  islesBuilt = true;
  for (const is of ISLANDS) {
    const el = document.createElement('div');
    el.className = 'isle';
    const label = document.createElement('span');
    label.textContent = is.name;
    el.appendChild(label);
    hero.appendChild(el);
    is.el = el;
  }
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
  buildIsles();
  for (const is of ISLANDS) {
    is.ix = is.fx * W;
    is.iy = is.fy * H;
    is.R = is.fr * Math.min(W, H);
    is.R2 = is.R * is.R;
    is.inside2 = is.R2 * 0.96;
    is.el.style.left = `${Math.round(is.ix - is.R)}px`;
    is.el.style.top = `${Math.round(is.iy - is.R)}px`;
    is.el.style.width = `${Math.round(is.R * 2)}px`;
    is.el.style.height = `${Math.round(is.R * 2)}px`;
  }
  for (let i = 0; i < COUNT; i++) {
    X[i] = Math.random() * W;
    Y[i] = Math.random() * H;
    PXA[i] = X[i];
    PYA[i] = Y[i];
    AGE[i] = Math.random() * 10;
    BK[i] = 1;
  }
}

// Free stream + doublet per island. Returns false when the point sits inside land.
function wind(x, y, t) {
  let u = U;
  let v = MEANDER * U * Math.sin(t * 0.16 + y * 0.003) + perlin3(x * 0.0038, y * 0.0038, t * 0.06) * 10;
  for (let k = 0; k < ISLANDS.length; k++) {
    const is = ISLANDS[k];
    const dx = x - is.ix, dy = y - is.iy;
    const r2 = dx * dx + dy * dy;
    if (r2 < is.inside2) return false;
    const rr = Math.max(r2, is.R2);
    const k2 = is.R2 / rr;
    const inv = 1 / rr;
    u += -U * k2 * (dx * dx - dy * dy) * inv;
    v += -2 * U * k2 * dx * dy * inv;
  }
  field.x = u;
  field.y = v;
  return true;
}

function step(dt, t) {
  for (let i = 0; i < COUNT; i++) {
    AGE[i] += dt;
    const alive = wind(X[i], Y[i], t);
    if (!alive || X[i] > W + 14 || AGE[i] > 24) {
      X[i] = -12 - Math.random() * 60;
      Y[i] = Math.random() * H;
      PXA[i] = X[i];
      PYA[i] = Y[i];
      AGE[i] = 0;
      continue;
    }
    PXA[i] = X[i];
    PYA[i] = Y[i];
    X[i] += field.x * dt;
    Y[i] += field.y * dt;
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
let elapsed = 0;

function frame(now) {
  const t = now / 1000;
  const dt = last < 0 ? 0.016 : Math.min(0.12, t - last);
  last = t;
  elapsed += dt;
  step(dt, elapsed);
  draw(dt);
  if (knOut) knOut.textContent = (U / 10 + Math.sin(elapsed * 0.16) * 2.2).toFixed(1);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
for (let i = 0; i < WARM_FRAMES; i++) {
  step(0.05, i * 0.05);
  draw(0.05);
}
requestAnimationFrame(frame);
