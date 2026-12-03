/**
 * Orbiting Binary Stars.
 * Two luminous stars of unequal mass orbit their shared barycenter while trailing spiraling
 * tidal dust streams and a shimmering gravitational bridge. Glow sprites are pre-baked once
 * to offscreen canvases and composited additively for smooth software rendering.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ORBIT_SPEED = 1.45; // orbital angular velocity in rad/s
const MASS_RATIO = 1.42; // primary-to-secondary mass ratio (sets relative orbital radii)
const SEPARATION_RATIO = 0.25; // star-to-star separation relative to min viewport dimension
const DUST_PER_ARM = 340; // tidal dust particles trailing each star
const ARM_SPAN = 4.6; // radians of spiral trail history behind each star
const BG_STARS = 130; // static distant background stars
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const angleEl = document.querySelector('[data-angle]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let rng = 8423;
const rand = () => {
  rng = (rng * 16807) % 2147483647;
  return (rng - 1) / 2147483646;
};

function makeGlow(size, stops) {
  const s = document.createElement('canvas');
  s.width = size;
  s.height = size;
  const g = s.getContext('2d');
  const h = size / 2;
  const grad = g.createRadialGradient(h, h, 0, h, h, h);
  for (let i = 0; i < stops.length; i++) grad.addColorStop(stops[i][0], stops[i][1]);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return s;
}

const blueStarSprite = makeGlow(128, [
  [0, 'rgba(255, 255, 255, 1)'],
  [0.16, 'rgba(180, 236, 255, 0.95)'],
  [0.4, 'rgba(72, 184, 255, 0.42)'],
  [1, 'rgba(40, 120, 255, 0)'],
]);
const amberStarSprite = makeGlow(128, [
  [0, 'rgba(255, 252, 240, 1)'],
  [0.18, 'rgba(255, 206, 120, 0.95)'],
  [0.42, 'rgba(255, 128, 46, 0.42)'],
  [1, 'rgba(220, 72, 20, 0)'],
]);
const blueDustSprite = makeGlow(28, [
  [0, 'rgba(220, 248, 255, 0.95)'],
  [0.35, 'rgba(84, 206, 255, 0.55)'],
  [1, 'rgba(60, 150, 255, 0)'],
]);
const amberDustSprite = makeGlow(28, [
  [0, 'rgba(255, 242, 210, 0.95)'],
  [0.35, 'rgba(255, 162, 72, 0.55)'],
  [1, 'rgba(240, 100, 30, 0)'],
]);

// Pre-seeded deterministic dust particles along both spiral tidal streams
const bgStars = Array.from({ length: BG_STARS }, () => ({
  u: rand(),
  v: rand(),
  r: 0.6 + rand() * 1.3,
  a: 0.2 + rand() * 0.6,
}));

const dust = [];
for (let arm = 0; arm < 2; arm++) {
  for (let i = 0; i < DUST_PER_ARM; i++) {
    dust.push({
      arm,
      phase: rand(),
      radialSpread: (rand() - 0.5) * 2,
      angSpread: (rand() - 0.5) * 0.48,
      speed: 0.72 + rand() * 0.55,
      size: 4.5 + rand() * 11,
      drift: 0.75 + rand() * 0.65,
    });
  }
}

let width = 1280;
let height = 720;
const startTime = performance.now();

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(nowMs) {
  const t = (nowMs - startTime) / 1000 + 0.4;
  const cx = width * 0.65;
  const cy = height * 0.5;
  const sep = Math.min(width, height) * SEPARATION_RATIO;
  const r1 = sep * (1 / (1 + MASS_RATIO)); // heavier blue primary, tighter orbit
  const r2 = sep - r1; // lighter amber companion, wider orbit
  const theta = t * ORBIT_SPEED;

  const s1x = cx + Math.cos(theta) * r1;
  const s1y = cy + Math.sin(theta) * r1;
  const s2x = cx + Math.cos(theta + Math.PI) * r2;
  const s2y = cy + Math.sin(theta + Math.PI) * r2;

  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#05060c';
  ctx.fillRect(0, 0, width, height);

  // Distant background stars
  ctx.fillStyle = '#d9e4ff';
  for (let i = 0; i < BG_STARS; i++) {
    const st = bgStars[i];
    ctx.globalAlpha = st.a * (0.75 + 0.25 * Math.sin(t * 1.8 + i));
    ctx.fillRect(st.u * width, st.v * height, st.r, st.r);
  }
  ctx.globalAlpha = 1;

  // Faint Keplerian orbital tracks & shared barycenter crosshair
  ctx.strokeStyle = 'rgba(130, 170, 220, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r1, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 180, 90, 0.13)';
  ctx.beginPath();
  ctx.arc(cx, cy, r2, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.beginPath();
  ctx.moveTo(cx - 7, cy);
  ctx.lineTo(cx + 7, cy);
  ctx.moveTo(cx, cy - 7);
  ctx.lineTo(cx, cy + 7);
  ctx.stroke();

  // Spiraling tidal dust streams and luminous stars in additive light
  ctx.globalCompositeOperation = 'lighter';

  // Subtle plasma bridge along the line connecting both stars
  for (let b = 1; b < 28; b++) {
    const u = b / 28;
    const bend = Math.sin(u * Math.PI) * 14 * Math.sin(u * Math.PI * 2 - t * 3.5);
    const nx = -(s2y - s1y) / Math.max(1, sep);
    const ny = (s2x - s1x) / Math.max(1, sep);
    const bx = s1x + (s2x - s1x) * u + nx * bend;
    const by = s1y + (s2y - s1y) * u + ny * bend;
    const sp = u < 0.5 ? blueDustSprite : amberDustSprite;
    const sz = 10 + Math.sin(u * Math.PI) * 10;
    ctx.globalAlpha = 0.22 + 0.22 * Math.sin(u * Math.PI);
    ctx.drawImage(sp, bx - sz * 0.5, by - sz * 0.5, sz, sz);
  }

  // Twin trailing tidal spiral arms
  const maxArmReach = Math.min(width, height) * 0.36;
  for (let i = 0; i < dust.length; i++) {
    const p = dust[i];
    const age = (p.phase + t * 0.22 * p.speed) % 1; // 0 = freshly shed at star, 1 = outer spiral tip
    const baseR = p.arm === 0 ? r1 : r2;
    const baseTheta = p.arm === 0 ? theta : theta + Math.PI;
    const spiralAngle = baseTheta - age * ARM_SPAN + p.angSpread * age;
    const radial = baseR + Math.pow(age, 1.15) * maxArmReach * p.drift + p.radialSpread * (8 + age * 46);
    const dx = cx + Math.cos(spiralAngle) * radial;
    const dy = cy + Math.sin(spiralAngle) * radial;
    const fade = Math.sin(age * Math.PI) * (1 - age * 0.45);
    const sz = p.size * (0.65 + age * 0.9);
    ctx.globalAlpha = Math.max(0, fade * 0.85);
    const sp = p.arm === 0 ? blueDustSprite : amberDustSprite;
    ctx.drawImage(sp, dx - sz * 0.5, dy - sz * 0.5, sz, sz);
  }

  // Primary blue-white giant star
  ctx.globalAlpha = 1;
  const blueSize = 112 + Math.sin(t * 4.5) * 6;
  ctx.drawImage(blueStarSprite, s1x - blueSize * 0.5, s1y - blueSize * 0.5, blueSize, blueSize);

  // Secondary warm amber star
  const amberSize = 94 + Math.cos(t * 5.2) * 5;
  ctx.drawImage(amberStarSprite, s2x - amberSize * 0.5, s2y - amberSize * 0.5, amberSize, amberSize);

  ctx.globalCompositeOperation = 'source-over';
  const deg = Math.round(((theta * 180) / Math.PI) % 360);
  angleEl.textContent = `${String(deg).padStart(3, '0')}°`;
}

new ResizeObserver(layout).observe(hero);
layout();
render(performance.now());

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
