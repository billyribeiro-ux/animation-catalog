/**
 * Cloud shadow drift. The photograph is cover-fitted onto a canvas, then a family of
 * lumpy cloud shadows is painted straight over it — each cloud a cluster of three
 * circular lobes softened by a small blur, drifting on its own lane while wobbling.
 * A flat ambient veil dims and releases the whole plate, and the shadows themselves
 * darken and lighten with the ambient level. Every position is a pure function of the
 * clock, so the drift warms up, loops and seeks without state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SOURCE = '/assets/abstract-05.jpg';
const CLOUD_COUNT = 6; // drifting cloud shadows
const CROSSING_SECONDS = 8; // seconds for a cloud to cross the whole frame
const SHADOW_STRENGTH = 0.4; // darkness of a cloud shadow
const SHADOW_BLUR = 4; // px of blur softening each shadow
const AMBIENT_PERIOD = 12; // seconds for one full bright/dim breathing cycle
const AMBIENT_DEPTH = 0.12; // how far the global light swings below full
const WARMTH = 0.05; // strength of the warm veil during the bright phase
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ambientChip = document.querySelector('[data-ambient]');
const ctx = canvas.getContext('2d');

let width = 1;
let height = 1;
let photoLayer = null;
let lastReadout = -1;

// Deterministic pseudo-random so the sky reads the same on every load.
let seed = 42;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const clouds = [];
for (let index = 0; index < CLOUD_COUNT; index++) {
  clouds.push({
    x0: random() * 1.3 - 0.15,
    y0: 0.08 + random() * 0.84,
    scale: 0.13 + random() * 0.13,
    alpha: 0.6 + random() * 0.35,
    wobble: 0.25 + random() * 0.2,
    phase: random() * Math.PI * 2,
    lane: random() * 0.35, // slower clouds sit higher in the frame
  });
}

function coverDraw(source, target, w, h) {
  const scale = Math.max(w / source.width, h / source.height);
  const dw = source.width * scale;
  const dh = source.height * scale;
  target.getContext('2d').drawImage(source, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = width;
  canvas.height = height;
  if (photo.image.complete && photo.image.naturalWidth) {
    photoLayer = document.createElement('canvas');
    photoLayer.width = width;
    photoLayer.height = height;
    coverDraw(photo.image, photoLayer, width, height);
  }
}

const photo = { image: new Image() };
photo.image.onload = layout;
photo.image.src = SOURCE;
layout();

function render(now) {
  const t = now / 1000;
  const ambientPhase = 0.5 + 0.5 * Math.cos((t * Math.PI * 2) / AMBIENT_PERIOD);
  const ambient = 1 - AMBIENT_DEPTH + AMBIENT_DEPTH * ambientPhase;

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  if (photoLayer) {
    ctx.drawImage(photoLayer, 0, 0);
  } else {
    ctx.fillStyle = '#141a20';
    ctx.fillRect(0, 0, width, height);
    return;
  }

  // Drifting cloud shadows: each cloud is a cluster of three lobes in one filled path,
  // softened by a small blur. Shadow opacity rides the ambient level, so sun and shade
  // breathe together.
  const shade = SHADOW_STRENGTH * (0.75 + 0.5 * ambientPhase);
  ctx.save();
  if (typeof ctx.filter === 'string') ctx.filter = `blur(${SHADOW_BLUR}px)`;
  ctx.fillStyle = 'rgb(13, 16, 26)';
  for (const cloud of clouds) {
    const travel = ((cloud.x0 + t / CROSSING_SECONDS * (1 + cloud.lane)) % 1.3 + 1.3) % 1.3 - 0.15;
    const cy = (cloud.y0 + Math.sin(t * cloud.wobble + cloud.phase) * 0.05) * height;
    const cx = travel * width;
    const r = Math.max(width, height) * cloud.scale;
    const spin = t * 0.15 + cloud.phase;
    ctx.globalAlpha = Math.min(1, shade * cloud.alpha);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.arc(cx + Math.cos(spin) * r * 0.7, cy - Math.sin(spin * 0.8) * r * 0.32, r * 0.62, 0, Math.PI * 2);
    ctx.arc(cx - Math.cos(spin * 0.7) * r * 0.6, cy + Math.sin(spin) * r * 0.3, r * 0.48, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  // Global ambient breathing: a flat veil dims the whole plate, then releases it.
  ctx.fillStyle = `rgba(8, 10, 16, ${((1 - ambient) * 0.7).toFixed(3)})`;
  ctx.fillRect(0, 0, width, height);

  // A faint warm veil rides the bright phase, like sun breaking back onto the valley.
  ctx.globalAlpha = WARMTH * ambientPhase;
  ctx.fillStyle = '#ffb27a';
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = 1;

  if (t - lastReadout > 0.15) {
    lastReadout = t;
    ambientChip.textContent = `${String(Math.round(ambient * 100)).padStart(3, '0')}%`;
  }
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', layout);
