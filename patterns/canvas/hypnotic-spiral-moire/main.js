/**
 * Hypnotic spiral moire. Two multi-arm Archimedean spirals of opposite chirality are
 * pre-rendered onto offscreen canvases and counter-rotated with additive blending and a
 * gentle eccentric drift, generating luminous blooming moire petal rings at minimal draw cost.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ARMS = 16; // interleaved Archimedean spiral arms per layer
const TURNS = 0.72; // revolutions each arm winds from center to outer edge
const SPEED_CW = 0.58; // clockwise spiral angular speed (rad/s)
const SPEED_CCW = -0.38; // counter-clockwise spiral angular speed (rad/s)
const DRIFT_RADIUS = 24; // gentle eccentric center orbit amplitude in px
const DRIFT_SPEED = 0.92; // eccentric orbit angular velocity (rad/s)
const LINE_WIDTH = 2.1; // core spiral arm stroke width in px
const COLOR_CW = '#2ed4ff'; // luminous electric-cyan clockwise spiral
const COLOR_CCW = '#ff8c42'; // luminous amber-coral counter-clockwise spiral
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const deltaEl = document.querySelector('[data-delta]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TWO_PI = Math.PI * 2;

let width = 1280;
let height = 720;
let cx = 800;
let cy = 360;
let radius = 340;
let spiralCW = null;
let spiralCCW = null;
let bgGlow = null;

// Pre-bake a crisp multi-arm Archimedean spiral with soft bloom halo onto an offscreen canvas.
function bakeSpiral(rad, direction, color, glowColor) {
  const pad = 16;
  const dim = Math.ceil((rad + pad) * 2);
  const off = document.createElement('canvas');
  off.width = Math.round(dim * DPR);
  off.height = Math.round(dim * DPR);
  const g = off.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);

  const half = dim / 2;
  const maxTheta = TURNS * TWO_PI;
  const steps = 140;

  const traceArms = () => {
    g.beginPath();
    for (let arm = 0; arm < ARMS; arm++) {
      const baseAngle = (arm / ARMS) * TWO_PI;
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const r = 10 + u * (rad - 10);
        const theta = baseAngle + direction * u * maxTheta;
        const x = half + Math.cos(theta) * r;
        const y = half + Math.sin(theta) * r;
        if (s === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
    }
  };

  // Tight soft halo so open diamond cells stay pure obsidian between luminous moire petals.
  traceArms();
  g.strokeStyle = glowColor;
  g.lineWidth = LINE_WIDTH * 2.1;
  g.lineCap = 'round';
  g.stroke();

  // Crisp luminous core pass.
  traceArms();
  g.strokeStyle = color;
  g.lineWidth = LINE_WIDTH;
  g.stroke();

  // Soft radial fade mask at the outer perimeter so rings dissolve into obsidian cleanly.
  g.globalCompositeOperation = 'destination-in';
  const mask = g.createRadialGradient(half, half, rad * 0.62, half, half, rad + 4);
  mask.addColorStop(0, 'rgba(255, 255, 255, 1)');
  mask.addColorStop(0.84, 'rgba(255, 255, 255, 0.85)');
  mask.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = mask;
  g.fillRect(0, 0, dim, dim);

  return { canvas: off, size: dim };
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const wide = width >= 900;
  cx = wide ? width * 0.63 : width * 0.5;
  cy = height * 0.5;
  radius = Math.min(wide ? width * 0.35 : width * 0.44, height * 0.46);

  spiralCW = bakeSpiral(radius, 1, COLOR_CW, 'rgba(38, 206, 255, 0.16)');
  spiralCCW = bakeSpiral(radius, -1, COLOR_CCW, 'rgba(255, 134, 58, 0.16)');

  bgGlow = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 1.15);
  bgGlow.addColorStop(0, 'rgba(28, 22, 54, 0.32)');
  bgGlow.addColorStop(0.55, 'rgba(12, 14, 28, 0.16)');
  bgGlow.addColorStop(1, 'rgba(7, 8, 15, 0)');
}

const startTime = performance.now();

function render(elapsed) {
  const aCW = elapsed * SPEED_CW + 0.3;
  const aCCW = elapsed * SPEED_CCW - 0.5;
  const ox = Math.cos(elapsed * DRIFT_SPEED) * DRIFT_RADIUS;
  const oy = Math.sin(elapsed * DRIFT_SPEED * 0.82) * DRIFT_RADIUS;

  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#07080f';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = bgGlow;
  ctx.fillRect(0, 0, width, height);

  // Additive composite lights up every spiral crossing into luminous pearl-white petal rings.
  ctx.globalCompositeOperation = 'lighter';

  ctx.save();
  ctx.translate(cx + ox * 0.5, cy + oy * 0.5);
  ctx.rotate(aCW);
  ctx.drawImage(spiralCW.canvas, -spiralCW.size * 0.5, -spiralCW.size * 0.5, spiralCW.size, spiralCW.size);
  ctx.restore();

  ctx.save();
  ctx.translate(cx - ox * 0.5, cy - oy * 0.5);
  ctx.rotate(aCCW);
  ctx.drawImage(spiralCCW.canvas, -spiralCCW.size * 0.5, -spiralCCW.size * 0.5, spiralCCW.size, spiralCCW.size);
  ctx.restore();

  // Subtle luminous center aperture pin.
  ctx.globalCompositeOperation = 'source-over';
  ctx.beginPath();
  ctx.arc(cx, cy, 6.5, 0, TWO_PI);
  ctx.fillStyle = '#fff5e6';
  ctx.fill();

  const relDeg = Math.round(((((aCW - aCCW) % TWO_PI) + TWO_PI) % TWO_PI) * (180 / Math.PI)) % 360;
  deltaEl.textContent = `${String(relDeg).padStart(3, '0')}°`;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render((now - startTime) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
