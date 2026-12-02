/**
 * Moire Field.
 *
 * Overlapping fine geometric gratings — two counter-drifting concentric circle families and
 * a gently counter-rotating parallel line screen — generate dramatic sweeping moire super-
 * patterns in crisp archival ink and cobalt over warm Swiss gallery paper.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RING_PITCH = 11; // pixel spacing between consecutive concentric rings
const LINE_PITCH = 11.5; // pixel spacing of the tilted linear grating
const STROKE_WIDTH = 2.1; // line weight of each grating stroke
const DRIFT_SPEED = 0.72; // radians per second for grating displacement
const PAPER = '#f5f2eb';
const INK = '#141311';
const COBALT = '#1d4ed8';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const angleReadout = document.querySelector('[data-angle]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function drawRingGrating(cx, cy, maxRadius, pitch, color, lineWidth, alpha) {
  ctx.beginPath();
  for (let r = pitch; r <= maxRadius; r += pitch) {
    ctx.moveTo(cx + r, cy);
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.globalAlpha = alpha;
  ctx.stroke();
}

function drawLinearGrating(cx, cy, diag, pitch, angle, color, lineWidth, alpha) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.beginPath();
  for (let y = -diag; y <= diag; y += pitch) {
    ctx.moveTo(-diag, y);
    ctx.lineTo(diag, y);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.globalAlpha = alpha;
  ctx.stroke();
  ctx.restore();
}

function render(now) {
  const t = now * DRIFT_SPEED;

  ctx.globalAlpha = 1;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, width, height);

  // Focus the optical interference center in the open canvas field to the right of the plate.
  const baseX = width * 0.69;
  const baseY = height * 0.5;
  const maxR = Math.hypot(width, height) * 0.72;

  // Grating A: primary black concentric ring family drifting along an elliptical path
  const ax = baseX + Math.cos(t) * 68;
  const ay = baseY + Math.sin(t * 0.85) * 52;
  drawRingGrating(ax, ay, maxR, RING_PITCH, INK, STROKE_WIDTH, 0.86);

  // Grating B: cobalt concentric ring family moving in counter-phase to carve sweeping moire petals
  const bx = baseX - Math.cos(t * 1.12 + 0.7) * 76;
  const by = baseY - Math.sin(t * 0.92 + 0.4) * 58;
  drawRingGrating(bx, by, maxR, RING_PITCH * 1.045, COBALT, STROKE_WIDTH * 0.95, 0.78);

  // Grating C: subtly rocking parallel screen that multiplies the interference fringes
  const tilt = Math.sin(t * 0.65) * 0.24 + 0.12;
  drawLinearGrating(baseX, baseY, maxR, LINE_PITCH, tilt, INK, STROKE_WIDTH * 0.65, 0.42);

  // Minimal registration crosshairs marking the two moving centers
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(ax, ay, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = COBALT;
  ctx.beginPath();
  ctx.arc(bx, by, 4, 0, Math.PI * 2);
  ctx.fill();

  const deg = Math.abs((tilt * 180) / Math.PI);
  angleReadout.textContent = `${deg.toFixed(1)}°`;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
