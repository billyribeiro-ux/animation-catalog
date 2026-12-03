/**
 * 6-fold hexagonal canvas kaleidoscope.
 *
 * Twelve 30-degree triangular wedges are clipped around the viewport center; every odd wedge
 * is mirrored horizontally so adjacent seams match continuously while the source photograph
 * drifts and rotates beneath the mask.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SEGMENTS = 12; // 12 mirrored wedges = 6-fold hexagonal symmetry
const ROTATE_SPEED = 0.24; // radians per second
const DRIFT_SPEED = 0.28; // speed of source photograph drift
const ZOOM = 1.25; // source image scale inside each wedge
const IMAGE_SRC = '/assets/abstract-01.jpg';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const angleOut = document.querySelector('[data-angle]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let radius = 1;

const img = new Image();
img.src = IMAGE_SRC;

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  radius = Math.hypot(width / 2, height / 2) + 8;
}

function draw(now) {
  const t = now / 1000;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#0a0b0e';
  ctx.fillRect(0, 0, width, height);

  if (!img.complete || !img.naturalWidth) return;

  const cx = width * 0.56;
  const cy = height * 0.5;
  const wedge = (Math.PI * 2) / SEGMENTS;
  const baseAngle = t * ROTATE_SPEED;
  const driftX = Math.cos(t * DRIFT_SPEED) * 140;
  const driftY = Math.sin(t * DRIFT_SPEED * 0.77) * 110;
  const drawW = radius * 2 * ZOOM;
  const drawH = (drawW * img.naturalHeight) / img.naturalWidth;

  for (let i = 0; i < SEGMENTS; i++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(baseAngle + i * wedge);

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius, -wedge * 0.51, wedge * 0.51);
    ctx.closePath();
    ctx.clip();

    if (i % 2 === 1) {
      ctx.scale(1, -1);
    }

    ctx.rotate(t * 0.08);
    ctx.drawImage(img, -drawW * 0.5 + driftX, -drawH * 0.5 + driftY, drawW, drawH);
    ctx.restore();
  }

  // Subtle hexagonal hairline guide at the center
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(baseAngle);
  ctx.beginPath();
  const hexR = Math.min(width, height) * 0.34;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const x = Math.cos(a) * hexR;
    const y = Math.sin(a) * hexR;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.strokeStyle = 'rgba(243, 239, 232, 0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  const deg = ((baseAngle * 180) / Math.PI) % 360;
  angleOut.textContent = `${deg.toFixed(1).padStart(5, '0')}°`;
}

new ResizeObserver(resize).observe(hero);
resize();

function frame(now) {
  draw(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
