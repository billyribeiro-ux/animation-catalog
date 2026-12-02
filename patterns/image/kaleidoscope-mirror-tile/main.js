/**
 * Kaleidoscope mirror tile: builds a seamless 2x2 mirrored tile from a source photograph and
 * reflects it across 6 alternating radial wedges while panning and rotating continuously.
 */

// --- Tunables ---------------------------------------------------------------------------------
const IMAGE_SRC = '/assets/abstract-08.jpg'; // colorful geometric source plate
const WEDGES = 6; // even number of radial wedges for seamless alternating mirror reflection
const PAN_SPEED_X = 68; // pixels per second of horizontal texture drift
const PAN_SPEED_Y = 44; // pixels per second of vertical texture drift
const SPIN_SPEED = 0.085; // radians per second of slow kaleidoscope barrel rotation
const TILE_SIZE = 512; // base quadrant resolution for the 2x2 seamless mirror tile
const ZOOM = 1.05; // texture scale inside each wedge
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d', { alpha: false });
const panEl = document.querySelector('[data-pan]');
const rotEl = document.querySelector('[data-rot]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const WEDGE_ANGLE = (Math.PI * 2) / WEDGES;

let width = 1;
let height = 1;
let pattern = null;
let startSec = performance.now() / 1000;

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

// Create a 2x2 mirrored offscreen tile so repeating the pattern pans infinitely with zero seams.
function buildMirrorPattern(img) {
  const tile = document.createElement('canvas');
  tile.width = TILE_SIZE * 2;
  tile.height = TILE_SIZE * 2;
  const tctx = tile.getContext('2d');

  // Center square crop from source image.
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  const sx = (img.naturalWidth - side) * 0.5;
  const sy = (img.naturalHeight - side) * 0.5;

  const drawQuad = (tx, ty, flipX, flipY) => {
    tctx.save();
    tctx.translate(tx + (flipX ? TILE_SIZE : 0), ty + (flipY ? TILE_SIZE : 0));
    tctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
    tctx.drawImage(img, sx, sy, side, side, 0, 0, TILE_SIZE, TILE_SIZE);
    tctx.restore();
  };

  drawQuad(0, 0, false, false);
  drawQuad(TILE_SIZE, 0, true, false);
  drawQuad(0, TILE_SIZE, false, true);
  drawQuad(TILE_SIZE, TILE_SIZE, true, true);

  return ctx.createPattern(tile, 'repeat');
}

function drawReticle(cx, cy, radius, spin) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(244, 241, 234, 0.16)';
  ctx.lineWidth = 1;

  // Outer aperture ring.
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Subtle 6-fold radial hairlines aligning with mirror axes.
  for (let i = 0; i < WEDGES; i++) {
    const a = i * WEDGE_ANGLE + spin;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (radius * 0.14), Math.sin(a) * (radius * 0.14));
    ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
    ctx.stroke();
  }

  // Center brass hub.
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#f7c77c';
  ctx.fill();
  ctx.restore();
}

function render(nowSec) {
  if (!pattern) return;
  const t = nowSec - startSec;
  const cx = width * 0.5;
  const cy = height * 0.5;
  const coverRadius = Math.hypot(cx, cy) + 4;
  const ringRadius = Math.min(width, height) * 0.42;

  const spin = t * SPIN_SPEED;
  const panX = t * PAN_SPEED_X + Math.sin(t * 0.55) * 48;
  const panY = t * PAN_SPEED_Y + Math.cos(t * 0.42) * 36;

  ctx.fillStyle = '#08090c';
  ctx.fillRect(0, 0, width, height);

  // Render 6 radial wedges; odd wedges reflect across their shared edge for seamless symmetry.
  for (let i = 0; i < WEDGES; i++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(i * WEDGE_ANGLE + spin);
    if (i % 2 === 1) {
      ctx.rotate(WEDGE_ANGLE);
      ctx.scale(1, -1);
    }

    ctx.beginPath();
    ctx.moveTo(0, 0);
    // Tiny angular overlap avoids subpixel background bleed between adjacent wedges.
    ctx.arc(0, 0, coverRadius, -0.004, WEDGE_ANGLE + 0.004);
    ctx.closePath();
    ctx.clip();

    ctx.scale(ZOOM, ZOOM);
    ctx.translate(panX, panY);
    ctx.fillStyle = pattern;
    ctx.fillRect(-panX - coverRadius, -panY - coverRadius, coverRadius * 2, coverRadius * 2);
    ctx.restore();
  }

  drawReticle(cx, cy, ringRadius, spin);

  const deg = Math.round(((spin * 180) / Math.PI) % 360);
  const px = Math.round(panX % 999);
  const py = Math.round(panY % 999);
  panEl.textContent = `${px >= 0 ? '+' : ''}${String(px).padStart(3, '0')}, ${py >= 0 ? '+' : ''}${String(py).padStart(3, '0')}`;
  rotEl.textContent = `${String((deg + 360) % 360).padStart(3, '0')}°`;
}

new ResizeObserver(resize).observe(stage);
resize();

const img = new Image();
img.src = IMAGE_SRC;
img.onload = () => {
  pattern = buildMirrorPattern(img);
  startSec = performance.now() / 1000;
  render(startSec);
  function loop(now) {
    render(now / 1000);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
};
