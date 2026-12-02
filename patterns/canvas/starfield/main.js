/**
 * Starfield. Stars sit in a slab of space in front of a pinhole camera: each frame they move
 * towards the viewer, get projected, and are sent to the back once they pass the camera or
 * leave the frame. Travel speed surges on a slow cycle, and a star that crosses more than a
 * few pixels in one frame is drawn as a streak from where it was to where it is now.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 720; // stars in flight
const SPEED = 0.24; // share of the depth a star crosses per second while cruising
const SURGE = 1.7; // extra speed multiplier at the peak of a surge
const SURGE_PERIOD = 5.5; // seconds from one surge to the next
const SURGE_HEAD_START = 0.3; // share of a period the first surge is already underway at load
const SPREAD = 0.62; // half-width of the star volume, as a share of the viewport width
const NEAR = 0.045; // depth at which a star passes the camera and is sent to the back
const STREAK = 2.2; // screen px of travel beyond which a star is drawn as a streak
const MAX_STREAK = 150; // px: longest streak drawn, so a slow frame cannot tear across the screen
const PARALLAX = 0.045; // how far the camera leans towards the pointer, in star-space units
const COLORS = ['#ffffff', '#bcd4ff', '#ffe2b8']; // white, blue-white, warm
const BACKGROUND = '#05060f';
const DPR_CAP = 1.5;
// ---------------------------------------------------------------------------------------------

const MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.25 : 1;
const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');

const rgba = (hex, alpha) => {
  const value = parseInt(hex.slice(1), 16);
  return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
};

// One soft dot per star colour; alpha and size are set per draw.
const sprites = COLORS.map((color) => {
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = 32;
  const g = sheet.getContext('2d');
  const gradient = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gradient.addColorStop(0, rgba(color, 1));
  gradient.addColorStop(0.28, rgba(color, 0.6));
  gradient.addColorStop(1, rgba(color, 0));
  g.fillStyle = gradient;
  g.fillRect(0, 0, 32, 32);
  return sheet;
});

const x = new Float32Array(COUNT);
const y = new Float32Array(COUNT);
const z = new Float32Array(COUNT);
const size = new Float32Array(COUNT);
const phase = new Float32Array(COUNT);
const screenX = new Float32Array(COUNT);
const screenY = new Float32Array(COUNT);
const color = new Uint8Array(COUNT);

let width = 0;
let height = 0;
let dpr = 1;
let centerX = 0;
let centerY = 0;
let scale = 1;
let haze;
let camX = 0;
let camY = 0;
let targetX = 0;
let targetY = 0;

function spawn(index, inFlight) {
  x[index] = Math.random() * 2 - 1;
  y[index] = Math.random() * 2 - 1;
  z[index] = inFlight ? NEAR + Math.random() * (1 - NEAR) : 1;
  size[index] = 0.5 + Math.random() * 1.3;
  const roll = Math.random();
  color[index] = roll < 0.6 ? 0 : roll < 0.85 ? 1 : 2;
  phase[index] = Math.random() * TAU;
  screenX[index] = 1e9; // no streak on the first frame after a spawn
  screenY[index] = 1e9;
}

function build() {
  dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  width = hero.clientWidth;
  height = hero.clientHeight;
  if (!width || !height) return;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  centerX = width * 0.5;
  centerY = height * 0.5;
  scale = SPREAD * width;
  haze = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, Math.max(width, height) * 0.7);
  haze.addColorStop(0, 'rgba(17, 24, 56, 0.55)');
  haze.addColorStop(1, 'rgba(5, 6, 15, 0)');
  for (let index = 0; index < COUNT; index++) spawn(index, true);
}

function step(dt, time) {
  const cycle = (time / SURGE_PERIOD + SURGE_HEAD_START) % 1;
  const pulse = 0.5 - 0.5 * Math.cos(cycle * TAU);
  const depthStep = SPEED * (1 + SURGE * pulse * pulse) * dt;

  camX += (targetX - camX) * Math.min(1, dt * 3);
  camY += (targetY - camY) * Math.min(1, dt * 3);

  for (let index = 0; index < COUNT; index++) {
    const depth = (z[index] -= depthStep);
    const k = scale / depth;
    const sx = centerX + (x[index] - camX) * k;
    const sy = centerY + (y[index] - camY) * k;
    if (depth < NEAR || sx < -40 || sx > width + 40 || sy < -40 || sy > height + 40) {
      spawn(index, false);
      continue;
    }
    const shade = color[index];
    const twinkle = 0.8 + 0.2 * Math.sin(time * (1 + size[index]) + phase[index]);
    ctx.globalAlpha = (0.45 + 0.55 * (1 - depth)) * twinkle;
    const radius = size[index] * (0.6 + 1.9 * (1 - depth));

    let dx = sx - screenX[index];
    let dy = sy - screenY[index];
    const travel = Math.hypot(dx, dy);
    if (travel > STREAK) {
      if (travel > MAX_STREAK) {
        dx *= MAX_STREAK / travel;
        dy *= MAX_STREAK / travel;
      }
      ctx.strokeStyle = COLORS[shade];
      ctx.lineWidth = radius * 1.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx - dx, sy - dy);
      ctx.lineTo(sx, sy);
      ctx.stroke();
    }
    const span = radius * 7;
    ctx.drawImage(sprites[shade], sx - span * 0.5, sy - span * 0.5, span, span);
    screenX[index] = sx;
    screenY[index] = sy;
  }
  ctx.globalAlpha = 1;
}

let last = performance.now();
let elapsed = 0;
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05) * MOTION;
  last = now;
  elapsed += dt;
  ctx.globalAlpha = 1;
  ctx.fillStyle = BACKGROUND;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, width, height);
  step(dt, elapsed);
  requestAnimationFrame(frame);
}

window.addEventListener(
  'pointermove',
  (event) => {
    targetX = (event.clientX / width - 0.5) * 2 * PARALLAX;
    targetY = (event.clientY / height - 0.5) * 2 * PARALLAX;
  },
  { passive: true },
);
document.addEventListener('pointerleave', () => {
  targetX = 0;
  targetY = 0;
});

build();
requestAnimationFrame(frame);
window.addEventListener('resize', build);
