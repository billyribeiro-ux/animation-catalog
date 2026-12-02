/**
 * Star tunnel. Each star keeps an angle, a distance from the axis and a depth; every frame the
 * depth shrinks by the speed and the star is projected through a pinhole camera and drawn as a
 * streak from where it was a moment ago. Rings spaced along the tunnel give the eye its scale,
 * and the vanishing point wanders so the tunnel seems to bend.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STARS = 720; // stars in the tunnel
const RINGS = 9; // rings marking the depth
const DEPTH = 2600; // px of depth a star travels before it wraps to the far end
const SPEED = 540; // px of depth travelled per second
const STREAK = 0.05; // seconds of travel each streak shows
const FOCAL = 0.85; // camera focal length, as a multiple of the hero height
const WALL = 440; // radius of the tunnel wall at the reference size
const GAP = 300; // px of depth between two rings
const WANDER = 0.07; // how far the vanishing point strays, as a share of the hero size
const SHADES = [ // per depth band: colour, line width and the depth it reaches to
  ['#ffffff', 2.2, 700],
  ['#b9f2ff', 1.5, 1400],
  ['#6aa4ff', 1, 2100],
  ['#34549f', 0.7, Infinity],
];
const PALETTE = { bg: '#05060a', ring: '#ff4fd8' };
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const latencyOut = document.querySelector('[data-latency]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let seed = 41;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Per star: a fixed spot on the tunnel wall (as a unit vector times its distance from the
// axis) and a depth. The wall spot needs no trigonometry in the frame loop.
const wallX = new Float32Array(STARS);
const wallY = new Float32Array(STARS);
const depth = new Float32Array(STARS);
const nearX = new Float32Array(STARS);
const nearY = new Float32Array(STARS);
const farX = new Float32Array(STARS);
const farY = new Float32Array(STARS);
const band = new Uint8Array(STARS);
for (let index = 0; index < STARS; index++) {
  const angle = random() * TAU;
  const wall = (0.03 + random() ** 0.7 * 0.97) * WALL;
  wallX[index] = Math.cos(angle) * wall;
  wallY[index] = Math.sin(angle) * wall;
  depth[index] = 80 + random() * (DEPTH - 80);
}

let width = 1;
let height = 1;
let unit = 1;
let focal = 600;
let vanishX = 0;
let vanishY = 0;
let glow = null;
let glowRadius = 1;

const pointer = { x: 0, y: 0, active: false };
hero.addEventListener('pointermove', (event) => {
  const rect = canvas.getBoundingClientRect();
  pointer.x = event.clientX - rect.left;
  pointer.y = event.clientY - rect.top;
  pointer.active = true;
});
hero.addEventListener('pointerleave', () => {
  pointer.active = false;
});

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.6, Math.min(1.4, Math.min(width / 1280, height / 720)));
  focal = height * FOCAL;
  vanishX = width * 0.62;
  vanishY = height * 0.42;
  glowRadius = 420 * unit;
  glow = ctx.createRadialGradient(0, 0, 0, 0, 0, glowRadius);
  glow.addColorStop(0, 'rgba(120, 220, 255, 0.34)');
  glow.addColorStop(0.4, 'rgba(90, 140, 255, 0.1)');
  glow.addColorStop(1, 'rgba(90, 140, 255, 0)');
}

let last = 0;
let shownLatency = -1;

function frame(now) {
  requestAnimationFrame(frame);
  const time = now / 1000;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  // The vanishing point follows the pointer, or wanders on its own.
  const aimX = pointer.active ? pointer.x : width * 0.62 + Math.sin(time * 0.43) * width * WANDER;
  const aimY = pointer.active ? pointer.y : height * 0.42 + Math.cos(time * 0.31) * height * WANDER * 1.4;
  const ease = 1 - Math.exp(-dt * 2.4);
  vanishX += (aimX - vanishX) * ease;
  vanishY += (aimY - vanishY) * ease;

  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, width, height);

  // Light at the end of the tunnel.
  ctx.save();
  ctx.translate(vanishX, vanishY);
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = glow;
  ctx.fillRect(-glowRadius, -glowRadius, glowRadius * 2, glowRadius * 2);
  ctx.restore();
  ctx.globalCompositeOperation = 'source-over';

  // Advance every star, then project it twice: now, and a moment ago.
  const speed = SPEED * unit;
  const wall = WALL * unit;
  for (let index = 0; index < STARS; index++) {
    let z = depth[index] - speed * dt;
    if (z < 70) z += DEPTH;
    depth[index] = z;
    const k = focal / z;
    const kBack = focal / (z + speed * STREAK);
    const ex = (wallX[index] / WALL) * wall;
    const ey = (wallY[index] / WALL) * wall;
    nearX[index] = vanishX + ex * k;
    nearY[index] = vanishY + ey * k;
    farX[index] = vanishX + ex * kBack;
    farY[index] = vanishY + ey * kBack;
    band[index] = z < SHADES[0][2] ? 0 : z < SHADES[1][2] ? 1 : z < SHADES[2][2] ? 2 : 3;
  }
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.9;
  for (let tone = 0; tone < 4; tone++) {
    ctx.strokeStyle = SHADES[tone][0];
    ctx.lineWidth = SHADES[tone][1] * unit;
    ctx.beginPath();
    for (let index = 0; index < STARS; index++) {
      if (band[index] !== tone) continue;
      ctx.moveTo(farX[index], farY[index]);
      ctx.lineTo(nearX[index], nearY[index]);
    }
    ctx.stroke();
  }

  // Rings: fixed distances apart, flowing toward the camera with the stars.
  const travel = (time * speed) % GAP;
  ctx.strokeStyle = PALETTE.ring;
  for (let ring = 0; ring < RINGS; ring++) {
    const z = ((((ring * GAP - travel) % DEPTH) + DEPTH) % DEPTH) + 150;
    if (z > 2400) continue;
    const share = 1 - z / 2600;
    ctx.globalAlpha = share * share * 0.55;
    ctx.lineWidth = Math.max(1, 3.2 * unit * share);
    ctx.beginPath();
    ctx.arc(vanishX, vanishY, (wall * focal) / z, 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tick = Math.floor(time * 3);
  if (tick !== shownLatency) {
    shownLatency = tick;
    latencyOut.textContent = `${String(7 + Math.floor(random() * 9)).padStart(2, '0')} ms`;
  }
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
