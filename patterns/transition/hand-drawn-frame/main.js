/**
 * Hand-drawn wobbling frame transition.
 *
 * A double-inked calligraphic frame boils continuously around the viewport and artwork plate at
 * traditional 8 fps animation cadence. On click, the hand-drawn border cinches inward with
 * amplified multi-stroke wobble and diagonal margin hatching, clipping the view swap at the
 * tightest beat before springing back open in the incoming palette.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.32; // seconds for the cinch-and-spring frame transition
const BOIL_FPS = 8; // stepped hand-drawn line-boil cadence
const BASE_INSET = 34; // px resting inset of the hand-drawn frame from viewport edges
const CINCH_INSET = 132; // px peak inward squeeze at the mid-transition beat
const IDLE_WOBBLE = 4.2; // px resting hand-drawn jitter amplitude
const PEAK_WOBBLE = 19; // px amplified wobble amplitude mid-transition
const STROKE_PASSES = 3; // layered hand-inked pen passes around the frame
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const stage = document.querySelector('[data-stage]');
const matte = document.querySelector('[data-matte]');
const topbar = document.querySelector('[data-topbar]');
const trigger = document.querySelector('[data-trigger]');
const triggerLabel = document.querySelector('[data-trigger-label]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const LABELS = ['Turn to Issue 10', 'Turn to Issue 09'];
const THEMES = [
  { ink: '#161513', accent: '#1d4ed8', hatch: 'rgba(29, 78, 216, 0.24)' },
  { ink: '#f6f0e3', accent: '#f06439', hatch: 'rgba(240, 100, 57, 0.28)' },
];

let width = window.innerWidth;
let height = window.innerHeight;
let current = 0;
let outIndex = 0;
let inIndex = 1;
let animating = false;
let swapped = false;
let startTime = 0;

function resize() {
  width = Math.max(1, window.innerWidth);
  height = Math.max(1, window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function jitter(seed) {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return (s - Math.floor(s)) * 2 - 1;
}

// Build a hand-drawn wobbly rectangle polyline with slightly overshot sketch corners.
function makeWobblyRect(x, y, w, h, amp, stepSeed, segments = 10) {
  const pts = [];
  const edges = [
    [x, y, x + w, y, 0, 1],
    [x + w, y, x + w, y + h, -1, 0],
    [x + w, y + h, x, y + h, 0, -1],
    [x, y + h, x, y, 1, 0],
  ];
  edges.forEach(([x1, y1, x2, y2, nx, ny], edgeIdx) => {
    for (let i = 0; i < segments; i++) {
      const t = i / segments;
      const base = edgeIdx * 31 + i * 7 + stepSeed * 19;
      const n = jitter(base) * amp;
      const tJit = jitter(base + 3.1) * amp * 0.32;
      const px = x1 + (x2 - x1) * t + nx * n + (ny !== 0 ? tJit : 0);
      const py = y1 + (y2 - y1) * t + ny * n + (nx !== 0 ? tJit : 0);
      pts.push([px, py]);
    }
  });
  return pts;
}

function strokeWobblyLoop(pts, color, lineWidth, alpha, overshoot) {
  if (pts.length < 4) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const mx = (prev[0] + curr[0]) * 0.5;
    const my = (prev[1] + curr[1]) * 0.5;
    ctx.quadraticCurveTo(prev[0], prev[1], mx, my);
  }
  ctx.closePath();
  ctx.stroke();

  // Subtle hand-sketched corner ticks & overshoots at the 4 corners.
  if (overshoot > 0) {
    const seg = Math.floor(pts.length / 4);
    for (let c = 0; c < 4; c++) {
      const p = pts[c * seg];
      const next = pts[(c * seg + 1) % pts.length];
      const dx = next[0] - p[0];
      const dy = next[1] - p[1];
      const len = Math.hypot(dx, dy) || 1;
      ctx.beginPath();
      ctx.moveTo(p[0], p[1]);
      ctx.lineTo(p[0] - (dx / len) * overshoot, p[1] - (dy / len) * overshoot);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawMarginHatch(insetX, insetY, stepSeed, color, intensity) {
  if (intensity <= 0.04) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.globalAlpha = intensity;

  const spacing = 22;
  // Sketchy diagonal hatch strokes across top/bottom and left/right borders during cinch.
  for (let x = -40; x < width + 40; x += spacing) {
    const j = jitter(x * 0.13 + stepSeed * 11) * 7;
    ctx.beginPath();
    ctx.moveTo(x + j, 4);
    ctx.lineTo(x - 24 + j, insetY - 6);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x - j, height - insetY + 6);
    ctx.lineTo(x - 24 - j, height - 4);
    ctx.stroke();
  }
  for (let y = insetY; y < height - insetY; y += spacing) {
    const j = jitter(y * 0.17 + stepSeed * 23) * 7;
    ctx.beginPath();
    ctx.moveTo(4, y + j);
    ctx.lineTo(insetX - 8, y - 18 + j);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(width - insetX + 8, y - j);
    ctx.lineTo(width - 4, y - 18 - j);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCornerMarks(x, y, w, h, color, stepSeed) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  const corners = [
    [x + 14, y + 14, 1, 1],
    [x + w - 14, y + 14, -1, 1],
    [x + w - 14, y + h - 14, -1, -1],
    [x + 14, y + h - 14, 1, -1],
  ];
  corners.forEach(([cx, cy, sx, sy], idx) => {
    const j = jitter(idx * 19 + stepSeed * 7) * 2.2;
    ctx.beginPath();
    ctx.moveTo(cx + j, cy + sy * 12);
    ctx.lineTo(cx + j * 0.6, cy + j * 0.4);
    ctx.lineTo(cx + sx * 12, cy - j * 0.5);
    ctx.stroke();
  });
  ctx.restore();
}

function render(now) {
  const boilStep = Math.floor((now / 1000) * BOIL_FPS);
  let cinch = 0;
  let tilt = 0;
  let activeThemeIdx = current;

  if (animating) {
    const elapsed = (now - startTime) / 1000;
    const progress = Math.min(1, Math.max(0, elapsed / DURATION));

    // Smooth bell curve peaking cleanly at progress = 0.50 with slight spring overshoot on open.
    if (progress < 0.5) {
      const t = progress / 0.5;
      cinch = Math.sin(t * Math.PI * 0.5);
      tilt = -2.4 * cinch;
    } else {
      const t = (progress - 0.5) / 0.5;
      // Elastic spring release back to resting frame.
      cinch = Math.max(-0.08, Math.cos(t * Math.PI * 0.5) * (1 - t * 0.25) - Math.sin(t * Math.PI) * 0.14 * t);
      tilt = 1.9 * Math.max(0, cinch);
    }

    if (progress >= 0.48 && !swapped) {
      swapped = true;
      views[outIndex].classList.remove('is-active');
      views[inIndex].classList.add('is-active');
      matte.classList.toggle('is-dark', inIndex === 1);
      topbar.classList.toggle('is-dark', inIndex === 1);
      current = inIndex;
    }

    activeThemeIdx = swapped ? inIndex : outIndex;

    if (progress >= 1) {
      animating = false;
      cinch = 0;
      tilt = 0;
      stage.style.clipPath = '';
      stage.style.transform = '';
    }
  }

  const theme = THEMES[activeThemeIdx];
  const insetX = BASE_INSET + Math.max(0, cinch) * (CINCH_INSET - BASE_INSET) + Math.min(0, cinch) * 18;
  const insetY = BASE_INSET * 0.85 + Math.max(0, cinch) * (CINCH_INSET * 0.78 - BASE_INSET * 0.85);
  const wobbleAmp = IDLE_WOBBLE + Math.max(0, cinch) * (PEAK_WOBBLE - IDLE_WOBBLE);

  // Clip the stage to the exact outer wobbly hand-drawn polygon so the view lives inside the frame!
  const outerPts = makeWobblyRect(insetX, insetY, width - insetX * 2, height - insetY * 2, wobbleAmp, boilStep, 12);
  const poly = outerPts.map(([px, py]) => `${px.toFixed(1)}px ${py.toFixed(1)}px`).join(', ');
  stage.style.clipPath = `polygon(${poly})`;
  stage.style.transform = tilt !== 0 ? `rotate(${tilt.toFixed(2)}deg) scale(${(1 - Math.max(0, cinch) * 0.04).toFixed(4)})` : '';

  ctx.clearRect(0, 0, width, height);

  // Draw energetic sketchy margin hatching when cinched mid-transition.
  drawMarginHatch(insetX, insetY, boilStep, theme.hatch, Math.max(0, cinch) * 0.92);

  // Draw multi-pass hand-inked outer frame around the viewport.
  ctx.save();
  if (tilt !== 0) {
    ctx.translate(width * 0.5, height * 0.5);
    ctx.rotate((tilt * Math.PI) / 180);
    ctx.translate(-width * 0.5, -height * 0.5);
  }

  for (let pass = 0; pass < STROKE_PASSES; pass++) {
    const passAmp = wobbleAmp * (0.85 + pass * 0.36);
    const pad = pass * 3.5;
    const pts = makeWobblyRect(
      insetX - pad,
      insetY - pad,
      width - (insetX - pad) * 2,
      height - (insetY - pad) * 2,
      passAmp,
      boilStep + pass * 17,
      12
    );
    const color = pass === 1 ? theme.accent : theme.ink;
    const lw = pass === 0 ? 3.2 : pass === 1 ? 2.4 : 1.5;
    const alpha = pass === 0 ? 0.94 : pass === 1 ? 0.82 : 0.52;
    strokeWobblyLoop(pts, color, lw, alpha, 14 + pass * 4);
  }

  drawCornerMarks(insetX, insetY, width - insetX * 2, height - insetY * 2, theme.accent, boilStep);

  // Also wrap the active hero artwork plate in its own lively hand-drawn frame.
  const activeArt = views[activeThemeIdx].querySelector('[data-artwork]');
  if (activeArt) {
    const r = activeArt.getBoundingClientRect();
    if (r.width > 10 && r.height > 10) {
      const artWobble = IDLE_WOBBLE * 0.85 + Math.max(0, cinch) * 8;
      const artPts1 = makeWobblyRect(r.left - 4, r.top - 4, r.width + 8, r.height + 8, artWobble, boilStep + 41, 8);
      const artPts2 = makeWobblyRect(r.left - 1, r.top - 1, r.width + 2, r.height + 2, artWobble * 1.15, boilStep + 73, 8);
      strokeWobblyLoop(artPts1, theme.ink, 2.5, 0.9, 10);
      strokeWobblyLoop(artPts2, theme.accent, 1.8, 0.78, 8);
    }
  }
  ctx.restore();
}

function triggerTransition() {
  if (animating) return;
  outIndex = current;
  inIndex = (current + 1) % views.length;
  swapped = false;
  triggerLabel.textContent = LABELS[inIndex];
  animating = true;
  startTime = performance.now();
}

function loop(now) {
  render(now);
  requestAnimationFrame(loop);
}

resize();
render(performance.now());
requestAnimationFrame(loop);
window.addEventListener('resize', resize);
trigger.addEventListener('click', triggerTransition);
