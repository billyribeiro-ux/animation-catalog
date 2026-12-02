/**
 * Fourier Epicycles Draw.
 * Computes the complex Discrete Fourier Transform of a closed geometric rosette emblem
 * and animates nested rotating epicycle circles tracing the glowing contour in real time.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SAMPLES = 160; // contour sample count for the DFT
const HARMONICS = 28; // number of strongest epicycles to draw
const CYCLE_SECONDS = 9.0; // seconds per full closed-loop trace
const WARMUP_PHASE = 0.38; // initial progress along the contour on load
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;

// Build a sculpted closed geometric emblem (five-pointed lotus-star crest)
const ptsRe = new Float32Array(SAMPLES);
const ptsIm = new Float32Array(SAMPLES);
for (let i = 0; i < SAMPLES; i++) {
  const t = (i / SAMPLES) * Math.PI * 2;
  const r = 0.68 + 0.28 * Math.cos(5 * t) - 0.14 * Math.cos(10 * t) + 0.08 * Math.sin(15 * t);
  ptsRe[i] = Math.cos(t) * r;
  ptsIm[i] = Math.sin(t) * r;
}

// Complex DFT
const epicycles = [];
for (let k = 0; k < SAMPLES; k++) {
  let re = 0;
  let im = 0;
  const freq = k <= SAMPLES / 2 ? k : k - SAMPLES;
  for (let n = 0; n < SAMPLES; n++) {
    const phi = (2 * Math.PI * freq * n) / SAMPLES;
    const c = Math.cos(phi);
    const s = Math.sin(phi);
    re += ptsRe[n] * c + ptsIm[n] * s;
    im += ptsIm[n] * c - ptsRe[n] * s;
  }
  re /= SAMPLES;
  im /= SAMPLES;
  const amp = Math.hypot(re, im);
  const phase = Math.atan2(im, re);
  epicycles.push({ freq, amp, phase });
}
epicycles.sort((a, b) => b.amp - a.amp);
const active = epicycles.slice(0, HARMONICS);

function evalPoint(theta) {
  let x = 0;
  let y = 0;
  for (let i = 0; i < active.length; i++) {
    const e = active[i];
    const a = e.freq * theta + e.phase;
    x += e.amp * Math.cos(a);
    y += e.amp * Math.sin(a);
  }
  return [x, y];
}

function draw(nowSec) {
  ctx.fillStyle = '#0a0e18';
  ctx.fillRect(0, 0, width, height);

  const cx = width * 0.64;
  const cy = height * 0.5;
  const scale = Math.min(width * 0.27, height * 0.36);

  const progress = ((nowSec / CYCLE_SECONDS) + WARMUP_PHASE) % 1;
  const theta = progress * Math.PI * 2;

  // Faint blueprint crosshair
  ctx.strokeStyle = 'rgba(108, 229, 232, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - scale * 1.15, cy);
  ctx.lineTo(cx + scale * 1.15, cy);
  ctx.moveTo(cx, cy - scale * 1.15);
  ctx.lineTo(cx, cy + scale * 1.15);
  ctx.stroke();

  // Persistent glowing path trailing behind the pen tip
  const steps = 180;
  ctx.lineCap = 'round';
  for (let s = 1; s <= steps; s++) {
    const t0 = theta - ((steps - s + 1) / steps) * Math.PI * 2;
    const t1 = theta - ((steps - s) / steps) * Math.PI * 2;
    const [x0, y0] = evalPoint(t0);
    const [x1, y1] = evalPoint(t1);
    const fade = s / steps;
    ctx.beginPath();
    ctx.moveTo(cx + x0 * scale, cy + y0 * scale);
    ctx.lineTo(cx + x1 * scale, cy + y1 * scale);
    ctx.strokeStyle = '#6ce5e8';
    ctx.globalAlpha = 0.08 + fade * fade * 0.92;
    ctx.lineWidth = 1 + fade * 2.4;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Nested epicycle circles and rotating radius vectors
  let x = cx;
  let y = cy;
  for (let i = 0; i < active.length; i++) {
    const e = active[i];
    const r = e.amp * scale;
    const a = e.freq * theta + e.phase;
    const nx = x + r * Math.cos(a);
    const ny = y + r * Math.sin(a);

    if (r > 1.5) {
      ctx.strokeStyle = 'rgba(237, 241, 249, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(255, 209, 102, 0.65)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(nx, ny);
    ctx.stroke();

    x = nx;
    y = ny;
  }

  // Pen tip highlight
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y, 4.5, 0, Math.PI * 2);
  ctx.fill();
}

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  draw(0);
}

resize();
new ResizeObserver(resize).observe(hero);

function frame(now) {
  draw(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
