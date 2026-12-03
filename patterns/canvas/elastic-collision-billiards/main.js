/**
 * Elastic Collision Billiards.
 * Color-coded rigid discs of varied radii collide elastically inside an architectural arena,
 * conserving linear momentum and kinetic energy while emitting crisp expanding impact rings.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DISC_COUNT = 16; // rigid billiard discs
const BASE_SPEED = 240; // initial velocity scale in px/s
const RESTITUTION = 1.0; // 1.0 = exact kinetic energy conservation
const RING_LIFE = 0.95; // seconds each impact ring expands and fades
const FIXED_DT = 1 / 120; // physics sub-step in seconds
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const energyEl = document.querySelector('[data-energy]');
const impactsEl = document.querySelector('[data-impacts]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const PALETTE = [
  { fill: '#d64527', rim: '#f8b4a4', ink: '#fffaf4' }, // vermilion
  { fill: '#2255b5', rim: '#a8c7ff', ink: '#f5f8ff' }, // cobalt
  { fill: '#1c855e', rim: '#9fe2c6', ink: '#f4fff9' }, // emerald
  { fill: '#d9961f', rim: '#ffe09e', ink: '#1d1810' }, // ochre
  { fill: '#7e3b88', rim: '#e4b7ec', ink: '#fdf6ff' }, // plum
  { fill: '#242730', rim: '#8f96a8', ink: '#f5f2eb' }, // obsidian
];

let width = 1;
let height = 1;
const arena = { x: 60, y: 120, w: 800, h: 480 };
let discs = [];
const rings = [];
let totalImpacts = 0;
let lastWall = performance.now() / 1000;

let seed = 1337;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

function initDiscs() {
  seed = 1337;
  discs = [];
  rings.length = 0;
  totalImpacts = 0;
  const cols = 4;
  const rows = 4;
  const cellW = arena.w / cols;
  const cellH = arena.h / rows;
  const scale = Math.max(0.72, Math.min(1.12, Math.min(arena.w / 1100, arena.h / 500)));

  for (let i = 0; i < DISC_COUNT; i++) {
    const r = Math.round((20 + (i % 4) * 5.5) * scale);
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = arena.x + (col + 0.5) * cellW + (rand() - 0.5) * (cellW * 0.25);
    const y = arena.y + (row + 0.5) * cellH + (rand() - 0.5) * (cellH * 0.25);
    const angle = rand() * Math.PI * 2;
    const speed = BASE_SPEED * (0.78 + rand() * 0.58) * scale;
    const swatch = PALETTE[i % PALETTE.length];
    discs.push({
      id: i + 1,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r,
      mass: r * r,
      swatch,
      flash: 0,
    });
  }

  // Warm-start physics so frame 0 has active collisions and expanding impact rings.
  for (let s = 0; s < 140; s++) stepPhysics(FIXED_DT);
}

function spawnRing(x, y, color, maxRadius, strength) {
  rings.push({
    x,
    y,
    color,
    age: 0,
    life: RING_LIFE,
    maxRadius,
    strength,
  });
  if (rings.length > 48) rings.shift();
}

function stepPhysics(dt) {
  const left = arena.x;
  const right = arena.x + arena.w;
  const top = arena.y;
  const bottom = arena.y + arena.h;

  for (let i = 0; i < discs.length; i++) {
    const d = discs[i];
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    if (d.flash > 0) d.flash = Math.max(0, d.flash - dt * 2.2);

    if (d.x - d.r < left) {
      d.x = left + d.r;
      d.vx = Math.abs(d.vx) * RESTITUTION;
      spawnRing(left, d.y, d.swatch.fill, 36, 0.55);
    } else if (d.x + d.r > right) {
      d.x = right - d.r;
      d.vx = -Math.abs(d.vx) * RESTITUTION;
      spawnRing(right, d.y, d.swatch.fill, 36, 0.55);
    }

    if (d.y - d.r < top) {
      d.y = top + d.r;
      d.vy = Math.abs(d.vy) * RESTITUTION;
      spawnRing(d.x, top, d.swatch.fill, 36, 0.55);
    } else if (d.y + d.r > bottom) {
      d.y = bottom - d.r;
      d.vy = -Math.abs(d.vy) * RESTITUTION;
      spawnRing(d.x, bottom, d.swatch.fill, 36, 0.55);
    }
  }

  // Pairwise elastic collisions with exact normal impulse transfer.
  for (let i = 0; i < discs.length; i++) {
    const a = discs[i];
    for (let j = i + 1; j < discs.length; j++) {
      const b = discs[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const minDist = a.r + b.r;
      const distSq = dx * dx + dy * dy;

      if (distSq < minDist * minDist && distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const ny = dy / dist;

        // Positional separation proportional to inverse mass.
        const overlap = minDist - dist;
        const invA = 1 / a.mass;
        const invB = 1 / b.mass;
        const invSum = invA + invB;
        a.x -= nx * overlap * (invA / invSum);
        a.y -= ny * overlap * (invA / invSum);
        b.x += nx * overlap * (invB / invSum);
        b.y += ny * overlap * (invB / invSum);

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const velAlongNormal = rvx * nx + rvy * ny;

        if (velAlongNormal < 0) {
          const impulse = (-(1 + RESTITUTION) * velAlongNormal) / invSum;
          a.vx -= impulse * invA * nx;
          a.vy -= impulse * invA * ny;
          b.vx += impulse * invB * nx;
          b.vy += impulse * invB * ny;

          a.flash = 1;
          b.flash = 1;
          totalImpacts++;

          const cx = a.x + nx * a.r;
          const cy = a.y + ny * a.r;
          const intensity = Math.min(1, Math.abs(velAlongNormal) / 360);
          spawnRing(cx, cy, a.swatch.fill, 54 + intensity * 46, 0.85 + intensity * 0.25);
          spawnRing(cx, cy, b.swatch.fill, 34 + intensity * 26, 0.65);
        }
      }
    }
  }

  for (let i = rings.length - 1; i >= 0; i--) {
    rings[i].age += dt;
    if (rings[i].age >= rings[i].life) rings.splice(i, 1);
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const marginX = Math.max(36, Math.round(width * 0.048));
  const topPad = Math.max(118, Math.round(height * 0.175));
  const bottomPad = Math.max(64, Math.round(height * 0.095));
  arena.x = marginX;
  arena.y = topPad;
  arena.w = Math.max(240, width - marginX * 2);
  arena.h = Math.max(200, height - topPad - bottomPad);
}

function render() {
  ctx.fillStyle = '#f3eee5';
  ctx.fillRect(0, 0, width, height);

  // Studio billiard arena surface with calibrated architectural grid.
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(arena.x, arena.y, arena.w, arena.h, 14);
  ctx.fillStyle = '#ebe4d6';
  ctx.fill();
  ctx.strokeStyle = 'rgba(23, 24, 28, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.clip();

  // Subtle geometric drafting grid inside the table.
  ctx.strokeStyle = 'rgba(23, 24, 28, 0.055)';
  ctx.lineWidth = 1;
  const step = 48;
  ctx.beginPath();
  for (let gx = arena.x + step; gx < arena.x + arena.w; gx += step) {
    ctx.moveTo(gx + 0.5, arena.y);
    ctx.lineTo(gx + 0.5, arena.y + arena.h);
  }
  for (let gy = arena.y + step; gy < arena.y + arena.h; gy += step) {
    ctx.moveTo(arena.x, gy + 0.5);
    ctx.lineTo(arena.x + arena.w, gy + 0.5);
  }
  ctx.stroke();

  // Center baulk crosshairs.
  const midX = arena.x + arena.w * 0.5;
  const midY = arena.y + arena.h * 0.5;
  ctx.strokeStyle = 'rgba(23, 24, 28, 0.12)';
  ctx.beginPath();
  ctx.arc(midX, midY, 56, 0, Math.PI * 2);
  ctx.moveTo(midX - 72, midY);
  ctx.lineTo(midX + 72, midY);
  ctx.moveTo(midX, midY - 72);
  ctx.lineTo(midX, midY + 72);
  ctx.stroke();

  // Draw expanding crisp impact rings.
  for (let i = 0; i < rings.length; i++) {
    const ring = rings[i];
    const p = ring.age / ring.life;
    const ease = 1 - Math.pow(1 - p, 2.4);
    const radius = 6 + ease * ring.maxRadius;
    const alpha = (1 - p) * ring.strength;

    ctx.strokeStyle = ring.color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 2.6 * (1 - p * 0.65);
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, radius, 0, Math.PI * 2);
    ctx.stroke();

    if (p < 0.35) {
      ctx.fillStyle = ring.color;
      ctx.globalAlpha = (1 - p / 0.35) * 0.5;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Draw rigid billiard discs with subtle velocity needles, soft shadow and specular highlight.
  let kinetic = 0;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < discs.length; i++) {
    const d = discs[i];
    kinetic += 0.5 * d.mass * (d.vx * d.vx + d.vy * d.vy);

    // Delicate velocity vector cue ahead of the disc.
    ctx.strokeStyle = 'rgba(23, 24, 28, 0.18)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x + d.vx * 0.11, d.y + d.vy * 0.11);
    ctx.stroke();

    // Soft studio drop shadow.
    ctx.fillStyle = 'rgba(23, 24, 28, 0.14)';
    ctx.beginPath();
    ctx.arc(d.x + 3, d.y + 5, d.r, 0, Math.PI * 2);
    ctx.fill();

    // Disc body.
    ctx.fillStyle = d.swatch.fill;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();

    // Crisp rim highlight (brightens briefly on collision).
    ctx.strokeStyle = d.flash > 0.05 ? '#ffffff' : d.swatch.rim;
    ctx.lineWidth = d.flash > 0.05 ? 2.5 : 1.3;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r - 2.2, 0, Math.PI * 2);
    ctx.stroke();

    // Specular enamel dot upper-left.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.beginPath();
    ctx.arc(d.x - d.r * 0.34, d.y - d.r * 0.34, d.r * 0.19, 0, Math.PI * 2);
    ctx.fill();

    // Clean index numeral.
    ctx.fillStyle = d.swatch.ink;
    ctx.font = `600 ${Math.round(d.r * 0.54)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillText(String(d.id).padStart(2, '0'), d.x, d.y + 0.5);
  }

  ctx.restore();

  energyEl.textContent = (kinetic / 1e7).toFixed(2);
  impactsEl.textContent = String(totalImpacts).padStart(3, '0');
}

new ResizeObserver(() => {
  layout();
  initDiscs();
  render();
}).observe(hero);

layout();
initDiscs();
render();

function frame(now) {
  const wall = now / 1000;
  const elapsed = Math.min(0.35, Math.max(0, wall - lastWall));
  lastWall = wall;
  const steps = Math.max(1, Math.min(40, Math.ceil(elapsed / FIXED_DT)));
  const subDt = elapsed / steps;
  for (let s = 0; s < steps; s++) stepPhysics(subDt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
