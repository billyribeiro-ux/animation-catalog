/**
 * Modular times-table chord envelope.
 *
 * Places POINTS dots evenly on a circle and joins i to (i*q) mod POINTS. As the multiplier q
 * drifts the straight chords sweep out an envelope: a cardioid at q = 2, a nephroid at q = 3.
 * The whole figure rotates slowly and the multiplier oscillates through the cardioid-nephroid
 * range, so the envelope blooms and folds continuously.
 */

// --- Tunables ---------------------------------------------------------------------------------
const POINTS = 220; // dots around the circle; chords connect i to i*q mod POINTS
const Q_MIN = 1.6; // lowest multiplier the drift reaches
const Q_MAX = 3.4; // highest multiplier the drift reaches
const DRIFT_SECONDS = 11; // seconds for one full down-and-up sweep of the multiplier
const SPIN = 0.05; // radians per second of slow figure rotation
const CHORD_ALPHA = 0.5; // opacity of each chord
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const qEl = document.querySelector('[data-q]');
const envelopeEl = document.querySelector('[data-envelope]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let cx = 0;
let cy = 0;
let radius = 100;
let halo = null;

// Chords bucketed into hue families so the software compositor strokes 24 paths, not POINTS.
const HUE_BUCKETS = 24;
const chordBuckets = [];
for (let b = 0; b < HUE_BUCKETS; b++) chordBuckets.push([]);
for (let i = 0; i < POINTS; i++) {
  const bucket = Math.floor((i / POINTS) * HUE_BUCKETS) % HUE_BUCKETS;
  chordBuckets[bucket].push(i);
}
const hueOfBucket = (b) => 168 + (b / HUE_BUCKETS) * 200; // teal through violet to rose

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx = width >= 900 ? width * 0.66 : width * 0.5;
  cy = height * 0.5;
  radius = Math.min(width * (width >= 900 ? 0.36 : 0.42), height * 0.4);
  halo = ctx.createRadialGradient(cx, cy, radius * 0.2, cx, cy, radius * 1.5);
  halo.addColorStop(0, 'rgba(125, 232, 216, 0.07)');
  halo.addColorStop(1, 'rgba(11, 14, 20, 0)');
}

function render(now) {
  const t = now % DRIFT_SECONDS;
  // Smooth ping-pong of the multiplier through the cardioid/nephroid range.
  const wave = 0.5 - 0.5 * Math.cos((t / DRIFT_SECONDS) * Math.PI * 2);
  const q = Q_MIN + (Q_MAX - Q_MIN) * wave;
  const spin = now * SPIN;

  ctx.fillStyle = '#0b0e14';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, width, height);

  const cos = Math.cos(spin);
  const sin = Math.sin(spin);
  const point = (i) => {
    const a = (i / POINTS) * Math.PI * 2;
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    return [cx + x * cos - y * sin, cy + x * sin + y * cos];
  };

  // Chords, batched by hue bucket.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineWidth = 1;
  ctx.globalAlpha = CHORD_ALPHA;
  for (let b = 0; b < HUE_BUCKETS; b++) {
    const list = chordBuckets[b];
    ctx.strokeStyle = `hsl(${hueOfBucket(b).toFixed(0)}, 85%, 64%)`;
    ctx.beginPath();
    for (const i of list) {
      const [x0, y0] = point(i);
      const j = Math.round(i * q) % POINTS;
      const [x1, y1] = point(j);
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Rim and dots.
  ctx.strokeStyle = 'rgba(238, 241, 246, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(238, 241, 246, 0.75)';
  const dot = Math.max(1.6, radius * 0.011);
  for (let i = 0; i < POINTS; i++) {
    const [x, y] = point(i);
    ctx.fillRect(x - dot / 2, y - dot / 2, dot, dot);
  }

  qEl.textContent = `\u00d7${q.toFixed(2)}`;
  envelopeEl.textContent =
    q < 2.4 ? 'cardioid envelope \u00b7 one cusp loop' : q < 3.0 ? 'between cardioid and nephroid' : 'nephroid envelope \u00b7 two cusp loops';
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
