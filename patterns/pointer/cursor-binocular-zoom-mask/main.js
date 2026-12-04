/**
 * Binocular lenses: two circular barrels follow the cursor. The page is a dimmed artwork;
 * inside each lens the same artwork is redrawn magnified around the focus point, offset a
 * little per lens for stereo depth and shifted with lens position for parallax. A bridge
 * and focus wheel tie the pair together.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ZOOM = 1.9; // magnification inside the lenses
const LENS_R = 84; // lens radius in px
const GAP = 26; // air between the two lenses
const FOLLOW = 8; // how fast the barrels chase the cursor, per second
const PARALLAX = 0.1; // how much the inner view shifts as a lens moves off centre
const STEREO = 7; // px of horizontal offset between the two eyes
const BREATH = 0.045; // slow zoom breathing at rest
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.25);
const BR = DPR;

let width = 1;
let height = 1;
let base = null;
let artwork = null;
const pointer = { x: 0, y: 0, seen: false };
const view = { x: 0, y: 0 };

function buildBase() {
  base = document.createElement('canvas');
  base.width = Math.max(1, Math.round(width * BR));
  base.height = Math.max(1, Math.round(height * BR));
  const bctx = base.getContext('2d');
  bctx.setTransform(BR, 0, 0, BR, 0, 0);
  if (artwork) {
    const s = Math.max(width / img.width, height / img.height);
    const dw = img.width * s;
    const dh = img.height * s;
    bctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh);
  } else {
    const g = bctx.createLinearGradient(0, 0, width, height);
    g.addColorStop(0, '#1a3038');
    g.addColorStop(0.5, '#3d5248');
    g.addColorStop(1, '#22242e');
    bctx.fillStyle = g;
    bctx.fillRect(0, 0, width, height);
    for (const [sx, sy, r, c] of [
      [0.22, 0.3, 200, 'rgba(226, 180, 110, 0.25)'],
      [0.6, 0.6, 260, 'rgba(94, 158, 150, 0.22)'],
      [0.8, 0.25, 170, 'rgba(200, 120, 80, 0.18)'],
      [0.42, 0.8, 220, 'rgba(60, 90, 110, 0.3)'],
    ]) {
      bctx.fillStyle = c;
      bctx.beginPath();
      bctx.arc(sx * width, sy * height, r, 0, Math.PI * 2);
      bctx.fill();
    }
  }
  const vignette = bctx.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.35,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.75
  );
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(1, 'rgba(0, 0, 0, 0.5)');
  bctx.fillStyle = vignette;
  bctx.fillRect(0, 0, width, height);
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!pointer.seen) {
    pointer.x = width * 0.52;
    pointer.y = height * 0.52;
  }
  buildBase();
}
new ResizeObserver(resize).observe(stage);
resize();
view.x = pointer.x;
view.y = pointer.y;

const img = new Image();
img.onload = () => {
  artwork = img;
  buildBase();
};
img.src = '/assets/depth-color.jpg';

const toLocal = (event) => {
  const box = stage.getBoundingClientRect();
  return { x: event.clientX - box.left, y: event.clientY - box.top };
};
window.addEventListener('pointermove', (event) => {
  const p = toLocal(event);
  pointer.x = p.x;
  pointer.y = p.y;
  pointer.seen = true;
});

function drawLens(cx, cy, zoom, eye) {
  const fx = view.x + (cx - width / 2) * PARALLAX + (eye ? STEREO / 2 : -STEREO / 2);
  const fy = view.y + (cy - height / 2) * PARALLAX;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, LENS_R, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(width / 2 - fx * zoom, height / 2 - fy * zoom);
  ctx.scale(zoom, zoom);
  ctx.drawImage(base, 0, 0, width, height);
  ctx.restore();

  ctx.strokeStyle = '#12171d';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(cx, cy, LENS_R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(226, 180, 110, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, LENS_R - 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - LENS_R * 0.42, cy);
  ctx.lineTo(cx - 9, cy);
  ctx.moveTo(cx + 9, cy);
  ctx.lineTo(cx + LENS_R * 0.42, cy);
  ctx.moveTo(cx, cy - LENS_R * 0.42);
  ctx.lineTo(cx, cy - 9);
  ctx.moveTo(cx, cy + 9);
  ctx.lineTo(cx, cy + LENS_R * 0.42);
  ctx.stroke();
  ctx.fillStyle = 'rgba(226, 180, 110, 0.8)';
  ctx.beginPath();
  ctx.arc(cx, cy, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

let last = performance.now();
function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  const ease = 1 - Math.exp(-dt * FOLLOW);
  view.x += (pointer.x - view.x) * ease;
  view.y += (pointer.y - view.y) * ease;
  const zoom = ZOOM * (1 + BREATH * Math.sin(t * 0.9));
  const offset = LENS_R + GAP / 2;

  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(base, 0, 0, width, height);
  ctx.fillStyle = 'rgba(7, 10, 13, 0.68)';
  ctx.fillRect(0, 0, width, height);

  drawLens(view.x - offset, view.y, zoom, 0);
  drawLens(view.x + offset, view.y, zoom, 1);

  // bridge between the barrels
  const x1 = view.x - offset + LENS_R - 8;
  const x2 = view.x + offset - LENS_R + 8;
  ctx.fillStyle = '#12171d';
  ctx.beginPath();
  ctx.roundRect(x1, view.y - 8, x2 - x1, 16, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(226, 180, 110, 0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x1 + 2, view.y - 2);
  ctx.lineTo(x2 - 2, view.y - 2);
  ctx.stroke();

  // focus wheel above the bridge
  const wy = view.y - LENS_R - 34;
  ctx.strokeStyle = '#12171d';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(view.x - 12, wy + 20);
  ctx.lineTo(view.x - offset + LENS_R * 0.5, view.y - LENS_R * 0.85);
  ctx.moveTo(view.x + 12, wy + 20);
  ctx.lineTo(view.x + offset - LENS_R * 0.5, view.y - LENS_R * 0.85);
  ctx.stroke();
  ctx.fillStyle = '#12171d';
  ctx.beginPath();
  ctx.roundRect(view.x - 17, wy, 34, 22, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(226, 180, 110, 0.4)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = -1; i <= 1; i++) {
    ctx.moveTo(view.x + i * 8, wy + 4);
    ctx.lineTo(view.x + i * 8, wy + 18);
  }
  ctx.stroke();

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
