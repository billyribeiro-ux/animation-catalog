/**
 * Accretion disk around a black hole, with gravitational lensing.
 *
 * About two thousand particles orbit on Keplerian ellipses (omega = K / r^1.5, so the inner
 * edge visibly shears past the outer one). The near half of the disk is drawn as a flattened
 * ellipse passing in front of the shadow; the far half is bent over the top into stacked
 * halos, with a faint secondary arc below - the classic lensed image. The side rotating
 * toward the viewer is beamed brighter and whiter. A thin stream of debris spirals in through
 * the photon ring and fades at the horizon.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HOLE_R = 46;        // shadow radius, px at 720p scale
const DISK_IN = 1.65;     // inner edge of the disk, in shadow radii
const DISK_OUT = 5.1;     // outer edge of the disk, in shadow radii
const SQUASH = 0.3;       // vertical squash of the near-side ellipse
const DISK_COUNT = 2100;  // disk particles
const DEBRIS_COUNT = 130; // infalling debris particles
const SPIN_K = 2600;      // Keplerian constant: omega = SPIN_K / r^1.5, r in px
const BEAMING = 1.0;      // doppler brightness contrast across the disk
const STAR_COUNT = 140;
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let w = 1;
let h = 1;
let u = 1;
let cx = 0;
let cy = 0;
let R = 1;
let bgGrad = null;
let vign = null;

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

const HALO_SPRITE = makeGlow(420, [
  [0, 'rgba(255, 190, 120, 0.5)'],
  [0.3, 'rgba(255, 140, 60, 0.18)'],
  [1, 'rgba(255, 140, 60, 0)'],
]);

const PALETTE = [
  '#4a1602', '#6d2504', '#933407', '#b44a08',
  '#d4650f', '#ef851c', '#ffb254', '#ffdd9c',
];

const stars = new Float32Array(STAR_COUNT * 4);
for (let i = 0; i < STAR_COUNT; i++) {
  stars[i * 4] = Math.random();
  stars[i * 4 + 1] = Math.random();
  stars[i * 4 + 2] = Math.random() * TAU;
  stars[i * 4 + 3] = 0.4 + Math.random() * 1.6;
}

const disk = new Float32Array(DISK_COUNT * 4); // rFactor, phi, tone, size
for (let i = 0; i < DISK_COUNT; i++) {
  const k = i * 4;
  disk[k] = DISK_IN + (DISK_OUT - DISK_IN) * Math.pow(Math.random(), 0.72);
  disk[k + 1] = Math.random() * TAU;
  disk[k + 2] = Math.random();
  disk[k + 3] = 1.2 + Math.random() * 2.1;
}
const debris = new Float32Array(DEBRIS_COUNT * 3); // rFactor, phi, seed
for (let i = 0; i < DEBRIS_COUNT; i++) {
  const k = i * 3;
  debris[k] = 1.8 + Math.random() * (DISK_OUT - 1.8);
  debris[k + 1] = Math.random() * TAU;
  debris[k + 2] = Math.random();
}
const frontX = new Float32Array(DISK_COUNT);
const frontY = new Float32Array(DISK_COUNT);
const frontIdx = new Uint8Array(DISK_COUNT);
const frontA = new Float32Array(DISK_COUNT);
const frontS = new Float32Array(DISK_COUNT);

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.65, Math.min(1.3, Math.min(w / 1280, h / 720)));
  cx = w * 0.6;
  cy = h * 0.46;
  R = HOLE_R * u;
  bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, '#020304');
  bgGrad.addColorStop(1, '#0e0703');
  vign = ctx.createRadialGradient(cx, cy, R * 1.1, cx, cy, Math.max(w, h) * 0.9);
  vign.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vign.addColorStop(1, 'rgba(0, 0, 0, 0.6)');
}

function draw(t, dt) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#d8e2ee';
  for (let i = 0; i < STAR_COUNT; i++) {
    const k = i * 4;
    const tw = 0.5 + 0.5 * Math.sin(t * stars[k + 3] + stars[k + 2]);
    ctx.globalAlpha = 0.1 + 0.3 * tw;
    const s = stars[k + 3] > 1.4 ? 2 : 1;
    ctx.fillRect(stars[k] * w, stars[k + 1] * h, s, s);
  }

  ctx.globalCompositeOperation = 'lighter';
  const hs = Math.min(w, h) * 1.25;
  ctx.globalAlpha = 0.5 + 0.04 * Math.sin(t * 1.3);
  ctx.drawImage(HALO_SPRITE, cx - hs / 2, cy - hs / 2, hs, hs);

  // Update the disk and draw its far half; near-half positions are stored for later.
  for (let i = 0; i < DISK_COUNT; i++) {
    const k = i * 4;
    const nf = disk[k];
    const rpx = nf * R;
    disk[k + 1] += (SPIN_K / (rpx * Math.sqrt(rpx))) * dt;
    const phi = disk[k + 1];
    const c = Math.cos(phi);
    const s = Math.sin(phi);
    const tone = disk[k + 2];
    const base = 0.22 + 0.5 * tone;
    const dbN = (1 + c * BEAMING) / 2;
    const size = disk[k + 3] * u;
    let idx = (tone * 7.99) | 0;
    if (s > 0) {
      idx = Math.min(7, idx + (dbN > 0.8 ? 2 : dbN > 0.5 ? 1 : 0));
      frontX[i] = cx + c * rpx;
      frontY[i] = cy + s * rpx * SQUASH;
      frontIdx[i] = idx;
      frontA[i] = Math.min(1, base * (0.3 + 1.05 * dbN));
      frontS[i] = size;
    } else if (s < -0.02) {
      const m01 = -s;
      const lift = nf - DISK_IN;
      // Far side bent over the top of the shadow.
      const bx = cx + c * R * (1.5 + lift * 0.32);
      const by = cy - R * (1.38 + lift * 0.4) * m01;
      ctx.globalAlpha = Math.min(1, base * 0.8);
      ctx.fillStyle = PALETTE[Math.min(7, idx + 1)];
      ctx.fillRect(bx - size / 2, by - size / 2, size, size * 0.9);
      // Faint secondary image below the shadow, for part of the population.
      if (tone > 0.45) {
        const sy = cy + R * (1.24 + lift * 0.1) * m01;
        const sx = cx + c * R * (1.34 + lift * 0.1);
        ctx.globalAlpha = Math.min(1, base * 0.28);
        ctx.fillRect(sx - size * 0.4, sy - size * 0.35, size * 0.8, size * 0.7);
      }
    } else {
      frontA[i] = -1;
    }
  }

  // The shadow and the photon ring.
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#000000';
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  ctx.fill();

  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = '#ffd9a0';
  ctx.lineWidth = 9 * u;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 1.12, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = '#ffe8c4';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 1.08, 0, TAU);
  ctx.stroke();

  // Near half of the disk passes in front of the shadow.
  for (let i = 0; i < DISK_COUNT; i++) {
    if (frontA[i] < 0) continue;
    ctx.globalAlpha = frontA[i];
    ctx.fillStyle = PALETTE[frontIdx[i]];
    ctx.fillRect(frontX[i] - frontS[i] / 2, frontY[i] - frontS[i] / 2, frontS[i], frontS[i] * 0.9);
  }

  // Debris spiralling in through the photon ring.
  for (let i = 0; i < DEBRIS_COUNT; i++) {
    const k = i * 3;
    const rpx0 = debris[k] * R;
    debris[k + 1] += (SPIN_K / (rpx0 * Math.sqrt(rpx0))) * dt * (1 + debris[k + 2] * 0.3);
    let nf = debris[k] - dt * (0.3 + 2.2 / debris[k]);
    if (nf < DISK_IN * 0.92) {
      nf = DISK_OUT * (0.8 + Math.random() * 0.2);
      debris[k + 1] = Math.random() * TAU;
    }
    debris[k] = nf;
    const fade = Math.min(1, Math.max(0, (nf - 1.02) / 0.7));
    if (fade <= 0) continue;
    const c = Math.cos(debris[k + 1]);
    const s = Math.sin(debris[k + 1]);
    const size = (1 + debris[k + 2] * 1.6) * u;
    ctx.globalAlpha = fade * 0.85;
    ctx.fillStyle = nf < 2.2 ? '#ffe9c0' : nf < 3.2 ? '#ffb254' : '#ef851c';
    ctx.fillRect(cx + c * nf * R - size / 2, cy + s * nf * R * SQUASH - size / 2, size, size);
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = vign;
  ctx.fillRect(0, 0, w, h);
}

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
