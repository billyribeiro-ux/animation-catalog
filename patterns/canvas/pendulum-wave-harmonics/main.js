/**
 * Fifteen uncoupled pendulums of calibrated lengths swing in phase, forming traveling sine
 * waves, double helices and braided patterns on a 2D canvas.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 15; // number of uncoupled pendulums
const CYCLE = 42; // seconds for all pendulums to realign
const BASE_OSC = 24; // oscillations of the longest pendulum per cycle
const MAX_ANGLE = 0.56; // peak swing angle in radians
const WARMUP = 3.2; // seconds offset so the wave is already braided on load
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

// Pre-rendered warm glow sprite for the pendulum bobs.
const bobGlow = document.createElement('canvas');
bobGlow.width = 64;
bobGlow.height = 64;
const gCtx = bobGlow.getContext('2d');
const g = gCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
g.addColorStop(0, 'rgba(255, 206, 138, 0.95)');
g.addColorStop(0.35, 'rgba(230, 169, 92, 0.35)');
g.addColorStop(1, 'rgba(230, 169, 92, 0)');
gCtx.fillStyle = g;
gCtx.fillRect(0, 0, 64, 64);

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(now) {
  const t = now + WARMUP;
  ctx.fillStyle = '#0c0b0e';
  ctx.fillRect(0, 0, width, height);

  const pivotX = width * 0.56;
  const pivotY = height * 0.08;
  const minLen = Math.min(width, height) * 0.24;
  const maxLen = Math.min(width, height) * 0.72;

  // Subtle top gantry bar.
  ctx.strokeStyle = 'rgba(244, 239, 230, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pivotX - width * 0.28, pivotY);
  ctx.lineTo(pivotX + width * 0.28, pivotY);
  ctx.stroke();

  const bobs = [];

  for (let i = 0; i < COUNT; i++) {
    const frac = i / (COUNT - 1);
    const freq = (BASE_OSC + i) / CYCLE;
    const angle = Math.sin(t * Math.PI * 2 * freq) * MAX_ANGLE;
    const len = maxLen - frac * (maxLen - minLen);
    const bx = pivotX + Math.sin(angle) * len;
    const by = pivotY + Math.cos(angle) * len;
    bobs.push({ x: bx, y: by, frac, angle });

    // Subtle arc guide for every third pendulum.
    if (i % 3 === 0) {
      ctx.strokeStyle = 'rgba(244, 239, 230, 0.045)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, len, Math.PI * 0.5 - MAX_ANGLE, Math.PI * 0.5 + MAX_ANGLE);
      ctx.stroke();
    }

    // Suspension rod.
    ctx.strokeStyle = `rgba(244, 239, 230, ${0.08 + frac * 0.14})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }

  // Connecting wave ribbon through all 15 bobs.
  ctx.strokeStyle = 'rgba(230, 169, 92, 0.42)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < bobs.length; i++) {
    const b = bobs[i];
    if (i === 0) ctx.moveTo(b.x, b.y);
    else ctx.lineTo(b.x, b.y);
  }
  ctx.stroke();

  // Draw bobs with warm glow and brass-to-ivory gradient tint.
  for (let i = 0; i < bobs.length; i++) {
    const b = bobs[i];
    const radius = 5.5 + (1 - b.frac) * 5;
    const glowSize = radius * 5.2;
    ctx.drawImage(bobGlow, b.x - glowSize * 0.5, b.y - glowSize * 0.5, glowSize, glowSize);

    ctx.fillStyle = `hsl(${34 + b.frac * 18}, ${72 - b.frac * 18}%, ${62 + b.frac * 22}%)`;
    ctx.beginPath();
    ctx.arc(b.x, b.y, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff9f0';
    ctx.beginPath();
    ctx.arc(b.x - radius * 0.25, b.y - radius * 0.25, radius * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Pivot anchor dot.
  ctx.fillStyle = '#e6a95c';
  ctx.beginPath();
  ctx.arc(pivotX, pivotY, 4, 0, Math.PI * 2);
  ctx.fill();
}

new ResizeObserver(resize).observe(hero);
resize();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
