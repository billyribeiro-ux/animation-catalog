/**
 * Bouncing neon chords weaving a glowing cardioid envelope.
 *
 * Two points orbit a circular arena at harmonic angular speeds (theta and k * theta). The last
 * CHORD_COUNT chords are evaluated purely from the current clock, fading from bright cyan and
 * magenta at the active leading chord to deep violet at the tail while the multiplier glides.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CHORD_COUNT = 150; // trailing chords forming the luminous envelope
const ORBIT_SPEED = 1.65; // radians per second of the primary orbiting point
const CHORD_STEP = 0.044; // angular spacing between successive trailing chords
const BASE_RATIO = 2.0; // 2.0 produces a cardioid, 3.0 produces a nephroid
const RATIO_SWING = 0.55; // harmonic drift amplitude around BASE_RATIO
const RATIO_SPEED = 0.34; // radians per second of harmonic drift
const CENTER_X_RATIO = 0.65; // horizontal arena center on wide screens
const RADIUS_SCALE = 0.4; // circle radius as fraction of viewport height
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ratioEl = document.querySelector('[data-ratio]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let cx = 0;
let cy = 0;
let radius = 100;
let glowCyan = null;
let glowPink = null;
let backdropGrad = null;

function makeGlow(inner, mid) {
  const size = 64;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const g = off.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.35, mid);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return off;
}

glowCyan = makeGlow('rgba(235, 255, 255, 1)', 'rgba(46, 236, 255, 0.55)');
glowPink = makeGlow('rgba(255, 235, 248, 1)', 'rgba(255, 68, 164, 0.55)');

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  cx = width >= 900 ? width * CENTER_X_RATIO : width * 0.5;
  cy = height * 0.5;
  radius = Math.min(width * 0.36, height * RADIUS_SCALE);

  backdropGrad = ctx.createRadialGradient(cx, cy, radius * 0.1, cx, cy, radius * 1.45);
  backdropGrad.addColorStop(0, 'rgba(38, 28, 76, 0.42)');
  backdropGrad.addColorStop(0.6, 'rgba(12, 16, 36, 0.18)');
  backdropGrad.addColorStop(1, 'rgba(6, 7, 15, 0)');
}

function render(now) {
  const t = now + 4.2;
  const ratio = BASE_RATIO + Math.sin(t * RATIO_SPEED) * RATIO_SWING;
  const headAngle = t * ORBIT_SPEED;

  if (ratioEl) ratioEl.textContent = `${ratio.toFixed(2)}×`;

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#06070f';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = backdropGrad;
  ctx.fillRect(0, 0, width, height);

  // Arena boundary ring and subtle reference ticks.
  ctx.strokeStyle = 'rgba(130, 168, 224, 0.24)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(130, 168, 224, 0.12)';
  ctx.beginPath();
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const inner = radius + 5;
    const outer = radius + (i % 3 === 0 ? 12 : 8);
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
  }
  ctx.stroke();

  // Trailing neon chords weaving the cardioid caustic.
  ctx.globalCompositeOperation = 'lighter';
  const spin = t * 0.18;

  for (let i = CHORD_COUNT - 1; i >= 0; i--) {
    const life = 1 - i / CHORD_COUNT;
    const a1 = headAngle - i * CHORD_STEP;
    const a2 = a1 * ratio + spin;

    const x1 = cx + Math.cos(a1) * radius;
    const y1 = cy + Math.sin(a1) * radius;
    const x2 = cx + Math.cos(a2) * radius;
    const y2 = cy + Math.sin(a2) * radius;

    const hue = 192 + (1 - life) * 135; // cyan (192) -> magenta-pink (327)
    const alpha = 0.05 + life * life * 0.58;
    ctx.strokeStyle = `hsla(${hue}, 96%, ${52 + life * 22}%, ${alpha})`;
    ctx.lineWidth = 0.9 + life * 1.4;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Highlighted active leading chord and its two orbiting luminous nodes.
  const leadA1 = headAngle;
  const leadA2 = headAngle * ratio + spin;
  const lx1 = cx + Math.cos(leadA1) * radius;
  const ly1 = cy + Math.sin(leadA1) * radius;
  const lx2 = cx + Math.cos(leadA2) * radius;
  const ly2 = cy + Math.sin(leadA2) * radius;

  ctx.strokeStyle = 'rgba(232, 250, 255, 0.95)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(lx1, ly1);
  ctx.lineTo(lx2, ly2);
  ctx.stroke();

  ctx.drawImage(glowCyan, lx1 - 24, ly1 - 24, 48, 48);
  ctx.drawImage(glowPink, lx2 - 24, ly2 - 24, 48, 48);

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
