/**
 * Ink brush ribbon stroke: pointer sweeps paint a smooth, variable-width calligraphy ribbon
 * smoothed with quadratic midpoint curves—thick and loaded on slow passages or turns, gracefully
 * tapered with subtle dry-brush bristles on brisk sweeps—before drying and fading into washi paper.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MIN_WIDTH = 6; // hairline thickness in px at peak sweep speed
const MAX_WIDTH = 38; // loaded sumi brush thickness in px on slow strokes and turns
const SPEED_SCALE = 3600; // px/s at which the brush narrows toward MIN_WIDTH
const FADE_SECONDS = 5.4; // lifetime in seconds as ink dries and fades back into paper
const SAMPLE_STEP = 5; // px spacing along the smoothed spline for silky ribbon polygons
const WIDTH_SMOOTH = 0.22; // smoothing factor for organic nib pressure transitions
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const nibReadout = document.querySelector('[data-nib]');
const inkReadout = document.querySelector('[data-ink]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

// Build subtle handmade washi fiber pattern once offscreen.
const paperPattern = (() => {
  const tile = document.createElement('canvas');
  tile.width = 160;
  tile.height = 160;
  const tctx = tile.getContext('2d');
  let seed = 9187;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  tctx.strokeStyle = 'rgba(130, 114, 92, 0.065)';
  tctx.lineWidth = 0.8;
  for (let i = 0; i < 65; i++) {
    const x = rand() * 160;
    const y = rand() * 160;
    const len = 8 + rand() * 24;
    const ang = rand() * Math.PI * 2;
    tctx.beginPath();
    tctx.moveTo(x, y);
    tctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    tctx.stroke();
  }
  return ctx.createPattern(tile, 'repeat');
})();

const points = [];
let rawPrev = null;
let lastMid = null;
let smoothWidth = 22;
let strokeId = 0;
let strokeSamples = 0;

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function appendQuadratic(p0, ctrl, p1, tStart, tEnd, speedFactor) {
  const approxLen = Math.hypot(ctrl.x - p0.x, ctrl.y - p0.y) + Math.hypot(p1.x - ctrl.x, p1.y - ctrl.y);
  const steps = Math.max(1, Math.min(48, Math.ceil(approxLen / SAMPLE_STEP)));

  for (let s = 1; s <= steps; s++) {
    const t = s / steps;
    const inv = 1 - t;
    const x = inv * inv * p0.x + 2 * inv * t * ctrl.x + t * t * p1.x;
    const y = inv * inv * p0.y + 2 * inv * t * ctrl.y + t * t * p1.y;

    // Gentle calligraphic swell at stroke entry and decelerating turns, tapering smoothly on brisk runs.
    const ramp = Math.min(1, strokeSamples / 9);
    const wave = 0.88 + 0.12 * Math.sin(strokeSamples * 0.16);
    const targetW = (MIN_WIDTH + (MAX_WIDTH - MIN_WIDTH) * Math.pow(1 - speedFactor, 1.15)) * wave;
    smoothWidth += (targetW - smoothWidth) * WIDTH_SMOOTH;
    const w = Math.max(MIN_WIDTH * 0.7, smoothWidth * (0.35 + 0.65 * ramp));

    points.push({
      x,
      y,
      time: tStart + (tEnd - tStart) * t,
      w,
      id: strokeId,
      dry: Math.max(0, speedFactor - 0.35) / 0.65,
    });
    strokeSamples++;
  }
}

function pushSweep(x, y, nowSec) {
  if (!rawPrev || nowSec - rawPrev.time > 0.32) {
    strokeId++;
    strokeSamples = 0;
    smoothWidth = MAX_WIDTH * 0.82;
    const startPt = { x, y, time: nowSec };
    rawPrev = startPt;
    lastMid = startPt;
    points.push({ x, y, time: nowSec, w: MIN_WIDTH * 0.8, id: strokeId, dry: 0 });
    return;
  }

  const dx = x - rawPrev.x;
  const dy = y - rawPrev.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return;

  const dt = Math.max(0.01, nowSec - rawPrev.time);
  const rawSpeed = dist / dt;
  const speedFactor = Math.min(0.88, rawSpeed / SPEED_SCALE);

  const mid = {
    x: (rawPrev.x + x) * 0.5,
    y: (rawPrev.y + y) * 0.5,
    time: (rawPrev.time + nowSec) * 0.5,
  };

  // True quadratic midpoint spline produces silky calligraphic sweeps with zero corner kinks.
  appendQuadratic(lastMid, rawPrev, mid, lastMid.time, mid.time, speedFactor);
  // Extend softly to the live pointer tip so resting brush tips pool with rich wet ink.
  const tipTarget = { x, y, time: nowSec };
  appendQuadratic(mid, mid, tipTarget, mid.time, nowSec, speedFactor * 0.55);

  rawPrev = tipTarget;
  lastMid = tipTarget;

  nibReadout.textContent = `${smoothWidth.toFixed(1)}px`;
  inkReadout.textContent = smoothWidth > 20 ? 'Wet Sumi' : 'Tapered Sweep';
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  pushSweep(event.clientX - rect.left, event.clientY - rect.top, performance.now() / 1000);
});

stage.addEventListener('pointerleave', () => {
  rawPrev = null;
  lastMid = null;
});

new ResizeObserver(resize).observe(stage);
resize();

function drawGuides() {
  if (paperPattern) {
    ctx.fillStyle = paperPattern;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.strokeStyle = 'rgba(25, 23, 20, 0.055)';
  ctx.lineWidth = 1;
  const cols = 6;
  for (let i = 1; i < cols; i++) {
    const x = Math.round((width / cols) * i) + 0.5;
    ctx.beginPath();
    ctx.moveTo(x, 42);
    ctx.lineTo(x, height - 42);
    ctx.stroke();
  }
}

function frame(now) {
  const nowSec = now / 1000;
  ctx.clearRect(0, 0, width, height);
  drawGuides();

  while (points.length && nowSec - points[0].time > FADE_SECONDS) {
    points.shift();
  }

  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (a.id !== b.id) continue;

    const age = (nowSec - b.time) / FADE_SECONDS;
    if (age >= 1) continue;

    // Ink stays rich jet-sumi while wet, then gradually warms/dries and fades into paper.
    const wetness = Math.max(0, 1 - age * 1.15);
    const alpha = Math.pow(1 - age, 1.4) * 0.94;
    const shade = Math.round(18 + (1 - wetness) * 46);
    const warmR = Math.round(shade + (1 - wetness) * 8);
    const warmB = Math.round(shade - (1 - wetness) * 4);

    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 0.2) continue;
    const nx = -dy / len;
    const ny = dx / len;

    const tailScale = Math.min(1, (1 - age) * 2.4);
    const rA = a.w * 0.5 * tailScale;
    const rB = b.w * 0.5 * tailScale;

    // Soft outer ink-bleed halo into absorbent paper fibers
    if (alpha > 0.14) {
      ctx.fillStyle = `rgba(${warmR}, ${shade}, ${warmB}, ${(alpha * 0.14).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(a.x + nx * (rA + 2.4), a.y + ny * (rA + 2.4));
      ctx.lineTo(b.x + nx * (rB + 2.4), b.y + ny * (rB + 2.4));
      ctx.lineTo(b.x - nx * (rB + 2.4), b.y - ny * (rB + 2.4));
      ctx.lineTo(a.x - nx * (rA + 2.4), a.y - ny * (rA + 2.4));
      ctx.closePath();
      ctx.fill();
    }

    // Core calligraphic ink ribbon segment
    ctx.fillStyle = `rgba(${warmR}, ${shade}, ${warmB}, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(a.x + nx * rA, a.y + ny * rA);
    ctx.lineTo(b.x + nx * rB, b.y + ny * rB);
    ctx.lineTo(b.x - nx * rB, b.y - ny * rB);
    ctx.lineTo(a.x - nx * rA, a.y - ny * rA);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.arc(b.x, b.y, rB, 0, Math.PI * 2);
    ctx.fill();

    // Subtle dry-brush bristle streaks on rapid sweeps
    if (b.dry > 0.14 && alpha > 0.1) {
      ctx.strokeStyle = `rgba(${warmR}, ${shade}, ${warmB}, ${(alpha * 0.34).toFixed(3)})`;
      ctx.lineWidth = 1.1;
      for (const side of [-1, 1]) {
        const offA = side * (rA + 2.6);
        const offB = side * (rB + 2.8);
        ctx.beginPath();
        ctx.moveTo(a.x + nx * offA, a.y + ny * offA);
        ctx.lineTo(b.x + nx * offB, b.y + ny * offB);
        ctx.stroke();
      }
    }
  }

  if (!points.length) {
    inkReadout.textContent = 'Ready';
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
