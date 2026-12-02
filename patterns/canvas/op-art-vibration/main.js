/**
 * Op-Art Vibration.
 *
 * High-contrast sinusoidal ribbons warp through a travelling compression wave while alternating
 * bands counter-oscillate in phase, producing classic Bridget Riley-inspired optical vibration
 * with crisp vermilion resonance seams along peak curvature ridges.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STRIPE_COUNT = 34; // number of alternating vertical ribbons across the canvas
const ROW_STEPS = 72; // vertical curve subdivisions per ribbon
const WAVE_AMPLITUDE = 0.055; // horizontal sinusoidal sway relative to viewport width
const PINCH_STRENGTH = 0.52; // optical compression intensity at travelling wave ridges
const WAVE_SPEED = 1.65; // primary undulation speed in radians per second
const VIBRATION_SPEED = 9.2; // rapid counter-phase micro-oscillation speed
const INK = '#0d0d0f';
const ALABASTER = '#f7f5ef';
const ACCENT = '#ff4526';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const freqReadout = document.querySelector('[data-freq]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;

// Reusable coordinate buffers for left/right edges of each ribbon (zero per-frame GC).
const leftEdge = new Float32Array(ROW_STEPS + 1);
const rightEdge = new Float32Array(ROW_STEPS + 1);
const yCoords = new Float32Array(ROW_STEPS + 1);

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  for (let r = 0; r <= ROW_STEPS; r++) {
    yCoords[r] = (r / ROW_STEPS) * (height + 4) - 2;
  }
}

// Compute the warped x-coordinate for ribbon boundary u in [0..1] at normalized height v in [0..1].
function boundaryX(u, v, now, oddShift) {
  // Primary travelling optical wave
  const wave1 = Math.sin(v * Math.PI * 3.2 - now * WAVE_SPEED + u * 2.4);
  const wave2 = Math.cos(v * Math.PI * 5.6 + now * WAVE_SPEED * 0.72 - u * 4.1) * 0.42;

  // Travelling horizontal compression ridge (the classic op-art pinch)
  const ridgeCenter = 0.5 + 0.34 * Math.sin(now * 0.95 + v * 2.2);
  const dist = u - ridgeCenter;
  const pinch = -Math.sin(dist * Math.PI * 2.2) * Math.exp(-((dist / 0.32) ** 2)) * PINCH_STRENGTH * 0.14;

  // Counter-phase optical vibration between adjacent edges
  const shimmer = Math.sin(now * VIBRATION_SPEED + v * 16 + u * 18) * 0.0045 * oddShift;

  const warpedU = u + (wave1 + wave2) * WAVE_AMPLITUDE + pinch + shimmer;
  return warpedU * width;
}

function render(now) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = ALABASTER;
  ctx.fillRect(0, 0, width, height);

  // Overscan by 3 stripes on each side so the viewport edges never expose gaps during sway.
  const margin = 3;
  const total = STRIPE_COUNT + margin * 2;

  for (let i = -margin; i < STRIPE_COUNT + margin; i++) {
    const isInk = ((i + total) & 1) === 0;
    const isAccentStripe = i === Math.floor(STRIPE_COUNT * 0.62) || i === Math.floor(STRIPE_COUNT * 0.64);
    if (!isInk && !isAccentStripe) continue;

    const u0 = i / STRIPE_COUNT;
    const u1 = (i + 1) / STRIPE_COUNT;
    const shift0 = i % 2 === 0 ? 1 : -1;
    const shift1 = (i + 1) % 2 === 0 ? 1 : -1;

    for (let r = 0; r <= ROW_STEPS; r++) {
      const v = r / ROW_STEPS;
      // Modulate ribbon thickness smoothly along vertical crest zones for optical depth
      const swell = 0.5 + 0.36 * Math.sin(v * Math.PI * 4.0 - now * WAVE_SPEED * 1.2 + u0 * 5.2);
      const xA = boundaryX(u0, v, now, shift0);
      const xB = boundaryX(u1, v, now, shift1);
      const mid = (xA + xB) * 0.5;
      const halfW = (xB - xA) * (isAccentStripe ? 0.24 : 0.32 + swell * 0.38);
      leftEdge[r] = mid - halfW;
      rightEdge[r] = mid + halfW;
    }

    ctx.beginPath();
    ctx.moveTo(leftEdge[0], yCoords[0]);
    for (let r = 1; r <= ROW_STEPS; r++) {
      ctx.lineTo(leftEdge[r], yCoords[r]);
    }
    for (let r = ROW_STEPS; r >= 0; r--) {
      ctx.lineTo(rightEdge[r], yCoords[r]);
    }
    ctx.closePath();
    ctx.fillStyle = isAccentStripe ? ACCENT : INK;
    ctx.fill();
  }

  // Secondary horizontal counter-phase interference slits across the upper-right focal zone
  const bandTop = height * 0.14;
  const bandBottom = height * 0.86;
  const slitCount = 18;
  ctx.save();
  ctx.globalCompositeOperation = 'difference';
  ctx.fillStyle = ALABASTER;
  for (let s = 0; s < slitCount; s++) {
    const f = s / (slitCount - 1);
    const y = bandTop + f * (bandBottom - bandTop);
    const cx = width * (0.58 + 0.16 * Math.sin(now * 1.15 + f * 3.1));
    const span = width * (0.14 + 0.08 * Math.cos(f * Math.PI * 2 - now * 1.8));
    const h = 4 + 5 * (0.5 + 0.5 * Math.sin(now * 4.5 + s * 0.9));
    ctx.fillRect(cx - span * 0.5, y, span, h);
  }
  ctx.restore();

  const hz = 2.8 + 0.9 * (0.5 + 0.5 * Math.sin(now * 1.8));
  freqReadout.textContent = `${hz.toFixed(1)} Hz`;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
