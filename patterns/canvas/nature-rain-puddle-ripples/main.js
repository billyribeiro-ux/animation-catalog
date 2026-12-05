/**
 * Rain on a dark puddle, seen from above. Drop k lands at a seeded position at a seeded
 * moment on a fixed schedule; from that moment its ripple is a pure function of its age —
 * an ease-out expanding crest, a slower inner echo, and a bright splash in the first fifth
 * of a second. Rings are drawn additively, so where they cross, the water brightens on its
 * own. The scene needs no state at all: any frame can be rendered from t alone.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DROP_EVERY = 0.12; // seconds between drops on the schedule
const RIPPLE_LIFE = 2.3; // seconds a ripple lives
const SPLASH_TIME = 0.2; // seconds the bright landing splash lasts
const BIG_SHARE = 0.05; // share of drops that are heavy (wide, slow rings)
const ECHO_FADE = 0.45; // opacity of the inner echo ring relative to the crest
const SPECKS = 44; // drifting glints on the water surface
const READOUT_EVERY = 0.25; // seconds between readout refreshes
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;

function rnd(k, salt) {
  let x = (Math.imul(k ^ 0x9e3779b9, 374761393) + Math.imul(salt ^ 0x85ebca6b, 668265263)) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

let width = 1;
let height = 1;
let backdrop = null;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  // The puddle: near-black water, one warm lamp reflection, one cold sky reflection, silt.
  backdrop = document.createElement('canvas');
  backdrop.width = canvas.width;
  backdrop.height = canvas.height;
  const g = backdrop.getContext('2d');
  g.scale(DPR, DPR);
  const water = g.createLinearGradient(0, 0, width * 0.3, height);
  water.addColorStop(0, '#0d161f');
  water.addColorStop(0.5, '#0a121a');
  water.addColorStop(1, '#060d14');
  g.fillStyle = water;
  g.fillRect(0, 0, width, height);
  const blobs = [
    [0.68, 0.3, 0.34, 'rgba(255, 196, 130, 0.1)'],
    [0.24, 0.72, 0.3, 'rgba(140, 190, 235, 0.08)'],
    [0.85, 0.85, 0.26, 'rgba(255, 214, 150, 0.07)'],
  ];
  for (const [bx, by, br, col] of blobs) {
    const blob = g.createRadialGradient(bx * width, by * height, 0, bx * width, by * height, br * Math.max(width, height));
    blob.addColorStop(0, col);
    blob.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = blob;
    g.fillRect(0, 0, width, height);
  }
  for (let i = 0; i < 130; i++) {
    const sx = rnd(i, 91) * width;
    const sy = rnd(i, 92) * height;
    g.fillStyle = `rgba(160, 190, 210, ${(0.015 + rnd(i, 93) * 0.03).toFixed(3)})`;
    g.fillRect(sx, sy, 1.6, 1.6);
  }
}

function frame(nowMs) {
  const t = nowMs / 1000;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(backdrop, 0, 0);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.globalCompositeOperation = 'lighter';

  // Drifting surface glints.
  for (let i = 0; i < SPECKS; i++) {
    const x = (((rnd(i, 81) * width + 7 * t) % width) + width) % width;
    const y = (((rnd(i, 82) * height + 3.4 * t) % height) + height) % height;
    ctx.globalAlpha = 0.05 + 0.06 * Math.sin(t * (0.6 + rnd(i, 83)) + i);
    ctx.fillStyle = '#bfe0f2';
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  // Ripples: iterate the drop schedule over the last RIPPLE_LIFE seconds.
  const kEnd = Math.floor(t / DROP_EVERY);
  const kStart = Math.max(0, kEnd - Math.ceil(RIPPLE_LIFE / DROP_EVERY));
  ctx.strokeStyle = '#dceeff';
  for (let k = kStart; k <= kEnd; k++) {
    const t0 = k * DROP_EVERY + rnd(k, 1) * DROP_EVERY * 0.6;
    const a = t - t0;
    if (a <= 0 || a >= RIPPLE_LIFE) continue;
    const lifeF = a / RIPPLE_LIFE;
    const big = rnd(k, 2) < BIG_SHARE;
    const maxR = (width + height) * (big ? 0.09 : 0.026 + rnd(k, 3) * 0.02);
    const cx = (0.08 + rnd(k, 4) * 0.84) * width;
    const cy = (0.1 + rnd(k, 5) * 0.8) * height;
    const eased = 1 - (1 - Math.min(1, lifeF)) ** 2.2;
    const r = maxR * eased;
    const crest = Math.max(0, 1 - lifeF) ** 1.6;
    // landing splash: a bright bead that dies in SPLASH_TIME
    if (a < SPLASH_TIME) {
      const s = 1 - a / SPLASH_TIME;
      ctx.globalAlpha = s * (big ? 0.9 : 0.6);
      ctx.fillStyle = '#e8f4fc';
      ctx.beginPath();
      ctx.arc(cx, cy, 1.2 + s * (big ? 3.4 : 1.8), 0, TAU);
      ctx.fill();
    }
    // crest and echo
    ctx.globalAlpha = crest * (big ? 0.95 : 0.8);
    ctx.lineWidth = big ? 2.8 : 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = crest * ECHO_FADE * (big ? 0.95 : 0.8);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.7, 0, TAU);
    ctx.stroke();
    if (big) {
      ctx.globalAlpha = crest * 0.35;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.42, 0, TAU);
      ctx.stroke();
    }
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  if (frame.readoutAt === undefined || t - frame.readoutAt > READOUT_EVERY) {
    frame.readoutAt = t;
    dropsEl.textContent = String(kEnd);
    rateEl.textContent = (2.2 + 0.5 * Math.sin(t * 0.21) + 0.3 * Math.sin(t * 0.07)).toFixed(1);
  }
  requestAnimationFrame(frame);
}

const dropsEl = document.querySelector('[data-drops]');
const rateEl = document.querySelector('[data-rate]');

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
