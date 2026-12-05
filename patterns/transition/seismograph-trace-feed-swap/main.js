/**
 * Seismograph trace feed swap.
 *
 * One jagged ink trace scratches across the frame from top to bottom while the ruled paper
 * feeds through. The trace IS the wipe boundary: the incoming view prints above the line
 * while the outgoing view holds below it. Amplitude builds, peaks and decays along the pass
 * the way a quake arrives, and the whole pass ends about 1.15 s after the click.
 */

// --- Tunables ---------------------------------------------------------------------------------
const START_MS = 60; // delay after the click before the stylus touches paper
const PASS_MS = 1000; // how long the trace takes to cross the frame
const MAX_AMP = 118; // peak half-height of the jagged trace, px
const BASE_AMP = 10; // resting jitter, px
const TOOTH_PX = 18; // spacing of the trace's random control points
const FEED_PX = 150; // how far the ruled paper feeds during the pass
const FADE_MS = 120; // ink fade after the trace leaves the page
// ----------------------------------------------------------------------------------------------

const views = {
  log: document.querySelector('[data-view="log"]'),
  field: document.querySelector('[data-view="field"]'),
};
const rules = document.querySelector('[data-rules]');
const canvas = document.querySelector('[data-trace]');
const ctx = canvas.getContext('2d');
const trigger = document.querySelector('#trigger');
const backBtn = document.querySelector('#return-btn');

let W = 1;
let H = 1;
let ctrl = [];
let running = false;
let cur = 'log';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const outCubic = (t) => 1 - (1 - t) ** 3;

function measure() {
  W = window.innerWidth;
  H = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function seedNoise() {
  ctrl = [];
  const n = Math.ceil(W / TOOTH_PX) + 3;
  for (let i = 0; i < n; i++) ctrl.push(Math.random() * 2 - 1);
}

function jagAt(x) {
  const f = x / TOOTH_PX;
  const i = Math.max(0, Math.min(ctrl.length - 2, Math.floor(f)));
  const t = f - i;
  return ctrl[i] * (1 - t) + ctrl[i + 1] * t;
}

function run() {
  if (running) return;
  running = true;
  const next = cur === 'log' ? 'field' : 'log';
  const nextEl = views[next];
  const curEl = views[cur];
  measure();
  seedNoise();
  nextEl.style.visibility = 'visible';
  nextEl.style.zIndex = '2';
  nextEl.style.clipPath = `polygon(0px 0px, ${W}px 0px, ${W}px 0px, 0px 0px)`;
  const t0 = performance.now() + START_MS;

  const frame = (now) => {
    const el = now - t0;
    if (el < 0) {
      requestAnimationFrame(frame);
      return;
    }
    const p = clamp01(el / PASS_MS);
    const traceY = -80 + (H + 170) * p;
    const amp = BASE_AMP + MAX_AMP * Math.sin(Math.PI * p) ** 1.4;

    // Clip the incoming view to everything above the jagged trace line.
    const pts = ['0px 0px', `${W}px 0px`];
    const y0 = traceY + jagAt(0) * amp;
    pts.push(`0px ${y0.toFixed(1)}px`);
    for (let x = TOOTH_PX; x < W; x += TOOTH_PX) {
      pts.push(`${x}px ${(traceY + jagAt(x) * amp).toFixed(1)}px`);
    }
    pts.push(`${W}px ${(traceY + jagAt(W) * amp).toFixed(1)}px`);
    nextEl.style.clipPath = `polygon(${pts.join(',')})`;

    // The ink itself: a soft dark halo under a bright amber core.
    ctx.clearRect(0, 0, W, H);
    const ink = p >= 1 ? 1 - clamp01((el - PASS_MS) / FADE_MS) : 1;
    if (ink > 0.01) {
      ctx.beginPath();
      ctx.moveTo(0, y0);
      for (let x = TOOTH_PX; x <= W + TOOTH_PX; x += TOOTH_PX) {
        const cx = Math.min(x, W);
        ctx.lineTo(cx, traceY + jagAt(cx) * amp);
      }
      ctx.lineJoin = 'round';
      ctx.strokeStyle = `rgba(18, 14, 9, ${0.38 * ink})`;
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 179, 71, ${ink})`;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Paper feeds through the drum while the needle writes.
    rules.style.backgroundPosition = `0px ${(outCubic(p) * FEED_PX).toFixed(1)}px`;

    if (el < PASS_MS + FADE_MS) {
      requestAnimationFrame(frame);
      return;
    }
    ctx.clearRect(0, 0, W, H);
    nextEl.style.clipPath = 'none';
    nextEl.style.zIndex = '1';
    curEl.style.visibility = 'hidden';
    curEl.style.clipPath = 'none';
    rules.style.backgroundPosition = '0px 0px';
    cur = next;
    running = false;
  };
  requestAnimationFrame(frame);
}

trigger.addEventListener('click', run);
backBtn.addEventListener('click', run);
window.addEventListener('resize', measure);
