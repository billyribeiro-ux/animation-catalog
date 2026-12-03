/**
 * Parallax star window: a framed viewport window clips three depth layers of pre-baked nebulae
 * and glowing diffraction stars that shift smoothly at different rates as the pointer glides.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LAYER_SHIFTS = [28, 72, 146]; // max px shift for far, mid and near cosmic depth planes
const SMOOTHING = 8.5; // exponential smoothing rate tracking pointer motion
const SENSITIVITY = 1.75; // parallax gain across the interactive viewport
const REST_ANGLE = { x: 0.75, y: -0.55 }; // initial viewing offset before pointer enters
const STAR_COUNTS = [190, 74, 24]; // star counts in far, mid and near planes
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const windowEl = document.querySelector('[data-window]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d', { alpha: false });
const shiftEl = document.querySelector('[data-shift]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 760;
let height = 520;

let seed = 4219;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Pre-bake star glow sprites once so the animation loop never allocates gradients.
function makeStarSprite(core, halo, spikes, size = 64) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gctx = c.getContext('2d');
  const half = size / 2;
  const grad = gctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, core);
  grad.addColorStop(0.22, halo);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, size, size);

  if (spikes) {
    gctx.strokeStyle = core;
    gctx.globalAlpha = 0.65;
    gctx.lineWidth = 1.1;
    gctx.beginPath();
    gctx.moveTo(half - half * 0.85, half);
    gctx.lineTo(half + half * 0.85, half);
    gctx.moveTo(half, half - half * 0.85);
    gctx.lineTo(half, half + half * 0.85);
    gctx.stroke();
  }
  return c;
}

const spriteBlue = makeStarSprite('#ffffff', 'rgba(130, 198, 255, 0.55)', true, 72);
const spriteGold = makeStarSprite('#fff8e6', 'rgba(255, 188, 118, 0.58)', true, 72);
const spriteSoft = makeStarSprite('#ffffff', 'rgba(176, 164, 255, 0.45)', false, 44);

// Pre-bake two wide offscreen nebula layers with generous overdraw margin for smooth parallax.
function makeNebulaCanvas(blobs) {
  const c = document.createElement('canvas');
  c.width = 960;
  c.height = 680;
  const nctx = c.getContext('2d');
  nctx.clearRect(0, 0, c.width, c.height);
  for (const [x, y, rx, ry, inner, mid] of blobs) {
    nctx.save();
    nctx.translate(x * c.width, y * c.height);
    nctx.scale(1, ry / rx);
    const g = nctx.createRadialGradient(0, 0, 0, 0, 0, rx * c.width);
    g.addColorStop(0, inner);
    g.addColorStop(0.45, mid);
    g.addColorStop(1, 'rgba(5, 7, 18, 0)');
    nctx.fillStyle = g;
    nctx.beginPath();
    nctx.arc(0, 0, rx * c.width, 0, Math.PI * 2);
    nctx.fill();
    nctx.restore();
  }
  return c;
}

const farNebula = makeNebulaCanvas([
  [0.34, 0.42, 0.44, 0.3, 'rgba(38, 86, 196, 0.62)', 'rgba(22, 46, 128, 0.24)'],
  [0.68, 0.58, 0.42, 0.32, 'rgba(148, 44, 154, 0.55)', 'rgba(78, 24, 98, 0.2)'],
  [0.52, 0.26, 0.34, 0.24, 'rgba(32, 138, 168, 0.42)', 'rgba(14, 62, 88, 0.14)'],
]);

const midNebula = makeNebulaCanvas([
  [0.44, 0.52, 0.32, 0.2, 'rgba(235, 114, 164, 0.42)', 'rgba(116, 46, 126, 0.14)'],
  [0.64, 0.36, 0.28, 0.2, 'rgba(72, 206, 255, 0.38)', 'rgba(30, 96, 166, 0.12)'],
  [0.26, 0.66, 0.26, 0.18, 'rgba(255, 168, 92, 0.3)', 'rgba(128, 64, 34, 0.1)'],
]);

// Generate normalized star coordinates over [-0.24, 1.24] so shifting never reveals empty borders.
const layers = STAR_COUNTS.map((count, layerIdx) => {
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: -0.24 + rand() * 1.48,
      y: -0.24 + rand() * 1.48,
      size: layerIdx === 0 ? 1 + rand() * 1.6 : layerIdx === 1 ? 8 + rand() * 12 : 24 + rand() * 28,
      warm: rand() > 0.56,
      phase: rand() * Math.PI * 2,
      speed: 1.4 + rand() * 2.4,
    });
  }
  return stars;
});

// Delicate mid-layer constellation edges between nearby stars.
const midLinks = [];
const midStars = layers[1];
for (let i = 0; i < midStars.length; i++) {
  for (let j = i + 1; j < midStars.length; j++) {
    const d = Math.hypot(midStars[i].x - midStars[j].x, midStars[i].y - midStars[j].y);
    if (d < 0.125 && midLinks.length < 28) midLinks.push([midStars[i], midStars[j]]);
  }
}

const target = { x: REST_ANGLE.x, y: REST_ANGLE.y };
const current = { x: REST_ANGLE.x, y: REST_ANGLE.y };

function resize() {
  width = Math.max(1, windowEl.clientWidth);
  height = Math.max(1, windowEl.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

hero.addEventListener('pointermove', (event) => {
  const rect = hero.getBoundingClientRect();
  const nx = ((event.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2 * SENSITIVITY;
  const ny = ((event.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2 * SENSITIVITY;
  target.x = Math.max(-1, Math.min(1, nx));
  target.y = Math.max(-1, Math.min(1, ny));
});

hero.addEventListener('pointerleave', () => {
  target.x = REST_ANGLE.x;
  target.y = REST_ANGLE.y;
});

function render(nowSec, dt) {
  const alpha = 1 - Math.exp(-SMOOTHING * dt);
  current.x += (target.x - current.x) * alpha;
  current.y += (target.y - current.y) * alpha;

  ctx.fillStyle = '#050712';
  ctx.fillRect(0, 0, width, height);

  // Layer 1: Far nebula + dense pinpoint starfield.
  const sx0 = -current.x * LAYER_SHIFTS[0];
  const sy0 = -current.y * LAYER_SHIFTS[0];
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.drawImage(farNebula, sx0 - width * 0.16, sy0 - height * 0.16, width * 1.32, height * 1.32);
  ctx.restore();

  for (const s of layers[0]) {
    const px = s.x * width + sx0;
    const py = s.y * height + sy0;
    const twinkle = 0.5 + 0.5 * Math.sin(nowSec * s.speed + s.phase);
    ctx.fillStyle = s.warm
      ? `rgba(255, 232, 204, ${(0.38 + twinkle * 0.55).toFixed(3)})`
      : `rgba(196, 224, 255, ${(0.38 + twinkle * 0.55).toFixed(3)})`;
    ctx.fillRect(px, py, s.size, s.size);
  }

  // Layer 2: Mid glowing nebula veil + constellation filaments + medium glow stars.
  const sx1 = -current.x * LAYER_SHIFTS[1];
  const sy1 = -current.y * LAYER_SHIFTS[1];
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.drawImage(midNebula, sx1 - width * 0.22, sy1 - height * 0.22, width * 1.44, height * 1.44);

  ctx.strokeStyle = 'rgba(148, 198, 255, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const [a, b] of midLinks) {
    ctx.moveTo(a.x * width + sx1, a.y * height + sy1);
    ctx.lineTo(b.x * width + sx1, b.y * height + sy1);
  }
  ctx.stroke();

  for (const s of layers[1]) {
    const px = s.x * width + sx1;
    const py = s.y * height + sy1;
    const twinkle = 0.72 + 0.28 * Math.sin(nowSec * s.speed + s.phase);
    const sz = s.size * twinkle;
    ctx.drawImage(spriteSoft, px - sz / 2, py - sz / 2, sz, sz);
  }

  // Layer 3: Near foreground diffraction stars with dramatic parallax shift.
  const sx2 = -current.x * LAYER_SHIFTS[2];
  const sy2 = -current.y * LAYER_SHIFTS[2];
  for (const s of layers[2]) {
    const px = s.x * width + sx2;
    const py = s.y * height + sy2;
    const twinkle = 0.8 + 0.2 * Math.sin(nowSec * s.speed + s.phase);
    const sz = s.size * twinkle;
    ctx.drawImage(s.warm ? spriteGold : spriteBlue, px - sz / 2, py - sz / 2, sz, sz);
  }
  ctx.restore();

  const fx = `${current.x >= 0 ? '+' : ''}${current.x.toFixed(2)}`;
  const fy = `${current.y >= 0 ? '+' : ''}${current.y.toFixed(2)}`;
  shiftEl.textContent = `${fx}, ${fy}`;
}

resize();
render(performance.now() / 1000, 0.016);
new ResizeObserver(resize).observe(windowEl);

let lastNow = performance.now();
function frame(now) {
  const dt = Math.min(0.12, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;
  render(now / 1000, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
