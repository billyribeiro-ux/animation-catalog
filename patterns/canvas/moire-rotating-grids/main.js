/**
 * Moire rotating grids.
 *
 * Two fine orthogonal geometric line grids counter-rotate slowly around slightly displaced
 * pivots with gentle scale modulation, generating bold optical moire interference fringes across
 * an archival paper surface. Each grid is batched into a single path stroke for fast rendering.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRID_SPACING = 11; // CSS pixels between ruled grid lines
const LINE_WIDTH = 1.65; // stroke thickness of each ruled line
const BASE_SPIN = 0.08; // slow shared rotation of the primary ink grid (rad/s)
const RELATIVE_SWING = 0.14; // small relative angle swing (rad, ~8 deg) for dramatic moire bands
const RELATIVE_OFFSET = 0.085; // baseline relative angle offset (~5 deg) so bands stay bold
const SWING_SPEED = 0.62; // radians per second of the relative angle oscillation
const SCALE_BREATH = 0.045; // periodic spacing modulation driving sweeping moire drift
const PIVOT_ORBIT = 52; // px offset orbit between the two grid centers
const INK_PRIMARY = 'rgba(18, 20, 27, 0.72)';
const INK_SECONDARY = 'rgba(22, 68, 152, 0.66)';
const INK_ACCENT = 'rgba(199, 66, 34, 0.36)';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const angleEl = document.querySelector('[data-angle]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let span = 1000;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  span = Math.ceil(Math.hypot(width, height) * 0.78);
}

function drawGrid(cx, cy, angle, spacing, color, lineWidth, crossAxis) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;

  const count = Math.ceil(span / spacing);
  const limit = count * spacing;

  ctx.beginPath();
  for (let i = -count; i <= count; i++) {
    const pos = i * spacing;
    ctx.moveTo(pos, -limit);
    ctx.lineTo(pos, limit);
    if (crossAxis) {
      ctx.moveTo(-limit, pos);
      ctx.lineTo(limit, pos);
    }
  }
  ctx.stroke();
  ctx.restore();
}

function render(now) {
  const t = now + 2.1;
  const cx = width * 0.58;
  const cy = height * 0.48;

  ctx.fillStyle = '#f3efe6';
  ctx.fillRect(0, 0, width, height);

  const angleA = 0.18 + t * BASE_SPIN;
  const delta = RELATIVE_OFFSET + Math.sin(t * SWING_SPEED) * RELATIVE_SWING;
  const angleB = angleA + delta;
  const spacingB = GRID_SPACING * (1 + SCALE_BREATH * Math.cos(t * 0.78));

  const ox = Math.cos(t * 0.55) * PIVOT_ORBIT;
  const oy = Math.sin(t * 0.55) * PIVOT_ORBIT;

  if (angleEl) {
    const deg = (Math.abs(delta) * 180) / Math.PI;
    angleEl.textContent = `${deg.toFixed(1)}°`;
  }

  // Primary fine square grid (deep charcoal ink).
  drawGrid(cx, cy, angleA, GRID_SPACING, INK_PRIMARY, LINE_WIDTH, true);

  // Secondary slightly rotated square grid (deep cobalt blue) generating bold macroscopic moire bands.
  drawGrid(cx + ox, cy + oy, angleB, spacingB, INK_SECONDARY, LINE_WIDTH, true);

  // Subtle single-axis vermilion vernier ruling offset by a small angle for secondary chromatic moire.
  drawGrid(
    cx - ox * 0.45,
    cy - oy * 0.45,
    angleA - delta * 0.65,
    GRID_SPACING * 1.06,
    INK_ACCENT,
    1.15,
    false
  );
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
