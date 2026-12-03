/**
 * Bubble repulsion foam.
 *
 * Pre-baked translucent soap-foam sprites pack across the stage via spring-home forces and
 * soft pairwise collisions. Moving the pointer carves an open buoyant cavity whose rim
 * compresses and rebounds elastically.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BUBBLE_COUNT = 195; // packed translucent spheres across the stage
const MIN_RADIUS = 20; // smallest bubble radius in CSS px
const MAX_RADIUS = 56; // largest bubble radius in CSS px
const REPEL_RADIUS = 265; // pointer clearing radius in CSS px
const REPEL_FORCE = 7200; // outward repulsion acceleration near the pointer
const SPRING_K = 19; // elastic spring stiffness pulling each bubble back home
const DAMPING = 4.4; // velocity damping (lower values bounce more)
const PACK_STIFFNESS = 40; // pairwise foam collision repulsion
const PALETTE = [
  ['rgba(245, 168, 146, 0.52)', 'rgba(220, 108, 78, 0.36)', 'rgba(255, 250, 246, 0.85)'],
  ['rgba(146, 206, 198, 0.52)', 'rgba(72, 148, 138, 0.36)', 'rgba(248, 255, 254, 0.85)'],
  ['rgba(246, 209, 136, 0.52)', 'rgba(206, 152, 62, 0.34)', 'rgba(255, 252, 244, 0.85)'],
  ['rgba(176, 194, 232, 0.50)', 'rgba(98, 124, 184, 0.34)', 'rgba(248, 250, 255, 0.85)'],
  ['rgba(232, 182, 204, 0.48)', 'rgba(178, 104, 138, 0.34)', 'rgba(255, 248, 252, 0.85)'],
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const displacedEl = document.querySelector('[data-displaced]');
const totalEl = document.querySelector('[data-total]');
const stateEl = document.querySelector('[data-state]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Pre-bake translucent bubble sprites once so the frame loop only calls drawImage.
const SPRITE_SIZE = 160;
const sprites = PALETTE.map(([fill, rim, sheen]) => {
  const off = document.createElement('canvas');
  off.width = SPRITE_SIZE;
  off.height = SPRITE_SIZE;
  const g = off.getContext('2d');
  const half = SPRITE_SIZE / 2;
  const r = half - 4;

  const body = g.createRadialGradient(half - r * 0.28, half - r * 0.28, r * 0.08, half, half, r);
  body.addColorStop(0, sheen);
  body.addColorStop(0.35, fill);
  body.addColorStop(0.86, fill);
  body.addColorStop(1, rim);

  g.beginPath();
  g.arc(half, half, r, 0, Math.PI * 2);
  g.fillStyle = body;
  g.fill();

  g.lineWidth = 2.4;
  g.strokeStyle = rim;
  g.stroke();

  // Soft specular crescent on upper-left rim
  g.beginPath();
  g.ellipse(half - r * 0.34, half - r * 0.34, r * 0.24, r * 0.13, -Math.PI / 4, 0, Math.PI * 2);
  g.fillStyle = 'rgba(255, 255, 255, 0.72)';
  g.fill();

  return off;
});

let width = 1280;
let height = 720;
const bubbles = [];
const pointer = { x: -9999, y: -9999, active: false, smoothX: -9999, smoothY: -9999 };

let seed = 4219;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

function buildFoam() {
  seed = 4219;
  bubbles.length = 0;
  const cols = Math.round(Math.sqrt(BUBBLE_COUNT * (width / height)));
  const rows = Math.ceil(BUBBLE_COUNT / cols);
  const cellW = width / cols;
  const cellH = height / rows;

  for (let i = 0; i < BUBBLE_COUNT; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const jitterX = (rand() - 0.5) * cellW * 0.75;
    const jitterY = (rand() - 0.5) * cellH * 0.75;
    const hx = (col + 0.5) * cellW + jitterX;
    const hy = (row + 0.5) * cellH + jitterY;
    const r = MIN_RADIUS + rand() * (MAX_RADIUS - MIN_RADIUS);
    bubbles.push({
      x: hx,
      y: hy,
      hx,
      hy,
      vx: 0,
      vy: 0,
      r,
      sprite: sprites[i % sprites.length],
      phase: rand() * Math.PI * 2,
    });
  }

  // Relax initial overlaps so bubbles nestle cleanly like tightly packed foam.
  for (let pass = 0; pass < 14; pass++) {
    for (let i = 0; i < bubbles.length; i++) {
      const a = bubbles[i];
      for (let j = i + 1; j < bubbles.length; j++) {
        const b = bubbles[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minD = (a.r + b.r) * 0.92;
        const d2 = dx * dx + dy * dy;
        if (d2 < minD * minD && d2 > 0.001) {
          const d = Math.sqrt(d2);
          const push = (minD - d) * 0.42;
          const nx = dx / d;
          const ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
      a.x = Math.max(a.r * 0.3, Math.min(width - a.r * 0.3, a.x));
      a.y = Math.max(a.r * 0.3, Math.min(height - a.r * 0.3, a.y));
    }
  }
  for (const b of bubbles) {
    b.hx = b.x;
    b.hy = b.y;
  }
  totalEl.textContent = String(bubbles.length);
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildFoam();
}

function stepPhysics(dt, time) {
  const n = bubbles.length;
  if (pointer.active) {
    const k = 1 - Math.exp(-16 * dt);
    pointer.smoothX += (pointer.x - pointer.smoothX) * k;
    pointer.smoothY += (pointer.y - pointer.smoothY) * k;
  }

  let displaced = 0;
  for (let i = 0; i < n; i++) {
    const b = bubbles[i];
    const breatheX = Math.cos(time * 0.9 + b.phase) * 2.5;
    const breatheY = Math.sin(time * 0.8 + b.phase * 1.3) * 2.5;

    let ax = (b.hx + breatheX - b.x) * SPRING_K;
    let ay = (b.hy + breatheY - b.y) * SPRING_K;

    if (pointer.active) {
      const dx = b.x - pointer.smoothX;
      const dy = b.y - pointer.smoothY;
      const d = Math.hypot(dx, dy);
      const reach = REPEL_RADIUS + b.r * 0.6;
      if (d < reach) {
        const ratio = 1 - d / reach;
        const mag = ratio * ratio * REPEL_FORCE;
        const inv = d > 0.5 ? 1 / d : 1;
        const nx = d > 0.5 ? dx * inv : Math.cos(b.phase);
        const ny = d > 0.5 ? dy * inv : Math.sin(b.phase);
        ax += nx * mag;
        ay += ny * mag;
      }
    }

    b.vx = (b.vx + ax * dt) * Math.exp(-DAMPING * dt);
    b.vy = (b.vy + ay * dt) * Math.exp(-DAMPING * dt);
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    if (Math.hypot(b.x - b.hx, b.y - b.hy) > 14) displaced++;
  }

  // Pairwise foam packing so parted bubbles crowd smoothly into a compressed rim.
  for (let i = 0; i < n; i++) {
    const a = bubbles[i];
    for (let j = i + 1; j < n; j++) {
      const b = bubbles[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const minD = (a.r + b.r) * 0.9;
      const d2 = dx * dx + dy * dy;
      if (d2 < minD * minD && d2 > 0.001) {
        const d = Math.sqrt(d2);
        const overlap = (minD - d) * PACK_STIFFNESS * dt;
        const nx = dx / d;
        const ny = dy / d;
        a.vx -= nx * overlap;
        a.vy -= ny * overlap;
        b.vx += nx * overlap;
        b.vy += ny * overlap;
      }
    }
  }

  displacedEl.textContent = String(displaced).padStart(3, '0');
  stateEl.textContent = pointer.active ? 'Parted' : 'Equilibrium';
}

function draw() {
  ctx.clearRect(0, 0, width, height);

  if (pointer.active) {
    ctx.beginPath();
    ctx.arc(pointer.smoothX, pointer.smoothY, REPEL_RADIUS * 0.68, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(194, 81, 52, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 7]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  for (let i = 0; i < bubbles.length; i++) {
    const b = bubbles[i];
    const speed = Math.hypot(b.vx, b.vy);
    const stretch = Math.min(0.14, speed * 0.00022);
    const rx = b.r * (1 + stretch);
    const ry = b.r * (1 - stretch * 0.65);

    if (stretch > 0.015) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(Math.atan2(b.vy, b.vx));
      ctx.drawImage(b.sprite, -rx, -ry, rx * 2, ry * 2);
      ctx.restore();
    } else {
      ctx.drawImage(b.sprite, b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
    }
  }

  if (pointer.active) {
    ctx.beginPath();
    ctx.arc(pointer.smoothX, pointer.smoothY, 7, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(194, 81, 52, 0.85)';
    ctx.fill();
  }
}

stage.addEventListener('pointermove', (e) => {
  const rect = stage.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;
  if (!pointer.active) {
    pointer.smoothX = px;
    pointer.smoothY = py;
  }
  pointer.x = px;
  pointer.y = py;
  pointer.active = true;
});

stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});

new ResizeObserver(resize).observe(stage);
resize();
draw();

let last = performance.now();
function frame(now) {
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  // Sub-step wall-clock time so slow software rendering preserves snappy elastic settling.
  const steps = Math.max(1, Math.ceil(elapsed / (1 / 60)));
  const subDt = elapsed / steps;
  for (let s = 0; s < steps; s++) {
    stepPhysics(subDt, now / 1000);
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
