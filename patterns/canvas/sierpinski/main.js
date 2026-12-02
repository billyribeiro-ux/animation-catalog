/**
 * Sierpinski triangle subdividing continuously through recursive depths.
 *
 * Pre-computes every level's equilateral facets once into typed arrays, then blends smoothly
 * from one generation to the next by expanding the central inverted cutout while crisping the
 * three corner children. A pure function of wall-clock time so every frame stays exact and crisp.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_DEPTH = 6; // deepest subdivision level (3^6 = 729 facets)
const STEP_SECONDS = 0.72; // wall-clock seconds per subdivision generation
const HOLD_SECONDS = 1.05; // seconds to hold the completed gasket before folding back
const RETURN_SECONDS = 1.15; // seconds to fold smoothly back to generation 1
const WARMUP = 0.85; // starting clock offset so the opening frame already shows subdivision
const LINE_WIDTH = 1.05; // drafting stroke weight in CSS pixels
const PALETTE = {
  paper: '#f4efe6',
  grid: 'rgba(22, 20, 17, 0.06)',
  guide: 'rgba(22, 20, 17, 0.14)',
  fill: '#1b1916',
  accent: '#b83b24',
  cutout: '#f4efe6',
  edge: 'rgba(244, 239, 230, 0.55)',
};
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const depthEl = document.querySelector('[data-depth]');
const facetsEl = document.querySelector('[data-facets]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const FORWARD_DURATION = (MAX_DEPTH - 1) * STEP_SECONDS;
const CYCLE = FORWARD_DURATION + HOLD_SECONDS + RETURN_SECONDS;

// Pre-compute normalized triangle coordinates for each depth 0..MAX_DEPTH in unit space
// where the root equilateral triangle sits centered at (0, 0) with circumradius 1.
const levels = [];
{
  const a0 = -Math.PI / 2;
  const root = new Float32Array([
    Math.cos(a0), Math.sin(a0),
    Math.cos(a0 + (Math.PI * 2) / 3), Math.sin(a0 + (Math.PI * 2) / 3),
    Math.cos(a0 + (Math.PI * 4) / 3), Math.sin(a0 + (Math.PI * 4) / 3),
  ]);
  levels.push(root);

  for (let d = 1; d <= MAX_DEPTH; d++) {
    const prev = levels[d - 1];
    const count = prev.length / 6;
    const next = new Float32Array(count * 3 * 6);
    let out = 0;
    for (let i = 0; i < count; i++) {
      const o = i * 6;
      const ax = prev[o], ay = prev[o + 1];
      const bx = prev[o + 2], by = prev[o + 3];
      const cx = prev[o + 4], cy = prev[o + 5];
      const abx = (ax + bx) * 0.5, aby = (ay + by) * 0.5;
      const bcx = (bx + cx) * 0.5, bcy = (by + cy) * 0.5;
      const cax = (cx + ax) * 0.5, cay = (cy + ay) * 0.5;

      // Top corner child
      next[out++] = ax;  next[out++] = ay;
      next[out++] = abx; next[out++] = aby;
      next[out++] = cax; next[out++] = cay;
      // Bottom-left child
      next[out++] = abx; next[out++] = aby;
      next[out++] = bx;  next[out++] = by;
      next[out++] = bcx; next[out++] = bcy;
      // Bottom-right child
      next[out++] = cax; next[out++] = cay;
      next[out++] = bcx; next[out++] = bcy;
      next[out++] = cx;  next[out++] = cy;
    }
    levels.push(next);
  }
}

let width = 1;
let height = 1;
let centerX = 0;
let centerY = 0;
let radius = 200;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const wide = width >= 900;
  centerX = wide ? width * 0.655 : width * 0.5;
  centerY = wide ? height * 0.51 : height * 0.60;
  radius = Math.min(wide ? width * 0.29 : width * 0.39, height * 0.42);
}

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2);
const easeOutQuart = (t) => 1 - ((1 - t) ** 4);

function drawDraftingGuides(progressDepth) {
  // Subtle orthogonal drafting grid across the right stage.
  const step = 36;
  ctx.strokeStyle = PALETTE.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = (centerX % step); x < width; x += step) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, height);
  }
  for (let y = (centerY % step); y < height; y += step) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
  }
  ctx.stroke();

  // Circumscribed and inscribed compass rings.
  ctx.strokeStyle = PALETTE.guide;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius * 1.04, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius * 0.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Axis ticks at the three root vertices.
  const root = levels[0];
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 3; i++) {
    const vx = root[i * 2];
    const vy = root[i * 2 + 1];
    ctx.beginPath();
    ctx.moveTo(centerX + vx * radius * 1.02, centerY + vy * radius * 1.02);
    ctx.lineTo(centerX + vx * radius * 1.09, centerY + vy * radius * 1.09);
    ctx.stroke();
  }

  // Faint radial division arc indicating progress through the 6 levels.
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 2;
  const frac = Math.min(1, progressDepth / MAX_DEPTH);
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius * 1.04, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
  ctx.stroke();
}

function render(nowSec) {
  const t = (nowSec + WARMUP) % CYCLE;
  let continuousDepth;
  if (t < FORWARD_DURATION) {
    const raw = t / STEP_SECONDS;
    const base = Math.floor(raw);
    const local = easeOutQuart(raw - base);
    continuousDepth = 1 + base + local;
  } else if (t < FORWARD_DURATION + HOLD_SECONDS) {
    continuousDepth = MAX_DEPTH;
  } else {
    const back = (t - FORWARD_DURATION - HOLD_SECONDS) / RETURN_SECONDS;
    continuousDepth = MAX_DEPTH - easeInOutCubic(back) * (MAX_DEPTH - 1);
  }

  const levelIndex = Math.min(MAX_DEPTH - 1, Math.max(0, Math.floor(continuousDepth)));
  const frac = continuousDepth - levelIndex;
  const activeDepth = Math.max(1, Math.min(MAX_DEPTH, Math.round(continuousDepth)));

  depthEl.textContent = `${String(activeDepth).padStart(2, '0')} / ${String(MAX_DEPTH).padStart(2, '0')}`;
  facetsEl.textContent = String(3 ** activeDepth);

  ctx.fillStyle = PALETTE.paper;
  ctx.fillRect(0, 0, width, height);

  // Subtle slow breathing tilt around the centroid so even holds feel alive.
  const breath = Math.sin(nowSec * 0.7) * 0.015;
  drawDraftingGuides(continuousDepth);

  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.rotate(breath);

  const tris = levels[levelIndex];
  const count = tris.length / 6;
  const s = radius;

  // Draw the current level's filled solid triangles in one batched path.
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const o = i * 6;
    ctx.moveTo(tris[o] * s, tris[o + 1] * s);
    ctx.lineTo(tris[o + 2] * s, tris[o + 3] * s);
    ctx.lineTo(tris[o + 4] * s, tris[o + 5] * s);
    ctx.closePath();
  }
  ctx.fillStyle = PALETTE.fill;
  ctx.fill();

  // Carve the central inverted triangle of every parent cell proportionally to `frac`.
  // The freshly carved aperture glows briefly in terracotta before opening to paper.
  if (frac > 0.001) {
    const holeScale = frac;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const o = i * 6;
      const ax = tris[o] * s, ay = tris[o + 1] * s;
      const bx = tris[o + 2] * s, by = tris[o + 3] * s;
      const cx = tris[o + 4] * s, cy = tris[o + 5] * s;
      const mx = (ax + bx + cx) / 3;
      const my = (ay + by + cy) / 3;
      const abx = (ax + bx) * 0.5, aby = (ay + by) * 0.5;
      const bcx = (bx + cx) * 0.5, bcy = (by + cy) * 0.5;
      const cax = (cx + ax) * 0.5, cay = (cy + ay) * 0.5;

      const p1x = mx + (abx - mx) * holeScale;
      const p1y = my + (aby - my) * holeScale;
      const p2x = mx + (bcx - mx) * holeScale;
      const p2y = my + (bcy - my) * holeScale;
      const p3x = mx + (cax - mx) * holeScale;
      const p3y = my + (cay - my) * holeScale;

      ctx.moveTo(p1x, p1y);
      ctx.lineTo(p2x, p2y);
      ctx.lineTo(p3x, p3y);
      ctx.closePath();
    }
    ctx.fillStyle = PALETTE.cutout;
    ctx.fill();

    // Accent drafting outline around the newly opening voids.
    const highlightAlpha = Math.sin(Math.min(1, frac) * Math.PI) * 0.9;
    if (highlightAlpha > 0.02) {
      ctx.strokeStyle = PALETTE.accent;
      ctx.globalAlpha = highlightAlpha;
      ctx.lineWidth = Math.max(0.75, LINE_WIDTH * (1.25 - levelIndex * 0.1));
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  // Crisp drafting outline on the master outer triangle.
  const root = levels[0];
  ctx.beginPath();
  ctx.moveTo(root[0] * s, root[1] * s);
  ctx.lineTo(root[2] * s, root[3] * s);
  ctx.lineTo(root[4] * s, root[5] * s);
  ctx.closePath();
  ctx.strokeStyle = PALETTE.fill;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.restore();
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
