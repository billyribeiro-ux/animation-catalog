/**
 * Frosted pane. The frost is a canvas texture laid over the print; the pointer erases with a
 * soft destination-out brush stamped along its path, and every frame the whole pane is
 * re-coated with a whisper of fog that slowly breathes the frost back over the cleared
 * areas. Fog, brush and noise are pre-rendered offscreen so the frame loop only blits.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BRUSH_RADIUS = 86; // px of the clear spot at the pointer
const STAMP_ALPHA = 0.5; // erase strength per stamp along the path
const HOLD_ALPHA = 0.2; // erase strength per frame while the pointer rests on the pane
const REFOG_ALPHA = 0.022; // fog re-coated per frame; ~2.5 s to re-fog a cleared spot
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-card]');
const canvas = document.querySelector('[data-frost]');
const ctx = canvas.getContext('2d');

let fog = null; // pre-rendered frost texture
let brush = null; // pre-rendered soft eraser sprite
let px = -1;
let py = -1;
let lastX = null;
let lastY = null;

function buildTextures(w, h) {
  fog = document.createElement('canvas');
  fog.width = w;
  fog.height = h;
  const g = fog.getContext('2d');
  g.fillStyle = '#e8edf2';
  g.fillRect(0, 0, w, h);
  const noise = document.createElement('canvas');
  noise.width = 256;
  noise.height = 256;
  const nctx = noise.getContext('2d');
  const n = nctx.createImageData(256, 256);
  for (let i = 0; i < n.data.length; i += 4) {
    const v = 190 + Math.random() * 65;
    n.data[i] = v;
    n.data[i + 1] = v;
    n.data[i + 2] = v;
    n.data[i + 3] = 255;
  }
  nctx.putImageData(n, 0, 0);
  g.globalAlpha = 0.26;
  g.fillStyle = g.createPattern(noise, 'repeat');
  g.fillRect(0, 0, w, h);
  const sheen = g.createLinearGradient(0, 0, w, h);
  sheen.addColorStop(0, 'rgba(255,255,255,0.22)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(148,166,182,0.2)');
  g.globalAlpha = 1;
  g.fillStyle = sheen;
  g.fillRect(0, 0, w, h);

  brush = document.createElement('canvas');
  brush.width = brush.height = BRUSH_RADIUS * 2;
  const b = brush.getContext('2d');
  const spot = b.createRadialGradient(BRUSH_RADIUS, BRUSH_RADIUS, 0, BRUSH_RADIUS, BRUSH_RADIUS, BRUSH_RADIUS);
  spot.addColorStop(0, 'rgba(0,0,0,1)');
  spot.addColorStop(0.55, 'rgba(0,0,0,0.7)');
  spot.addColorStop(1, 'rgba(0,0,0,0)');
  b.fillStyle = spot;
  b.fillRect(0, 0, brush.width, brush.height);
}

function layout() {
  const rect = card.getBoundingClientRect();
  canvas.width = Math.max(2, Math.round(rect.width));
  canvas.height = Math.max(2, Math.round(rect.height));
  buildTextures(canvas.width, canvas.height);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.drawImage(fog, 0, 0);
}

function stamp(x, y, alpha) {
  ctx.globalCompositeOperation = 'destination-out';
  ctx.globalAlpha = alpha;
  ctx.drawImage(brush, x - BRUSH_RADIUS, y - BRUSH_RADIUS, BRUSH_RADIUS * 2, BRUSH_RADIUS * 2);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

window.addEventListener('pointermove', (event) => {
  px = event.clientX;
  py = event.clientY;
});

function frame() {
  const rect = canvas.getBoundingClientRect();
  const x = px - rect.left;
  const y = py - rect.top;
  const inside = px >= 0 && x >= 0 && y >= 0 && x <= rect.width && y <= rect.height;

  if (inside) {
    if (lastX !== null) {
      const d = Math.hypot(x - lastX, y - lastY);
      const steps = Math.max(1, Math.ceil(d / 22));
      for (let i = 1; i <= steps; i++) {
        stamp(lastX + ((x - lastX) * i) / steps, lastY + ((y - lastY) * i) / steps, STAMP_ALPHA);
      }
    }
    stamp(x, y, HOLD_ALPHA);
    lastX = x;
    lastY = y;
  } else {
    lastX = null;
    lastY = null;
  }

  // The pane slowly breathes fog back over everywhere the pointer has left.
  ctx.globalAlpha = REFOG_ALPHA;
  ctx.drawImage(fog, 0, 0);
  ctx.globalAlpha = 1;
  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
