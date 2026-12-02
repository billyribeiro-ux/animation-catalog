/**
 * Paint Splatter Trail.
 *
 * Moving the pointer deposits soft, velocity-sized luminous ink droplets with satellite
 * spray beads that bloom gently and dissolve slowly into the dark canvas. Offscreen radial
 * sprites keep compositing smooth even under software rendering.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DROPLET_LIFE = 5.4; // seconds before a droplet fades completely
const MIN_RADIUS = 10; // minimum primary droplet radius at slow movement
const MAX_RADIUS = 52; // maximum primary droplet radius during fast sweeps
const SPLATTER_COUNT = 5; // satellite droplets sprayed per movement step
const SPREAD_FACTOR = 1.45; // lateral scatter multiplier scaled by speed
const VELOCITY_SCALE = 0.042; // maps pointer speed (px/s) into droplet radius
const MAX_DROPLETS = 420; // cap on concurrent active droplets
const PALETTE = [
  [255, 77, 121],
  [255, 156, 71],
  [59, 228, 255],
  [168, 107, 255],
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const dropsEl = document.querySelector('[data-drops]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;
let colorPhase = 0;
let seed = 19;

function rand() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

// Pre-render soft luminous droplet sprites once so the render loop creates zero gradients.
const SPRITE_SIZE = 96;
const sprites = PALETTE.map(([r, g, b]) => {
  const off = document.createElement('canvas');
  off.width = SPRITE_SIZE;
  off.height = SPRITE_SIZE;
  const octx = off.getContext('2d');
  const half = SPRITE_SIZE / 2;
  const grad = octx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, `rgba(255, 255, 255, 0.92)`);
  grad.addColorStop(0.24, `rgba(${r}, ${g}, ${b}, 0.88)`);
  grad.addColorStop(0.62, `rgba(${r}, ${g}, ${b}, 0.34)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  octx.fillStyle = grad;
  octx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
  return off;
});

const droplets = [];
let lastPointer = null;

function spawnBurst(x, y, vx, vy, speed) {
  const radius = Math.min(MAX_RADIUS, MIN_RADIUS + speed * VELOCITY_SCALE);
  const spriteIndex = Math.floor(colorPhase) % sprites.length;
  colorPhase += 0.18;

  // Primary luminous droplet
  droplets.push({
    x,
    y,
    vx: vx * 0.03,
    vy: vy * 0.03,
    targetRadius: radius,
    age: 0,
    life: DROPLET_LIFE * (0.85 + rand() * 0.3),
    sprite: sprites[spriteIndex],
    alpha: 0.85,
  });

  // Satellite splatter beads
  const count = Math.max(2, Math.min(SPLATTER_COUNT + 3, Math.round(SPLATTER_COUNT * (0.6 + radius / MAX_RADIUS))));
  const heading = Math.atan2(vy, vx);
  for (let i = 0; i < count; i++) {
    const angle = heading + (rand() - 0.5) * Math.PI * 1.65;
    const dist = (0.45 + rand() * 1.4) * radius * SPREAD_FACTOR;
    const satRadius = Math.max(4, radius * (0.14 + rand() * 0.34));
    const satSprite = sprites[(spriteIndex + (rand() > 0.65 ? 1 : 0)) % sprites.length];
    droplets.push({
      x: x + Math.cos(angle) * dist,
      y: y + Math.sin(angle) * dist,
      vx: Math.cos(angle) * (12 + rand() * 26),
      vy: Math.sin(angle) * (12 + rand() * 26),
      targetRadius: satRadius,
      age: 0,
      life: DROPLET_LIFE * (0.65 + rand() * 0.45),
      sprite: satSprite,
      alpha: 0.68 + rand() * 0.25,
    });
  }

  if (droplets.length > MAX_DROPLETS) {
    droplets.splice(0, droplets.length - MAX_DROPLETS);
  }
}

function handleMove(clientX, clientY) {
  const rect = stage.getBoundingClientRect();
  const x = clientX - rect.left;
  const y = clientY - rect.top;
  const now = performance.now() / 1000;

  if (!lastPointer) {
    lastPointer = { x, y, t: now };
    spawnBurst(x, y, 160, 80, 420);
    return;
  }

  const dx = x - lastPointer.x;
  const dy = y - lastPointer.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return;

  const dt = Math.max(0.014, now - lastPointer.t);
  const speed = Math.min(2600, dist / dt);
  const steps = Math.min(5, Math.max(1, Math.floor(dist / 28)));
  for (let s = 1; s <= steps; s++) {
    const t = s / steps;
    spawnBurst(lastPointer.x + dx * t, lastPointer.y + dy * t, dx / dt, dy / dt, speed);
  }
  lastPointer = { x, y, t: now };
}

stage.addEventListener('pointermove', (e) => handleMove(e.clientX, e.clientY));
stage.addEventListener('pointerenter', (e) => {
  lastPointer = null;
  handleMove(e.clientX, e.clientY);
});

function layout() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(dt) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, width, height);

  // Subtle ambient reference ring before paint arrives
  ctx.save();
  ctx.strokeStyle = 'rgba(244, 239, 230, 0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(width * 0.5, height * 0.5, Math.min(width, height) * 0.34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.globalCompositeOperation = 'lighter';
  const drag = Math.pow(0.18, dt);

  for (let i = droplets.length - 1; i >= 0; i--) {
    const d = droplets[i];
    d.age += dt;
    if (d.age >= d.life) {
      droplets.splice(i, 1);
      continue;
    }

    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vx *= drag;
    d.vy *= drag;

    const progress = d.age / d.life;
    const bloom = Math.min(1, d.age / 0.16);
    const easedBloom = 1 - Math.pow(1 - bloom, 3);
    const fade = Math.pow(1 - progress, 1.35);
    const radius = d.targetRadius * (0.32 + 0.68 * easedBloom) * (1 + progress * 0.16);

    ctx.globalAlpha = d.alpha * fade;
    ctx.drawImage(d.sprite, d.x - radius, d.y - radius, radius * 2, radius * 2);
  }

  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  dropsEl.textContent = `${String(droplets.length).padStart(3, '0')} droplets`;
}

new ResizeObserver(() => {
  layout();
  render(0.016);
}).observe(stage);

layout();
render(0.016);

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  render(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
