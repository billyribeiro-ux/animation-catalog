/**
 * Green flash at sunset.
 *
 * The last seconds of a sunset over a clean sea horizon, driven by a loop clock: the sun
 * descends through a keyframed depth curve, flattens against the air, narrows to a sliver,
 * and fires a pure green flash as it slips under. Shimmer bands and a horizon rule carry the
 * water; the dusk deepens and stars come out in the afterglow.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 6.6; // seconds per cycle
const FADE_IO = 0.45; // loop-edge dip, seconds each side
const HORIZON_Y = 0.6; // horizon line, share of height
const SUN_R = 0.15; // sun radius, share of height
const SUN_X = 0.56; // sun column, share of width
const DEPTH_KEYS = [
  // [loop time, sun centre depth below the horizon, in radii]
  [0.0, -0.38],
  [0.9, 0.1],
  [2.0, 0.85],
  [2.62, 1.06],
];
const FLASH_IN = 2.3; // loop time the flash begins to rise
const FLASH_PEAK = 0.3; // seconds to full flash
const FLASH_HOLD_END = 3.25; // loop time the flash starts to decay
const FLASH_OUT = 3.95; // loop time the flash is gone
// -----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const chipEl = document.querySelector('[data-chip]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let horizonY = 1;
let back = null;
let stars = null;
let sunSprite = null;
let sunGlow = null;
let flashGlow = null;
let bands = [];
let lastChip = '';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (p) => p * p * (3 - 2 * p);

function glowSprite(size, stops) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function depthAt(t) {
  if (t <= DEPTH_KEYS[0][0]) return DEPTH_KEYS[0][1];
  for (let i = 0; i < DEPTH_KEYS.length - 1; i++) {
    const [t0, d0] = DEPTH_KEYS[i];
    const [t1, d1] = DEPTH_KEYS[i + 1];
    if (t < t1) return d0 + (d1 - d0) * smooth((t - t0) / (t1 - t0));
  }
  return DEPTH_KEYS[DEPTH_KEYS.length - 1][1];
}

function buildBack() {
  back = document.createElement('canvas');
  back.width = Math.round(W * DPR);
  back.height = Math.round(H * DPR);
  const g = back.getContext('2d');
  g.scale(DPR, DPR);
  const skyG = g.createLinearGradient(0, 0, 0, horizonY);
  skyG.addColorStop(0, '#1c2a55');
  skyG.addColorStop(0.42, '#3c4a7e');
  skyG.addColorStop(0.68, '#8a6f92');
  skyG.addColorStop(0.85, '#cf8268');
  skyG.addColorStop(1, '#f0aa6e');
  g.fillStyle = skyG;
  g.fillRect(0, 0, W, horizonY);
  const seaG = g.createLinearGradient(0, horizonY, 0, H);
  seaG.addColorStop(0, '#b57754');
  seaG.addColorStop(0.35, '#5d4f6e');
  seaG.addColorStop(1, '#1c2340');
  g.fillStyle = seaG;
  g.fillRect(0, horizonY, W, H - horizonY);
  const streak = (x, y, rx, ry, a) => {
    g.fillStyle = `rgba(255, 172, 140, ${a})`;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  };
  streak(W * 0.3, H * 0.5, W * 0.15, 4.5, 0.5);
  streak(W * 0.7, H * 0.44, W * 0.11, 3.5, 0.42);
  streak(W * 0.52, H * 0.55, W * 0.19, 3, 0.34);
}

function buildStars() {
  stars = document.createElement('canvas');
  stars.width = Math.round(W * DPR);
  stars.height = Math.round(H * DPR);
  const g = stars.getContext('2d');
  g.scale(DPR, DPR);
  let seed = 47;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 90; i++) {
    const x = rand() * W;
    const y = rand() * H * 0.45;
    if (x < W * 0.5 && y < H * 0.5) continue; // keep the copy block clear
    g.fillStyle = `rgba(220, 230, 250, ${0.25 + rand() * 0.55})`;
    g.beginPath();
    g.arc(x, y, rand() < 0.15 ? 1.4 : 0.9, 0, Math.PI * 2);
    g.fill();
  }
}

function buildBands() {
  bands = [];
  let seed = 23;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 18; i++) {
    const f = i / 17;
    bands.push({
      y: 0.06 + f * 0.86,
      w: (0.3 - 0.22 * f) * (0.7 + rand() * 0.6),
      x: (rand() - 0.5) * 0.1,
      ph: rand() * Math.PI * 2,
      sp: 1.6 + rand() * 2.2,
    });
  }
}

function buildGlows() {
  sunSprite = glowSprite(256, [
    [0, 'rgba(255, 246, 214, 1)'],
    [0.45, 'rgba(255, 205, 138, 0.95)'],
    [0.75, 'rgba(255, 158, 86, 0.75)'],
    [1, 'rgba(255, 140, 70, 0)'],
  ]);
  sunGlow = glowSprite(256, [
    [0, 'rgba(255, 190, 120, 0.75)'],
    [0.4, 'rgba(255, 160, 95, 0.32)'],
    [1, 'rgba(255, 150, 90, 0)'],
  ]);
  flashGlow = glowSprite(256, [
    [0, 'rgba(210, 255, 230, 0.9)'],
    [0.22, 'rgba(110, 255, 170, 0.85)'],
    [0.5, 'rgba(40, 225, 125, 0.4)'],
    [1, 'rgba(20, 190, 100, 0)'],
  ]);
}

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  horizonY = Math.round(H * HORIZON_Y);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildBack();
  buildStars();
  buildBands();
  buildGlows();
}
new ResizeObserver(layout).observe(hero);
layout();

function blit(img, cx, cy, w, h, alpha) {
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h);
}

function render(nowMs) {
  const t = (nowMs / 1000) % LOOP;
  const edge = Math.min(clamp01(t / FADE_IO), clamp01((LOOP - t) / FADE_IO));
  const d = depthAt(t);
  const R = SUN_R * H;
  const cap = Math.max(0, 1 - d) * R; // visible sliver height, px
  const sunVis = clamp01(cap / (R * 0.45));
  const flash =
    Math.min(
      smooth(clamp01((t - FLASH_IN) / FLASH_PEAK)),
      1 - smooth(clamp01((t - FLASH_HOLD_END) / (FLASH_OUT - FLASH_HOLD_END)))
    ) * edge;
  const sunX = W * SUN_X;

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(back, 0, 0, W, H);
  const starA = clamp01((t - 3.3) / 1.4) * 0.9 * edge;
  if (starA > 0.01) {
    ctx.globalAlpha = starA;
    ctx.drawImage(stars, 0, 0, W, H);
    ctx.globalAlpha = 1;
  }

  // Warm glow over the horizon, strongest while the sun shows.
  const after = 1 - smooth(clamp01((t - 3.2) / 2.4));
  ctx.globalCompositeOperation = 'screen';
  blit(sunGlow, sunX, horizonY - R * 0.1, R * 4.4, R * 3.4, (0.14 + 0.62 * sunVis + 0.2 * after) * (1 - 0.5 * flash) * edge);

  // The sun, clipped to the sky; the rim greens as it thins.
  if (cap > 0.5) {
    const flat = clamp01((d + 0.4) / 1.2);
    const ry = R * (0.92 - 0.24 * flat);
    const cy = horizonY + d * R;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, horizonY);
    ctx.clip();
    ctx.globalAlpha = edge;
    ctx.drawImage(sunSprite, sunX - R, cy - ry, R * 2, ry * 2);
    const gA = clamp01((R * 0.4 - cap) / (R * 0.4)) * 0.5;
    if (gA > 0.01) {
      const halfW = Math.sqrt(Math.max(1, cap * (2 * R - cap))) * 0.92;
      ctx.fillStyle = `rgba(120, 255, 175, ${gA})`;
      ctx.beginPath();
      ctx.ellipse(sunX, horizonY - cap * 0.5, halfW, Math.max(1.5, cap * 0.5), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.globalCompositeOperation = 'source-over';

  // Shimmer bands down the sun's column on the water.
  const waterGlow = (0.3 + 0.7 * Math.max(sunVis, flash)) * edge;
  for (const b of bands) {
    const y = horizonY + 12 + b.y * (H - horizonY - 30);
    const tw = 0.5 + 0.5 * Math.sin(t * b.sp + b.ph);
    const wpx = b.w * W * (0.6 + 0.55 * tw);
    const x = sunX + b.x * W - wpx / 2;
    const a = (0.14 + 0.3 * tw) * waterGlow;
    const nearGreen = flash > 0.05 && y - horizonY < H * 0.12;
    ctx.fillStyle = nearGreen ? `rgba(140, 255, 185, ${a})` : `rgba(255, 193, 128, ${a})`;
    ctx.fillRect(x, y, wpx, 2.3);
  }

  // Horizon rule, tinted green under the flash.
  ctx.fillStyle = `rgba(255, 224, 186, ${(0.35 + 0.4 * Math.max(sunVis, flash)) * edge})`;
  ctx.fillRect(0, horizonY, W, 1.6);
  if (flash > 0.02) {
    ctx.fillStyle = `rgba(150, 255, 190, ${0.8 * flash})`;
    ctx.fillRect(sunX - W * 0.16, horizonY - 0.5, W * 0.32, 2.4);
  }

  // The green flash itself.
  if (flash > 0.01) {
    ctx.globalCompositeOperation = 'screen';
    blit(flashGlow, sunX, horizonY - 6, W * 0.46, H * 0.34, flash * 0.95);
    ctx.fillStyle = `rgba(180, 255, 210, ${0.95 * flash})`;
    ctx.beginPath();
    ctx.ellipse(sunX, horizonY - 3, 12, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(130, 255, 175, ${0.5 * flash})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(sunX - W * 0.3, horizonY - 2);
    ctx.lineTo(sunX + W * 0.3, horizonY - 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(110, 255, 165, ${0.3 * flash})`;
    ctx.beginPath();
    ctx.moveTo(sunX - W * 0.18, horizonY - 10);
    ctx.lineTo(sunX + W * 0.18, horizonY - 10);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  // Dusk deepens through the afterglow, then the loop dips and restarts.
  const dusk = 0.3 * smooth(clamp01((t - 3.6) / 2.4));
  if (dusk > 0.01) {
    ctx.fillStyle = `rgba(13, 18, 40, ${dusk * edge})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (edge < 0.999) {
    ctx.fillStyle = `rgba(16, 22, 44, ${1 - edge})`;
    ctx.fillRect(0, 0, W, H);
  }

  const stageName = t < 1.55 ? 'SUN ON THE HORIZON' : t < 2.45 ? 'RIM NARROWING' : t < FLASH_OUT ? 'GREEN FLASH' : 'AFTERGLOW';
  if (stageName !== lastChip) {
    lastChip = stageName;
    chipEl.textContent = stageName;
  }
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
