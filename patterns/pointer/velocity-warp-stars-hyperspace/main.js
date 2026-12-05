/**
 * Velocity warp starfield.
 *
 * A pseudo-3D field of stars drifts calmly toward the camera. The pointer's instantaneous
 * speed feeds a smoothed warp value; warp adds radial speed so each star smears into a
 * streak along its line of travel from the vanishing point at screen centre. When the hand
 * rests, warp decays exponentially and the field settles back to quiet drifting dots.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STAR_COUNT = 620; // stars in the field
const WARP_GAIN = 900; // pointer speed (px/s) that reads as a full attack
const WARP_MAX = 4.2; // ceiling of the warp value
const ATTACK = 9; // how fast warp chases the pointer speed (1/s)
const DECAY_TAU = 2.0; // seconds for warp to relax back to the calm drift
const DRIFT = 0.05; // calm drift speed, z units per second
const STREAK = 1.3; // extra z speed per unit of warp
const NEAR = 0.14; // stars respawn beyond this plane
const FAR = 5.4; // stars are born near this plane
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');
const warpEl = document.querySelector('[data-warp]');
const fillEl = document.querySelector('[data-fill]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let w = 1;
let h = 1;
let focal = 300;
let cx = 0;
let cy = 0;
let nebA = null;
let nebB = null;
let core = null;

function resize() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  focal = h * 0.62;
  cx = w / 2;
  cy = h / 2;
  nebA = ctx.createRadialGradient(w * 0.74, h * 0.28, 0, w * 0.74, h * 0.28, Math.max(w, h) * 0.55);
  nebA.addColorStop(0, 'rgba(74, 66, 122, 0.2)');
  nebA.addColorStop(1, 'rgba(74, 66, 122, 0)');
  nebB = ctx.createRadialGradient(w * 0.16, h * 0.82, 0, w * 0.16, h * 0.82, Math.max(w, h) * 0.45);
  nebB.addColorStop(0, 'rgba(38, 92, 110, 0.14)');
  nebB.addColorStop(1, 'rgba(38, 92, 110, 0)');
  core = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(cx, cy));
  core.addColorStop(0, 'rgba(150, 208, 255, 0.3)');
  core.addColorStop(0.4, 'rgba(110, 160, 255, 0.08)');
  core.addColorStop(1, 'rgba(110, 160, 255, 0)');
}
new ResizeObserver(resize).observe(hero);
resize();

let seed = 42;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const stars = [];
for (let i = 0; i < STAR_COUNT; i++) {
  stars.push({
    x: rnd() * 2.6 - 1.3,
    y: rnd() * 2.6 - 1.3,
    z: NEAR + rnd() * (FAR - NEAR),
    tw: rnd() * Math.PI * 2,
    tint: i % 9 === 0 ? '#8fd8ff' : i % 17 === 0 ? '#ffd9a8' : '#e6eeff',
  });
}

let px = null;
let py = null;
let pt = 0;
let speed = 0;
window.addEventListener('pointermove', (event) => {
  const t = performance.now();
  if (px !== null) {
    const dt = Math.max(4, t - pt) / 1000;
    speed += (Math.hypot(event.clientX - px, event.clientY - py) / dt - speed) * 0.4;
  }
  px = event.clientX;
  py = event.clientY;
  pt = t;
});

let warp = 0;
let shownWarp = -1;
let last = performance.now();

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;

  speed *= Math.exp(-dt * 2.6);
  const target = Math.min(WARP_MAX, speed / WARP_GAIN);
  if (target > warp) warp += (target - warp) * Math.min(1, dt * ATTACK);
  else warp *= Math.exp(-dt / DECAY_TAU);

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = nebA;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = nebB;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 0.18 + 0.62 * (warp / WARP_MAX);
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 1;

  const dz = (DRIFT + warp * STREAK) * dt;
  ctx.lineCap = 'round';
  for (const s of stars) {
    const prevZ = s.z;
    s.z -= dz;
    if (s.z <= NEAR) {
      s.z = FAR * (0.8 + rnd() * 0.35);
      s.x = rnd() * 2.6 - 1.3;
      s.y = rnd() * 2.6 - 1.3;
      continue;
    }
    const k1 = focal / prevZ;
    const k2 = focal / s.z;
    const x1 = cx + s.x * k1;
    const y1 = cy + s.y * k1;
    if (x1 < -60 || x1 > w + 60 || y1 < -60 || y1 > h + 60) continue;
    const x2 = cx + s.x * k2;
    const y2 = cy + s.y * k2;
    const depth = 1 - s.z / FAR;
    const twinkle = 0.72 + 0.28 * Math.sin(now * 0.004 + s.tw);
    if (Math.hypot(x2 - x1, y2 - y1) > 2.5) {
      ctx.globalAlpha = Math.min(1, (0.16 + depth * 0.84) * twinkle + warp * 0.04);
      ctx.strokeStyle = s.tint;
      ctx.lineWidth = Math.max(0.7, depth * 2.4);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    } else {
      ctx.globalAlpha = Math.min(1, (0.28 + depth * 0.6) * twinkle);
      ctx.fillStyle = s.tint;
      ctx.beginPath();
      ctx.arc(x2, y2, 0.5 + depth * 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  const shown = 1 + warp;
  if (Math.abs(shown - shownWarp) > 0.04) {
    shownWarp = shown;
    warpEl.textContent = shown.toFixed(1);
  }
  fillEl.style.transform = `scaleX(${(warp / WARP_MAX).toFixed(3)})`;

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
