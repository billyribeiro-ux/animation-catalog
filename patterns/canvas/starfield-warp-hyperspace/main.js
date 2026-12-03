/**
 * 3D-projected starfield streaking radially outward with smooth warp-speed acceleration.
 *
 * Each star's depth z is evaluated analytically from the exact integral of a smoothly pulsing
 * warp-speed curve, so acceleration, deceleration and trail elongation stay completely smooth
 * and deterministic regardless of frame rate.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STAR_COUNT = 540; // number of 3D stars in the cylindrical field
const DEPTH = 1400; // depth of the repeating 3D star volume
const BASE_SPEED = 420; // minimum cruising z-units per second
const BOOST_SPEED = 1180; // additional z-units per second at peak warp surge
const WARP_FREQ = 1.15; // radians per second of smooth acceleration cycles
const TRAIL_SECONDS = 0.16; // exposure window determining radial streak length
const FOCAL_RATIO = 0.58; // perspective focal length as share of min(width, height)
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const warpEl = document.querySelector('[data-warp]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let cx = 0;
let cy = 0;
let focal = 400;
let coreGlow = null;

// Deterministic star catalog.
let seed = 2049;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const starX = new Float32Array(STAR_COUNT);
const starY = new Float32Array(STAR_COUNT);
const starZ0 = new Float32Array(STAR_COUNT);
const starTint = new Uint8Array(STAR_COUNT); // 0 = white, 1 = cyan-blue, 2 = warm gold
const starSize = new Float32Array(STAR_COUNT);

for (let i = 0; i < STAR_COUNT; i++) {
  // Distribute outside a small central tunnel so streaks radiate cleanly from the vanishing point.
  const angle = rand() * Math.PI * 2;
  const rad = 70 + Math.pow(rand(), 0.72) * 1150;
  starX[i] = Math.cos(angle) * rad;
  starY[i] = Math.sin(angle) * rad;
  starZ0[i] = rand() * DEPTH;
  const pick = rand();
  starTint[i] = pick < 0.58 ? 0 : pick < 0.88 ? 1 : 2;
  starSize[i] = 0.85 + rand() * 1.45;
}

const COLORS = [
  [236, 245, 255],
  [118, 214, 255],
  [255, 216, 168],
];

// Analytical warp speed v(t) and exact distance integral S(t) = ∫ v(t) dt.
function warpSpeed(t) {
  return BASE_SPEED + BOOST_SPEED * (0.5 - 0.5 * Math.cos(t * WARP_FREQ));
}

function warpDistance(t) {
  return (BASE_SPEED + BOOST_SPEED * 0.5) * t - (BOOST_SPEED * 0.5 * Math.sin(t * WARP_FREQ)) / WARP_FREQ;
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  cx = width * 0.54;
  cy = height * 0.44;
  focal = Math.min(width, height) * FOCAL_RATIO;

  coreGlow = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(width, height) * 0.55);
  coreGlow.addColorStop(0, 'rgba(66, 146, 255, 0.22)');
  coreGlow.addColorStop(0.28, 'rgba(34, 66, 152, 0.11)');
  coreGlow.addColorStop(1, 'rgba(3, 5, 12, 0)');
}

function render(now) {
  const t = now + 1.05;
  const speed = warpSpeed(t);
  const travel = warpDistance(t);
  const trailDz = speed * TRAIL_SECONDS;
  const surge = (speed - BASE_SPEED) / BOOST_SPEED;

  if (warpEl) {
    const factor = 1.4 + surge * 7.8;
    warpEl.textContent = `${factor.toFixed(2)}c`;
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#03050c';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = coreGlow;
  ctx.fillRect(0, 0, width, height);

  // Subtle central vanishing-point halo that brightens at peak warp.
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';

  for (let i = 0; i < STAR_COUNT; i++) {
    let z = (starZ0[i] - travel) % DEPTH;
    if (z <= 0) z += DEPTH;
    if (z < 18) continue;

    const zPrev = Math.min(DEPTH, z + trailDz);
    const inv = focal / z;
    const invPrev = focal / zPrev;

    const x = cx + starX[i] * inv;
    const y = cy + starY[i] * inv;
    if (x < -120 || x > width + 120 || y < -120 || y > height + 120) continue;

    const xPrev = cx + starX[i] * invPrev;
    const yPrev = cy + starY[i] * invPrev;

    const closeness = 1 - z / DEPTH;
    const alpha = Math.min(1, closeness * closeness * 1.18 + 0.06);
    const col = COLORS[starTint[i]];
    const strokeW = Math.max(0.8, starSize[i] * (0.45 + closeness * 1.85));

    ctx.strokeStyle = `rgba(${col[0]}, ${col[1]}, ${col[2]}, ${alpha})`;
    ctx.lineWidth = strokeW;
    ctx.beginPath();
    ctx.moveTo(xPrev, yPrev);
    ctx.lineTo(x, y);
    ctx.stroke();

    // Bright pinpoint star head for foreground stars.
    if (closeness > 0.55) {
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.9})`;
      ctx.fillRect(x - strokeW * 0.5, y - strokeW * 0.5, strokeW, strokeW);
    }
  }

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
