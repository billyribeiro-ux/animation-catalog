/**
 * Smooth calligraphic signature pad.
 *
 * Renders velocity-tapered quadratic Bezier ink strokes onto a high-DPI 2D canvas. Visitors
 * can draw freely with pointer events or trigger a smoothly choreographed multi-stroke
 * cursive signature playback driven by GSAP.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MIN_WIDTH = 2.0; // hairline stroke width in px on fast pen travel
const MAX_WIDTH = 5.6; // bold stroke width in px on slow downstrokes
const SMOOTHING = 0.72; // width interpolation damping between consecutive points
const PLAYBACK_DURATION = 2.05; // seconds to draw the full calligraphic signature
const INK_DEFAULT = '#122a52'; // default fountain pen ink color
// ---------------------------------------------------------------------------------------------

const stageEl = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const nibEl = document.querySelector('[data-nib]');
const badgeEl = document.querySelector('[data-badge]');
const statusEl = document.querySelector('[data-status]');
const hintEl = document.querySelector('[data-hint]');
const meterEl = document.querySelector('[data-meter]');
const pctEl = document.querySelector('[data-pct]');
const signBtn = document.querySelector('[data-sign]');
const clearBtn = document.querySelector('[data-clear]');
const swatchBtns = [...document.querySelectorAll('.swatch')];

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let inkColor = INK_DEFAULT;
let strokes = [];
let drawing = false;
let currentStroke = null;
let playbackTween = null;

// Normalized (0..1) multi-stroke calligraphic signature ("Clara L." + expressive underline).
const SCRIPT_STROKES = [
  // Stroke 1: Flowing "Clara"
  [
    [0.24, 0.28], [0.16, 0.25], [0.10, 0.36], [0.09, 0.56], [0.13, 0.72], [0.22, 0.72],
    [0.28, 0.54], [0.33, 0.24], [0.30, 0.20], [0.26, 0.45], [0.27, 0.69], [0.33, 0.70],
    [0.39, 0.57], [0.37, 0.50], [0.33, 0.58], [0.35, 0.69], [0.41, 0.65], [0.45, 0.52],
    [0.48, 0.67], [0.53, 0.53], [0.57, 0.52], [0.54, 0.67], [0.60, 0.69], [0.66, 0.54],
    [0.64, 0.49], [0.60, 0.59], [0.63, 0.68], [0.71, 0.63],
  ],
  // Stroke 2: Capital "L" & flourish
  [
    [0.77, 0.24], [0.74, 0.48], [0.71, 0.68], [0.76, 0.71], [0.85, 0.68], [0.91, 0.63],
  ],
  // Stroke 3: Sweeping underline flourish
  [
    [0.14, 0.82], [0.36, 0.78], [0.62, 0.76], [0.86, 0.79],
  ],
];

function subdivide(pts, steps = 8) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1[0] +
          (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y =
        0.5 *
        (2 * p1[1] +
          (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      out.push({ x, y });
    }
  }
  const last = pts[pts.length - 1];
  out.push({ x: last[0], y: last[1] });
  return out;
}

const DENSE_SCRIPT = SCRIPT_STROKES.map((s) => subdivide(s, 7));
const TOTAL_SCRIPT_PTS = DENSE_SCRIPT.reduce((acc, s) => acc + s.length, 0);

function resize() {
  width = Math.max(1, stageEl.clientWidth);
  height = Math.max(1, stageEl.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  redrawAll();
}

function drawVariableStroke(points, color) {
  if (points.length < 2) return;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;

  let prevWidth = (MIN_WIDTH + MAX_WIDTH) * 0.5;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    // Thicker on downward strokes and slower moves, finer on fast upstrokes.
    const downBias = dy > 0 ? 1.18 : 0.78;
    const speedFactor = Math.max(0, Math.min(1, 1 - dist / 22));
    const targetW = (MIN_WIDTH + (MAX_WIDTH - MIN_WIDTH) * speedFactor) * downBias;
    const w = prevWidth * SMOOTHING + targetW * (1 - SMOOTHING);
    prevWidth = w;

    ctx.beginPath();
    ctx.lineWidth = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH * 1.15, w));
    if (i === 1) {
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    } else {
      const prev = points[i - 2];
      const mid1x = (prev.x + a.x) * 0.5;
      const mid1y = (prev.y + a.y) * 0.5;
      const mid2x = (a.x + b.x) * 0.5;
      const mid2y = (a.y + b.y) * 0.5;
      ctx.moveTo(mid1x, mid1y);
      ctx.quadraticCurveTo(a.x, a.y, mid2x, mid2y);
    }
    ctx.stroke();
  }
}

function redrawAll() {
  ctx.clearRect(0, 0, width, height);
  strokes.forEach((s) => drawVariableStroke(s.points, s.color));
}

function setStatus(state, text) {
  badgeEl.classList.remove('is-signing', 'is-signed');
  if (state) badgeEl.classList.add(state);
  statusEl.textContent = text;
}

function clearPad() {
  if (playbackTween) playbackTween.kill();
  strokes = [];
  ctx.clearRect(0, 0, width, height);
  gsap.set(nibEl, { scale: 0 });
  meterEl.style.width = '0%';
  pctEl.textContent = '0%';
  hintEl.textContent = 'Sign above line or draw freely';
  setStatus('', 'Awaiting signature');
}

function playSignature() {
  clearPad();
  setStatus('is-signing', 'Drawing signature…');
  hintEl.textContent = 'Clara Lindqvist';
  gsap.to(nibEl, { scale: 1, duration: 0.2, ease: 'back.out(2)' });

  const state = { progress: 0 };
  playbackTween = gsap.to(state, {
    progress: 1,
    duration: PLAYBACK_DURATION,
    ease: 'power1.inOut',
    onUpdate() {
      const targetCount = Math.max(2, Math.floor(state.progress * TOTAL_SCRIPT_PTS));
      let remaining = targetCount;
      let tip = null;

      strokes = [];
      for (const normStroke of DENSE_SCRIPT) {
        if (remaining <= 0) break;
        const take = Math.min(normStroke.length, remaining);
        const pts = [];
        for (let i = 0; i < take; i++) {
          const p = { x: normStroke[i].x * width, y: normStroke[i].y * height };
          pts.push(p);
          tip = p;
        }
        strokes.push({ color: inkColor, points: pts });
        remaining -= take;
      }

      redrawAll();
      if (tip) {
        gsap.set(nibEl, { left: tip.x, top: tip.y });
      }
      const pct = Math.round(state.progress * 100);
      meterEl.style.width = `${pct}%`;
      pctEl.textContent = `${pct}%`;
    },
    onComplete() {
      gsap.to(nibEl, { scale: 0, duration: 0.25, ease: 'power2.in' });
      setStatus('is-signed', 'Signed & verified');
      meterEl.style.width = '100%';
      pctEl.textContent = '100%';
    },
  });
}

// Freehand drawing for interactive visitors
function getPoint(e) {
  const rect = stageEl.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

stageEl.addEventListener('pointerdown', (e) => {
  if (playbackTween) playbackTween.kill();
  drawing = true;
  stageEl.setPointerCapture(e.pointerId);
  const pt = getPoint(e);
  currentStroke = { color: inkColor, points: [pt] };
  strokes.push(currentStroke);
  setStatus('is-signing', 'Drawing freehand…');
  gsap.set(nibEl, { left: pt.x, top: pt.y, scale: 1 });
});

stageEl.addEventListener('pointermove', (e) => {
  if (!drawing || !currentStroke) return;
  const pt = getPoint(e);
  const prev = currentStroke.points[currentStroke.points.length - 1];
  if (Math.hypot(pt.x - prev.x, pt.y - prev.y) < 2) return;
  currentStroke.points.push(pt);
  redrawAll();
  gsap.set(nibEl, { left: pt.x, top: pt.y });
  const totalPts = strokes.reduce((acc, s) => acc + s.points.length, 0);
  const pct = Math.min(100, Math.round((totalPts / 90) * 100));
  meterEl.style.width = `${pct}%`;
  pctEl.textContent = `${pct}%`;
});

function finishFreehand() {
  if (!drawing) return;
  drawing = false;
  currentStroke = null;
  gsap.to(nibEl, { scale: 0, duration: 0.2 });
  setStatus('is-signed', 'Signed & verified');
}

stageEl.addEventListener('pointerup', finishFreehand);
stageEl.addEventListener('pointercancel', finishFreehand);

swatchBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    inkColor = btn.dataset.ink;
    swatchBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
    nibEl.style.borderColor = inkColor;
    meterEl.style.background = inkColor;
    strokes.forEach((s) => (s.color = inkColor));
    redrawAll();
  });
});

signBtn.addEventListener('click', playSignature);
clearBtn.addEventListener('click', clearPad);

new ResizeObserver(resize).observe(stageEl);
resize();
