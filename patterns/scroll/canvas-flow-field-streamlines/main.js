/**
 * Flow-field streamlines scrubbed by scroll.
 *
 * A seeded value-noise field gives every point of the frame a direction. A few thousand
 * particles integrate along the field each frame and leave fading streaklines behind. The
 * field's evolution, curl, drift heading and speed are keyed to scroll progress across three
 * chapters, so scrubbing bends the whole plume between states. ScrollTrigger hands over the
 * progress and the very next animation frame draws it — no tween sits between scroll and
 * pixels, so captured frames always show the exact scrolled state.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PARTICLES = 2200; // streamline seeds alive at once
const FIELD_SCALE = 0.00155; // spatial frequency of the noise field
const EVOLUTION = 3.6; // how far the field evolves across the full scroll
const BASE_SPEED = 38; // px/s along the field before the chapter boost
const TRAIL_FADE = 0.085; // per-frame alpha of the fading pass (longer trails = lower)
const JUMP_FADE = 0.35; // stronger fade used right after a big scroll jump
const JUMP_FRAMES = 6; // how many frames the stronger fade lasts
const LIFE = [2.0, 5.2]; // seconds a particle lives before it respawns
const CURL = [2.4, 3.6, 1.7]; // radians of noise sweep per chapter
const DRIFT = [0.12, 1.05, 1.85]; // base heading per chapter, radians
const BOOST = [1.0, 1.35, 2.6]; // speed multiplier per chapter
const PALETTES = [
  // three stroke tones per chapter
  ['#9fc3d6', '#5e88a3', '#e4edf3'],
  ['#ff8a5c', '#e4a96a', '#ffd9b0'],
  ['#ffb45e', '#ff7a3c', '#ffe3c2'],
];
const WINDOWS = [[-0.06, 0.3], [0.36, 0.62], [0.7, 1.06]]; // caption visibility windows
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 2;
let height = 2;

// Seeded permutation table for value noise.
let seedState = 1337;
const seededRandom = () => {
  seedState = (seedState * 16807) % 2147483647;
  return seedState / 2147483647;
};
const perm = new Uint8Array(512);
{
  const base = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(seededRandom() * (i + 1));
    [base[i], base[j]] = [base[j], base[i]];
  }
  for (let i = 0; i < 512; i++) perm[i] = base[i & 255];
}
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const mixNum = (a, b, t) => a + (b - a) * t;
const clamp01 = (t) => Math.max(0, Math.min(1, t));
const smooth01 = (t) => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};

function cornerHash(ix, iy, iz) {
  return (perm[(perm[(perm[ix & 255] + iy) & 255] + iz) & 255] / 255) * 2 - 1;
}
function noise3(x, y, z) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const u = fade(x - ix);
  const v = fade(y - iy);
  const w = fade(z - iz);
  const v000 = cornerHash(ix, iy, iz);
  const v100 = cornerHash(ix + 1, iy, iz);
  const v010 = cornerHash(ix, iy + 1, iz);
  const v110 = cornerHash(ix + 1, iy + 1, iz);
  const v001 = cornerHash(ix, iy, iz + 1);
  const v101 = cornerHash(ix + 1, iy, iz + 1);
  const v011 = cornerHash(ix, iy + 1, iz + 1);
  const v111 = cornerHash(ix + 1, iy + 1, iz + 1);
  return mixNum(
    mixNum(mixNum(v000, v100, u), mixNum(v010, v110, u), v),
    mixNum(mixNum(v001, v101, u), mixNum(v011, v111, u), v),
    w
  );
}
function fbm(x, y, z) {
  return noise3(x, y, z) * 0.66 + noise3(x * 2.13, y * 2.13, z * 1.71) * 0.34;
}

// Chapter weights: progress 0..1 across three chapters, smooth blends between.
function chapterWeights(p) {
  const x = p * 2;
  const w0 = 1 - smooth01(x);
  const w2 = smooth01(x - 1);
  return [w0, 1 - w0 - w2, w2];
}
const mixKey = (keys, w) => keys[0] * w[0] + keys[1] * w[1] + keys[2] * w[2];

function flowAngle(x, y, p, w) {
  const n = fbm(x * FIELD_SCALE, y * FIELD_SCALE, p * EVOLUTION);
  return mixKey(DRIFT, w) + n * mixKey(CURL, w) * Math.PI;
}

// Hex palettes parsed once, then mixed per frame between chapters.
const RGB = PALETTES.map((pal) =>
  pal.map((hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)])
);
function bucketColor(bucket, w) {
  const out = [0, 0, 0];
  for (let ch = 0; ch < 3; ch++) {
    out[ch] = Math.round(RGB[0][bucket][ch] * w[0] + RGB[1][bucket][ch] * w[1] + RGB[2][bucket][ch] * w[2]);
  }
  return `rgb(${out[0]},${out[1]},${out[2]})`;
}

// Particles: x, y, prevX, prevY, life — plus a tone bucket for batched strokes.
const parts = new Float32Array(PARTICLES * 5);
const tone = new Uint8Array(PARTICLES);
function respawn(i) {
  const x = seededRandom() * width;
  const y = seededRandom() * height;
  const o = i * 5;
  parts[o] = x;
  parts[o + 1] = y;
  parts[o + 2] = x;
  parts[o + 3] = y;
  parts[o + 4] = LIFE[0] + seededRandom() * (LIFE[1] - LIFE[0]);
  tone[i] = Math.floor(seededRandom() * 3);
}

let progress = 0;
let fadeBoost = 0;
let lastNow = 0;

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;
  const w = chapterWeights(progress);
  const speed = BASE_SPEED * mixKey(BOOST, w);

  // Fading pass: erases old streaks; a stronger pass washes a chapter jump clean.
  fadeBoost = Math.max(0, fadeBoost - 1);
  ctx.globalAlpha = 1;
  ctx.fillStyle = fadeBoost > 0 ? `rgba(9,13,18,${JUMP_FADE})` : `rgba(9,13,18,${TRAIL_FADE})`;
  ctx.fillRect(0, 0, width, height);

  const buckets = [new Path2D(), new Path2D(), new Path2D()];
  for (let i = 0; i < PARTICLES; i++) {
    const o = i * 5;
    const x = parts[o];
    const y = parts[o + 1];
    const a = flowAngle(x, y, progress, w);
    const variation = 0.6 + 0.8 * ((i * 0.6180339887) % 1);
    const nx = x + Math.cos(a) * speed * variation * dt;
    const ny = y + Math.sin(a) * speed * variation * dt;
    parts[o + 2] = x;
    parts[o + 3] = y;
    parts[o] = nx;
    parts[o + 1] = ny;
    parts[o + 4] -= dt;
    buckets[tone[i]].moveTo(x, y);
    buckets[tone[i]].lineTo(nx, ny);
    if (parts[o + 4] <= 0 || nx < -24 || nx > width + 24 || ny < -24 || ny > height + 24) respawn(i);
  }
  ctx.lineWidth = 1.15;
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.8;
  for (let b = 0; b < 3; b++) {
    ctx.strokeStyle = bucketColor(b, w);
    ctx.stroke(buckets[b]);
  }
  requestAnimationFrame(frame);
}

function updateCaptions(p) {
  for (let i = 0; i < captions.length; i++) {
    const a = WINDOWS[i][0];
    const b = WINDOWS[i][1];
    const fin = smooth01((p - a) / 0.06);
    const fout = 1 - smooth01((p - b) / 0.08);
    const alpha = Math.min(fin, fout);
    const el = captions[i];
    el.style.opacity = alpha.toFixed(3);
    el.style.visibility = alpha > 0.001 ? 'visible' : 'hidden';
    el.style.transform = `translate3d(0, ${((1 - fin) * 14).toFixed(1)}px, 0)`;
  }
}

function layout() {
  width = Math.max(2, window.innerWidth);
  height = Math.max(2, window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#090d12';
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < PARTICLES; i++) respawn(i);
}

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    const next = self.progress;
    if (Math.abs(next - progress) > 0.04) fadeBoost = JUMP_FRAMES;
    progress = next;
    readout.textContent = String(Math.round(progress * 100)).padStart(3, '0');
    fill.style.transform = `scaleX(${progress.toFixed(4)})`;
    updateCaptions(progress);
  },
});

window.addEventListener('resize', layout);
layout();
updateCaptions(0); // show chapter one before the first scroll event fires
requestAnimationFrame((now) => {
  lastNow = now;
  requestAnimationFrame(frame);
});
