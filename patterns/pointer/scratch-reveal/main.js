/**
 * Scratch reveal: a brushed foil coating is drawn onto a 2D canvas over an image. Moving the
 * pointer erases the coating along the stroke with destination-out compositing.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BRUSH_RADIUS = 56; // radius of the circular scratch brush in px
const FEATHER = 0.35; // soft edge fraction (0 = crisp edge, 1 = fully feathered)
const AMBIENT_ORBIT = 34; // gentle widening sweep radius while hovered
// ---------------------------------------------------------------------------------------------

const card = document.querySelector('[data-card]');
const canvas = document.querySelector('[data-foil]');
const resetBtn = document.querySelector('[data-reset]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let lastPoint = null;
let hoverPoint = null;
let hoverAngle = 0;

function paintFoil() {
  ctx.globalCompositeOperation = 'source-over';
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#2a2e38');
  grad.addColorStop(0.45, '#3b404e');
  grad.addColorStop(0.7, '#262a34');
  grad.addColorStop(1, '#1d2028');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle brushed grain lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.lineWidth = 1;
  for (let y = 0; y < height; y += 4) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
    ctx.stroke();
  }

  // Engraved center label
  ctx.fillStyle = 'rgba(212, 175, 106, 0.72)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '500 12px Inter, system-ui, sans-serif';
  ctx.fillText('SCRATCH TO REVEAL · EDITION 09', width / 2, height / 2);
}

function resize() {
  width = Math.max(1, card.clientWidth);
  height = Math.max(1, card.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  paintFoil();
}

function eraseDot(x, y, radius = BRUSH_RADIUS) {
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  const inner = radius * (1 - FEATHER);
  const grad = ctx.createRadialGradient(x, y, inner, x, y, radius);
  grad.addColorStop(0, 'rgba(0, 0, 0, 1)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function eraseSegment(from, to) {
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  const steps = Math.max(1, Math.ceil(dist / (BRUSH_RADIUS * 0.25)));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    eraseDot(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t);
  }
}

card.addEventListener('pointermove', (event) => {
  const rect = card.getBoundingClientRect();
  const pt = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  hoverPoint = pt;
  if (lastPoint) eraseSegment(lastPoint, pt);
  else eraseDot(pt.x, pt.y);
  lastPoint = pt;
});

card.addEventListener('pointerleave', () => {
  lastPoint = null;
  hoverPoint = null;
});

resetBtn.addEventListener('click', () => {
  lastPoint = null;
  paintFoil();
});

new ResizeObserver(resize).observe(card);
resize();

// While the pointer rests inside the card, gently widen the aperture in a slow orbital sweep.
function frame() {
  if (hoverPoint) {
    hoverAngle += 0.08;
    const r = AMBIENT_ORBIT * Math.min(1.6, 0.5 + hoverAngle * 0.08);
    const ox = hoverPoint.x + Math.cos(hoverAngle) * r;
    const oy = hoverPoint.y + Math.sin(hoverAngle) * r * 0.72;
    eraseDot(ox, oy, BRUSH_RADIUS * 0.72);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
