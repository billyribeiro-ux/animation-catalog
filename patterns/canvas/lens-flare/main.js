/**
 * Optical lens flare following a moving light source across a dark anamorphic frame.
 *
 * Every bloom, starburst, prismatic ring and hexagonal aperture ghost is pre-baked onto small
 * offscreen sprites once at init and composited additively along the line passing from the
 * light source through the optical center. Pointer movement guides the light with damped
 * inertia; while hovered, a subtle orbital drift keeps the reflections alive.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_DAMPING = 4.6; // speed at which the light source eases toward the pointer
const HOVER_ORBIT = 68; // radius of gentle drift while hovered in pixels
const ANAMORPHIC_WIDTH = 1.05; // horizontal cobalt streak span relative to viewport width
const GHOST_SCALE = 1.0; // overall scale multiplier for internal aperture ghosts
const STARBURST_RAYS = 8; // diffraction spikes radiating from the primary light source
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const angleOut = document.querySelector('[data-angle]');
const coordsOut = document.querySelector('[data-coords]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;

// Start upper-left so initial frame shows a dramatic diagonal chain across the viewport;
// hovering moves toward the upper-right target, swinging the entire optical axis across!
let lightX = 0.24 * width;
let lightY = 0.27 * height;
let targetX = lightX;
let targetY = lightY;
let pointerActive = false;
let pointerX = targetX;
let pointerY = targetY;

// Pre-bake sprites once to avoid per-frame gradient creation in software rendering.
function makeRadialSprite(size, stops) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  const r = size * 0.5;
  const g = octx.createRadialGradient(r, r, 0, r, r, r);
  for (const [offset, color] of stops) g.addColorStop(offset, color);
  octx.fillStyle = g;
  octx.fillRect(0, 0, size, size);
  return off;
}

function makeHexSprite(size, fillRgba, rimRgba) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  const cx = size * 0.5;
  const cy = size * 0.5;
  const rad = size * 0.42;
  octx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) octx.moveTo(x, y);
    else octx.lineTo(x, y);
  }
  octx.closePath();
  const g = octx.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad);
  g.addColorStop(0, fillRgba);
  g.addColorStop(0.75, fillRgba);
  g.addColorStop(1, rimRgba);
  octx.fillStyle = g;
  octx.fill();
  octx.strokeStyle = rimRgba;
  octx.lineWidth = Math.max(1.5, size * 0.018);
  octx.stroke();
  return off;
}

function makeStreakSprite(w, h) {
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d');
  const gX = octx.createLinearGradient(0, 0, w, 0);
  gX.addColorStop(0, 'rgba(64, 150, 255, 0)');
  gX.addColorStop(0.28, 'rgba(72, 168, 255, 0.28)');
  gX.addColorStop(0.45, 'rgba(170, 224, 255, 0.72)');
  gX.addColorStop(0.5, 'rgba(255, 252, 244, 0.95)');
  gX.addColorStop(0.55, 'rgba(170, 224, 255, 0.72)');
  gX.addColorStop(0.72, 'rgba(72, 168, 255, 0.28)');
  gX.addColorStop(1, 'rgba(64, 150, 255, 0)');
  octx.fillStyle = gX;
  octx.fillRect(0, 0, w, h);

  // Fade vertically to a razor-sharp anamorphic beam
  octx.globalCompositeOperation = 'destination-in';
  const gY = octx.createLinearGradient(0, 0, 0, h);
  gY.addColorStop(0, 'rgba(0,0,0,0)');
  gY.addColorStop(0.36, 'rgba(0,0,0,0.35)');
  gY.addColorStop(0.5, 'rgba(0,0,0,1)');
  gY.addColorStop(0.64, 'rgba(0,0,0,0.35)');
  gY.addColorStop(1, 'rgba(0,0,0,0)');
  octx.fillStyle = gY;
  octx.fillRect(0, 0, w, h);
  return off;
}

function makeStarburstSprite(size) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  const c = size * 0.5;
  octx.translate(c, c);
  for (let i = 0; i < STARBURST_RAYS; i++) {
    octx.save();
    octx.rotate((i / STARBURST_RAYS) * Math.PI);
    const len = i % 2 === 0 ? c * 0.96 : c * 0.62;
    const g = octx.createLinearGradient(-len, 0, len, 0);
    g.addColorStop(0, 'rgba(255, 226, 185, 0)');
    g.addColorStop(0.46, 'rgba(255, 236, 206, 0.35)');
    g.addColorStop(0.5, 'rgba(255, 255, 255, 0.95)');
    g.addColorStop(0.54, 'rgba(255, 236, 206, 0.35)');
    g.addColorStop(1, 'rgba(255, 226, 185, 0)');
    octx.fillStyle = g;
    octx.fillRect(-len, -1.6, len * 2, 3.2);
    octx.restore();
  }
  return off;
}

const SUN_CORE = makeRadialSprite(256, [
  [0, 'rgba(255, 255, 255, 1)'],
  [0.12, 'rgba(255, 246, 226, 0.92)'],
  [0.32, 'rgba(255, 198, 128, 0.44)'],
  [0.64, 'rgba(98, 152, 255, 0.14)'],
  [1, 'rgba(40, 80, 180, 0)'],
]);

const CHROMATIC_RING = makeRadialSprite(256, [
  [0, 'rgba(0, 0, 0, 0)'],
  [0.64, 'rgba(80, 150, 255, 0)'],
  [0.74, 'rgba(92, 168, 255, 0.24)'],
  [0.82, 'rgba(115, 235, 195, 0.28)'],
  [0.89, 'rgba(255, 186, 98, 0.3)'],
  [0.95, 'rgba(255, 96, 118, 0.18)'],
  [1, 'rgba(255, 70, 90, 0)'],
]);

const SOFT_ORB_AMBER = makeRadialSprite(128, [
  [0, 'rgba(255, 202, 130, 0.45)'],
  [0.65, 'rgba(255, 148, 82, 0.18)'],
  [1, 'rgba(255, 120, 60, 0)'],
]);

const SOFT_ORB_CYAN = makeRadialSprite(128, [
  [0, 'rgba(128, 226, 255, 0.42)'],
  [0.65, 'rgba(72, 148, 255, 0.16)'],
  [1, 'rgba(50, 100, 220, 0)'],
]);

const HEX_WARM = makeHexSprite(128, 'rgba(255, 174, 102, 0.16)', 'rgba(255, 214, 150, 0.46)');
const HEX_COOL = makeHexSprite(128, 'rgba(104, 194, 255, 0.15)', 'rgba(148, 224, 255, 0.42)');
const HEX_ROSE = makeHexSprite(128, 'rgba(255, 112, 166, 0.14)', 'rgba(255, 162, 198, 0.36)');
const STREAK = makeStreakSprite(512, 48);
const STARBURST = makeStarburstSprite(256);

// Static starfield dots to anchor the dark atmospheric space
const stars = Array.from({ length: 75 }, (_, i) => ({
  u: ((i * 73.13) % 100) / 100,
  v: ((i * 41.77 + 13) % 100) / 100,
  r: 0.6 + (i % 3) * 0.5,
  a: 0.18 + (i % 5) * 0.11,
}));

// Ghost chain along the optical axis: t = -1 is at light source, t = 0 is viewport center,
// positive t extends to the opposite side of the lens.
const GHOSTS = [
  { t: -0.68, size: 78, sprite: HEX_COOL, alpha: 0.55 },
  { t: -0.35, size: 44, sprite: SOFT_ORB_CYAN, alpha: 0.65 },
  { t: -0.12, size: 112, sprite: HEX_WARM, alpha: 0.38 },
  { t: 0.18, size: 58, sprite: HEX_COOL, alpha: 0.6 },
  { t: 0.42, size: 138, sprite: HEX_WARM, alpha: 0.44 },
  { t: 0.66, size: 42, sprite: SOFT_ORB_AMBER, alpha: 0.78 },
  { t: 0.88, size: 196, sprite: CHROMATIC_RING, alpha: 0.82 },
  { t: 1.04, size: 96, sprite: HEX_ROSE, alpha: 0.54 },
  { t: 1.32, size: 164, sprite: HEX_COOL, alpha: 0.4 },
  { t: 1.54, size: 68, sprite: SOFT_ORB_CYAN, alpha: 0.52 },
];

function draw(nowSec) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, width, height);

  // Faint background stars
  ctx.fillStyle = '#d7e4ff';
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    ctx.globalAlpha = s.a;
    ctx.beginPath();
    ctx.arc(s.u * width, s.v * height, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  const cx = width * 0.5;
  const cy = height * 0.5;
  // Vector from light source to optical center
  const dx = cx - lightX;
  const dy = cy - lightY;
  const dist = Math.hypot(dx, dy);
  const edgeFactor = Math.min(1, dist / (Math.hypot(cx, cy) * 0.85));

  ctx.globalCompositeOperation = 'lighter';

  // Chromatic halo centered around the light source
  const haloSize = (280 + edgeFactor * 90) * GHOST_SCALE;
  ctx.globalAlpha = 0.7;
  ctx.drawImage(CHROMATIC_RING, lightX - haloSize * 0.5, lightY - haloSize * 0.5, haloSize, haloSize);

  // Horizontal cobalt anamorphic lens streak spanning through the light source
  const streakW = width * ANAMORPHIC_WIDTH;
  const streakH = 38 + edgeFactor * 16;
  ctx.globalAlpha = 0.88;
  ctx.drawImage(STREAK, lightX - streakW * 0.5, lightY - streakH * 0.5, streakW, streakH);
  // Secondary razor core streak
  ctx.globalAlpha = 0.95;
  ctx.drawImage(STREAK, lightX - streakW * 0.34, lightY - 6, streakW * 0.68, 12);

  // Diffraction starburst spikes rotating subtly with the optical angle
  const burstSize = 270 * GHOST_SCALE;
  ctx.save();
  ctx.translate(lightX, lightY);
  ctx.rotate(Math.atan2(dy, dx) * 0.25 + nowSec * 0.08);
  ctx.globalAlpha = 0.85;
  ctx.drawImage(STARBURST, -burstSize * 0.5, -burstSize * 0.5, burstSize, burstSize);
  ctx.restore();

  // Primary solar light core
  const coreSize = 310 * GHOST_SCALE;
  ctx.globalAlpha = 1;
  ctx.drawImage(SUN_CORE, lightX - coreSize * 0.5, lightY - coreSize * 0.5, coreSize, coreSize);

  // Internal aperture ghosts aligned strictly along the optical axis
  const axisAngle = Math.atan2(dy, dx);
  for (let i = 0; i < GHOSTS.length; i++) {
    const g = GHOSTS[i];
    const gx = cx + dx * g.t;
    const gy = cy + dy * g.t;
    const sz = g.size * GHOST_SCALE * (0.82 + edgeFactor * 0.34);
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(axisAngle);
    ctx.globalAlpha = g.alpha * (0.55 + edgeFactor * 0.45);
    ctx.drawImage(g.sprite, -sz * 0.5, -sz * 0.5, sz, sz);
    ctx.restore();
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  // Live optical readout
  angleOut.textContent = `${Math.round((axisAngle * 180) / Math.PI)}°`;
  coordsOut.textContent = `${Math.round((lightX / width) * 100)}, ${Math.round((lightY / height) * 100)}`;
}

function layout() {
  const prevW = width;
  const prevH = height;
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  lightX = (lightX / prevW) * width;
  lightY = (lightY / prevH) * height;
  targetX = (targetX / prevW) * width;
  targetY = (targetY / prevH) * height;
}

window.addEventListener('pointermove', (e) => {
  const rect = hero.getBoundingClientRect();
  pointerActive = true;
  pointerX = e.clientX - rect.left;
  pointerY = e.clientY - rect.top;
});

window.addEventListener('pointerleave', () => {
  pointerActive = false;
});

layout();
draw(0);

new ResizeObserver(() => {
  layout();
  draw(performance.now() / 1000);
}).observe(hero);

let lastNow = performance.now();
function frame(now) {
  const dt = Math.min(0.2, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;
  const sec = now / 1000;

  if (pointerActive) {
    // Gentle orbital motion around the hovered pointer so reflections continue evolving
    targetX = pointerX + Math.cos(sec * 1.45) * HOVER_ORBIT;
    targetY = pointerY + Math.sin(sec * 1.15) * (HOVER_ORBIT * 0.58);
  } else {
    targetX = width * 0.24 + Math.cos(sec * 0.55) * 32;
    targetY = height * 0.27 + Math.sin(sec * 0.72) * 20;
  }

  const ease = 1 - Math.exp(-TRACK_DAMPING * dt);
  lightX += (targetX - lightX) * ease;
  lightY += (targetY - lightY) * ease;

  draw(sec);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
