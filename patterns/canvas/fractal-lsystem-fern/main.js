/**
 * L-system botanical fern unfurling frond by frond with emerald ink strokes.
 * Pre-expands the Lindenmayer string into normalized segments once, then animates growth
 * and subtle botanical sway purely from wall-clock time.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ITERATIONS = 5; // L-system rewrite passes for the primary frond
const TURN_DEG = 23.5; // turtle branching angle in degrees
const GROW_DURATION = 4.0; // seconds for all three fronds to finish unfurling
const HOLD_DURATION = 1.8; // seconds the complete botanical specimen holds before fading
const FADE_DURATION = 0.7; // seconds of fade before the next growth cycle begins
const WARMUP = 0.55; // seconds already unfurled when the page opens
const SWAY_STRENGTH = 16; // gentle breeze sway in pixels at frond apex
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const pctEl = document.querySelector('[data-pct]');
const segsEl = document.querySelector('[data-segs]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const LOOP = GROW_DURATION + HOLD_DURATION + FADE_DURATION;
const TURN_RAD = (TURN_DEG * Math.PI) / 180;

function expandGrammar(iters) {
  let str = 'X';
  for (let i = 0; i < iters; i++) {
    let next = '';
    for (let c = 0; c < str.length; c++) {
      const ch = str[c];
      if (ch === 'X') next += 'F+[[X]-X]-F[-FX]+X';
      else if (ch === 'F') next += 'FF';
      else next += ch;
    }
    str = next;
  }
  return str;
}

// Trace turtle segments in local coordinates anchored at (0, 0) pointing upward
function buildFrond(iters, baseAngle, scale, startDelay, spanDuration, tintOffset) {
  const instructions = expandGrammar(iters);
  const stack = [];
  let x = 0;
  let y = 0;
  let angle = baseAngle;
  let depth = 0;
  const raw = [];
  let minY = 0;

  for (let i = 0; i < instructions.length; i++) {
    const ch = instructions[i];
    if (ch === 'F') {
      const nx = x + Math.cos(angle) * scale;
      const ny = y + Math.sin(angle) * scale;
      raw.push({ x0: x, y0: y, x1: nx, y1: ny, depth });
      x = nx;
      y = ny;
      if (ny < minY) minY = ny;
    } else if (ch === '+') {
      angle += TURN_RAD;
    } else if (ch === '-') {
      angle -= TURN_RAD;
    } else if (ch === '[') {
      stack.push(x, y, angle, depth);
      depth++;
    } else if (ch === ']') {
      depth = stack.pop();
      angle = stack.pop();
      y = stack.pop();
      x = stack.pop();
    }
  }

  const total = raw.length;
  const maxHeight = Math.max(1, -minY);
  const segments = new Array(total);
  for (let i = 0; i < total; i++) {
    const s = raw[i];
    const order = i / total;
    const heightRatio = Math.min(1, Math.max(0, -s.y1 / maxHeight));
    segments[i] = {
      x0: s.x0,
      y0: s.y0,
      x1: s.x1,
      y1: s.y1,
      depth: s.depth,
      heightRatio,
      birth: startDelay + order * spanDuration,
      tint: tintOffset,
    };
  }
  return segments;
}

// Three harmonious botanical fronds emerging from the specimen stem base
const allSegments = [
  ...buildFrond(ITERATIONS, -Math.PI * 0.53, 5.4, 0.0, 3.2, 0),
  ...buildFrond(ITERATIONS - 1, -Math.PI * 0.67, 7.6, 0.45, 2.6, 1),
  ...buildFrond(ITERATIONS - 1, -Math.PI * 0.36, 6.8, 0.9, 2.5, 2),
];

// Measure exact specimen bounds so the lush fronds fill the herbarium plate generously
let specimenMinX = 0;
let specimenMaxX = 0;
let specimenMinY = 0;
for (let i = 0; i < allSegments.length; i++) {
  const s = allSegments[i];
  if (s.x1 < specimenMinX) specimenMinX = s.x1;
  if (s.x1 > specimenMaxX) specimenMaxX = s.x1;
  if (s.y1 < specimenMinY) specimenMinY = s.y1;
}
const specimenW = Math.max(1, specimenMaxX - specimenMinX);
const specimenH = Math.max(1, -specimenMinY);
const specimenCenterOffset = (specimenMinX + specimenMaxX) * 0.5;

const INK_PALETTES = [
  ['#0f3825', '#145938', '#197a4b', '#279e63', '#42c47e'],
  ['#13402b', '#196943', '#238c58', '#37b071', '#5dd08e'],
  ['#0e3523', '#155436', '#1f764b', '#319863', '#4ec082'],
];

let width = 1280;
let height = 720;
let originX = 820;
let originY = 660;
let unitScale = 1;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const side = width >= 920;
  const targetW = width * (side ? 0.48 : 0.82);
  const targetH = height * 0.81;
  unitScale = Math.min(targetW / specimenW, targetH / specimenH);
  originX = (side ? width * 0.67 : width * 0.5) - specimenCenterOffset * unitScale;
  originY = height * 0.91;
}

function render(now) {
  const cycleT = (now + WARMUP) % LOOP;
  const fade = cycleT > GROW_DURATION + HOLD_DURATION
    ? Math.max(0, 1 - (cycleT - GROW_DURATION - HOLD_DURATION) / FADE_DURATION)
    : 1;

  ctx.fillStyle = '#f2eee2';
  ctx.fillRect(0, 0, width, height);

  // Subtle botanical herbarium frame and specimen crosshair rulings
  const margin = Math.min(width, height) * 0.045;
  ctx.strokeStyle = 'rgba(19, 40, 29, 0.12)';
  ctx.lineWidth = 1;
  ctx.strokeRect(margin + 0.5, margin + 0.5, width - margin * 2 - 1, height - margin * 2 - 1);

  ctx.strokeStyle = 'rgba(19, 40, 29, 0.055)';
  ctx.beginPath();
  for (let i = 1; i < 6; i++) {
    const gx = width * (0.4 + i * 0.1);
    ctx.moveTo(gx, margin);
    ctx.lineTo(gx, height - margin);
  }
  for (let i = 1; i < 5; i++) {
    const gy = height * (i * 0.2);
    ctx.moveTo(width * 0.42, gy);
    ctx.lineTo(width - margin, gy);
  }
  ctx.stroke();

  // Soft watercolor wash behind the fern specimen
  ctx.fillStyle = 'rgba(38, 138, 88, 0.06)';
  ctx.beginPath();
  ctx.ellipse(originX + specimenCenterOffset * unitScale, height * 0.5, specimenW * unitScale * 0.52, specimenH * unitScale * 0.56, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Root anchor dot and baseline
  ctx.strokeStyle = 'rgba(19, 40, 29, 0.24)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(originX - 110, originY);
  ctx.lineTo(originX + 110, originY);
  ctx.stroke();

  ctx.save();
  ctx.globalAlpha = fade;
  ctx.lineCap = 'round';

  const swayWave = Math.sin(now * 1.45) * SWAY_STRENGTH;
  let visibleCount = 0;

  for (let i = 0; i < allSegments.length; i++) {
    const s = allSegments[i];
    if (cycleT < s.birth) continue;
    visibleCount++;

    const grow = Math.min(1, (cycleT - s.birth) / 0.16);
    const sway0 = swayWave * s.heightRatio * s.heightRatio;
    const sway1 = swayWave * (s.heightRatio + 0.02) * (s.heightRatio + 0.02);

    const x0 = originX + s.x0 * unitScale + sway0;
    const y0 = originY + s.y0 * unitScale;
    const x1 = originX + (s.x0 + (s.x1 - s.x0) * grow) * unitScale + sway1;
    const y1 = originY + (s.y0 + (s.y1 - s.y0) * grow) * unitScale;

    const palette = INK_PALETTES[s.tint];
    const colorIdx = Math.min(palette.length - 1, Math.floor(s.depth * 0.8 + s.heightRatio * 2.2));
    ctx.strokeStyle = palette[colorIdx];
    ctx.lineWidth = Math.max(1.15, (3.6 - s.depth * 0.36 - s.heightRatio * 1.4) * Math.min(1.3, unitScale));

    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    // Fresh emerald ink droplet highlights on actively unfurling tips
    if (grow < 0.98) {
      ctx.fillStyle = '#2dd47a';
      ctx.beginPath();
      ctx.arc(x1, y1, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  const pct = Math.min(100, Math.round((visibleCount / allSegments.length) * 100));
  pctEl.textContent = `${String(pct).padStart(2, '0')}%`;
  segsEl.textContent = String(visibleCount).padStart(4, '0');
}

layout();
render(0);

new ResizeObserver(() => {
  layout();
  render(performance.now() / 1000);
}).observe(hero);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
