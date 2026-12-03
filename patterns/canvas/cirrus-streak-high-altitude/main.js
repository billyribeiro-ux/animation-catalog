/**
 * Cirrus streak high altitude.
 *
 * Wispy mares-tail cirrus clouds are drawn as layered, feathered ice-crystal ribbons that
 * drift and shear at altitude-dependent speeds across a deep cobalt upper-atmosphere sky.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STREAK_COUNT = 22; // number of cirrus filament ribbons
const SHEAR_SPEED = 72; // base jet-stream drift speed in px/s
const CURL_AMP = 28; // vertical curvature of the hooked mares-tail tips
const STRANDS = 5; // feathered sub-strands per cirrus streak
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;

const streaks = Array.from({ length: STREAK_COUNT }, (_, i) => ({
  x: (i / STREAK_COUNT) * 1.4 - 0.2,
  y: 0.08 + ((i * 43) % 100) / 100 * 0.62,
  len: 260 + (i % 5) * 95,
  speed: 0.65 + (i % 4) * 0.28,
  tilt: -0.06 - (i % 3) * 0.035,
  phase: i * 1.3,
  alpha: 0.14 + (i % 4) * 0.055,
}));

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(now) {
  // Deep high-altitude cobalt to pale horizon.
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#0c234a');
  sky.addColorStop(0.5, '#1f4e8c');
  sky.addColorStop(0.85, '#598ec9');
  sky.addColorStop(1, '#a9cae8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  ctx.lineCap = 'round';
  for (const s of streaks) {
    const span = width + s.len * 1.8;
    const x0 = ((s.x * width + now * SHEAR_SPEED * s.speed) % span + span) % span - s.len * 0.9;
    const y0 = s.y * height + Math.sin(now * 0.4 + s.phase) * 10;
    const stretch = 1 + 0.18 * Math.sin(now * 0.65 + s.phase);
    const len = s.len * stretch;

    for (let k = 0; k < STRANDS; k++) {
      const f = (k / (STRANDS - 1) - 0.5) * 2;
      const offsetY = f * 12;
      const curl = Math.sin(now * 0.9 + s.phase + k * 0.4) * CURL_AMP * 0.45 + CURL_AMP;
      ctx.strokeStyle = `rgba(244, 249, 255, ${(s.alpha * (1 - Math.abs(f) * 0.55)).toFixed(3)})`;
      ctx.lineWidth = (1 - Math.abs(f) * 0.5) * 5.5;
      ctx.beginPath();
      ctx.moveTo(x0, y0 + offsetY);
      ctx.bezierCurveTo(
        x0 + len * 0.35,
        y0 + offsetY + len * s.tilt * 0.4,
        x0 + len * 0.72,
        y0 + offsetY + len * s.tilt - curl * 0.35,
        x0 + len,
        y0 + offsetY + len * s.tilt - curl
      );
      ctx.stroke();
    }
  }
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
