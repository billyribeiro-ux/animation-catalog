/**
 * Koch snowflake growing smoothly through recursive subdivisions on a 2D canvas.
 *
 * Precomputed vertex arrays for levels 0 through MAX_LEVEL are interpolated on the fly: at each
 * step every segment smoothly extrudes its middle third outward into a new equilateral peak while
 * faint drafting traces of earlier levels stay visible underneath to reveal self-similarity.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_LEVEL = 5; // highest recursion depth (3 * 4^5 = 3072 segments)
const STEP_DURATION = 0.74; // seconds per subdivision growth step
const HOLD_DURATION = 1.3; // seconds to hold the completed level-5 crystal before folding back
const REWIND_DURATION = 1.0; // seconds to fold smoothly back to the base triangle
const WARMUP = 0.04; // seconds already elapsed when the page opens
const ROTATION_SPEED = 0.06; // subtle continuous rotation in radians per second
const PALETTE = {
  bg: '#f4f7fb',
  compass: 'rgba(15, 29, 48, 0.09)',
  ghost: 'rgba(29, 91, 214, 0.15)',
  fill: 'rgba(29, 91, 214, 0.075)',
  stroke: '#102440',
  active: '#1d5bd6',
};
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const copy = document.querySelector('.copy');
const canvas = document.querySelector('[data-canvas]');
const iterEl = document.querySelector('[data-iter]');
const edgesEl = document.querySelector('[data-edges]');
const lenEl = document.querySelector('[data-len]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const SQRT3_OVER_6 = Math.sqrt(3) / 6;

// Build unit-radius Koch polygon vertex lists (flat x,y Float32Arrays) for levels 0..MAX_LEVEL.
function buildBaseTriangle() {
  const pts = new Float32Array(6);
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
    pts[i * 2] = Math.cos(a);
    pts[i * 2 + 1] = Math.sin(a);
  }
  return pts;
}

function subdivide(src) {
  const count = src.length / 2;
  const dst = new Float32Array(count * 4 * 2);
  let out = 0;
  for (let i = 0; i < count; i++) {
    const ax = src[i * 2];
    const ay = src[i * 2 + 1];
    const next = (i + 1) % count;
    const bx = src[next * 2];
    const by = src[next * 2 + 1];
    const dx = bx - ax;
    const dy = by - ay;

    // Outward normal for clockwise screen-space triangle (y-down).
    const nx = dy;
    const ny = -dx;

    const p1x = ax + dx / 3;
    const p1y = ay + dy / 3;
    const pkx = ax + dx * 0.5 + nx * SQRT3_OVER_6;
    const pky = ay + dy * 0.5 + ny * SQRT3_OVER_6;
    const p2x = ax + (dx * 2) / 3;
    const p2y = ay + (dy * 2) / 3;

    dst[out++] = ax;
    dst[out++] = ay;
    dst[out++] = p1x;
    dst[out++] = p1y;
    dst[out++] = pkx;
    dst[out++] = pky;
    dst[out++] = p2x;
    dst[out++] = p2y;
  }
  return dst;
}

const levels = [buildBaseTriangle()];
for (let l = 1; l <= MAX_LEVEL; l++) {
  levels.push(subdivide(levels[l - 1]));
}

let width = 1;
let height = 1;
let cx = 640;
let cy = 360;
let radius = 240;

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 960;
  const copyRect = copy.getBoundingClientRect();
  const availX = side ? Math.max(width * 0.44, copyRect.right + 32) : 24;
  const availY = side ? 24 : copyRect.bottom + 16;
  const availW = Math.max(200, width - availX - 40);
  const availH = Math.max(200, height - availY - 24);

  cx = availX + availW * 0.5;
  cy = availY + availH * 0.5;
  radius = Math.min(availW, availH) * 0.43;
}

function traceLevel(pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0] * radius, pts[1] * radius);
  for (let i = 2; i < pts.length; i += 2) {
    ctx.lineTo(pts[i] * radius, pts[i + 1] * radius);
  }
  ctx.closePath();
}

function traceMorph(basePts, progress) {
  const count = basePts.length / 2;
  const lift = SQRT3_OVER_6 * progress;
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const ax = basePts[i * 2];
    const ay = basePts[i * 2 + 1];
    const next = (i + 1) % count;
    const bx = basePts[next * 2];
    const by = basePts[next * 2 + 1];
    const dx = bx - ax;
    const dy = by - ay;

    const p1x = ax + dx / 3;
    const p1y = ay + dy / 3;
    const pkx = ax + dx * 0.5 + dy * lift;
    const pky = ay + dy * 0.5 - dx * lift;
    const p2x = ax + (dx * 2) / 3;
    const p2y = ay + (dy * 2) / 3;

    if (i === 0) ctx.moveTo(ax * radius, ay * radius);
    else ctx.lineTo(ax * radius, ay * radius);
    ctx.lineTo(p1x * radius, p1y * radius);
    ctx.lineTo(pkx * radius, pky * radius);
    ctx.lineTo(p2x * radius, p2y * radius);
  }
  ctx.closePath();
}

const GROW_TOTAL = MAX_LEVEL * STEP_DURATION;
const CYCLE = GROW_TOTAL + HOLD_DURATION + REWIND_DURATION;

function render(now) {
  const t = (now + WARMUP) % CYCLE;

  let baseLevel = 0;
  let morph = 0;
  let displayIter = 0;

  if (t < GROW_TOTAL) {
    const raw = t / STEP_DURATION;
    baseLevel = Math.min(MAX_LEVEL - 1, Math.floor(raw));
    const local = raw - baseLevel;
    // Grow over the first 78% of the step, then hold crisp for a beat.
    morph = easeInOutCubic(Math.min(1, local / 0.78));
    displayIter = morph > 0.15 ? baseLevel + 1 : baseLevel;
  } else if (t < GROW_TOTAL + HOLD_DURATION) {
    baseLevel = MAX_LEVEL - 1;
    morph = 1;
    displayIter = MAX_LEVEL;
  } else {
    const rewindT = 1 - easeInOutCubic((t - GROW_TOTAL - HOLD_DURATION) / REWIND_DURATION);
    const scaled = rewindT * MAX_LEVEL;
    baseLevel = Math.min(MAX_LEVEL - 1, Math.floor(scaled));
    morph = scaled - baseLevel;
    displayIter = Math.round(scaled);
  }

  const edges = 3 * Math.pow(4, displayIter);
  const lengthRatio = Math.pow(4 / 3, baseLevel + morph);
  iterEl.textContent = `n = ${displayIter}`;
  edgesEl.textContent = edges.toLocaleString('en-US');
  lenEl.textContent = `${lengthRatio.toFixed(2)}×`;

  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(cx, cy);

  // Subtle architectural drafting compass rings & axes.
  ctx.strokeStyle = PALETTE.compass;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.06, 0, Math.PI * 2);
  ctx.moveTo(-radius * 1.18, 0);
  ctx.lineTo(radius * 1.18, 0);
  ctx.moveTo(0, -radius * 1.18);
  ctx.lineTo(0, radius * 1.18);
  ctx.stroke();

  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.rotate(now * ROTATION_SPEED);

  // Ghosted earlier levels to highlight nested self-similarity.
  ctx.lineWidth = 1;
  ctx.strokeStyle = PALETTE.ghost;
  for (let l = 0; l <= Math.min(baseLevel, 2); l++) {
    traceLevel(levels[l]);
    ctx.stroke();
  }

  // Active morphing Koch crystal.
  traceMorph(levels[baseLevel], morph);
  ctx.fillStyle = PALETTE.fill;
  ctx.fill();
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(1.25, 2.4 - baseLevel * 0.24);
  ctx.strokeStyle = PALETTE.stroke;
  ctx.stroke();

  // Accent highlight on the freshly budding generation.
  if (morph > 0.02 && morph < 0.98) {
    ctx.lineWidth = Math.max(1.2, 2.0 - baseLevel * 0.2);
    ctx.strokeStyle = PALETTE.active;
    ctx.globalAlpha = Math.sin(morph * Math.PI) * 0.85;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Vertex markers on the base equilateral triangle.
  const tri = levels[0];
  ctx.fillStyle = PALETTE.active;
  for (let i = 0; i < 6; i += 2) {
    ctx.beginPath();
    ctx.arc(tri[i] * radius, tri[i + 1] * radius, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

new ResizeObserver(() => {
  layout();
  render(performance.now() / 1000);
}).observe(hero);

layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
