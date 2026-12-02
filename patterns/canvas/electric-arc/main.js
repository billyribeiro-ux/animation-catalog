/**
 * Electric Arc.
 *
 * Recursive midpoint-displacement plasma filaments bridge two glowing tungsten electrodes.
 * Primary bolts, forked branches and terminal sparks are evaluated from a seeded clock so
 * the discharge crackles cleanly at any frame rate, while pointer movement pulls the live
 * cathode across the bay.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAIN_ARCS = 3; // simultaneous primary plasma filaments between electrodes
const SUBDIVISIONS = 6; // midpoint recursion depth (2^6 = 64 segments per arc)
const JAGGEDNESS = 0.24; // lateral displacement relative to arc length
const BRANCH_CHANCE = 0.26; // probability of a forked filament spawning at mid-level vertices
const FLICKER_HZ = 14; // plasma channel re-strike rate per second
const SPARK_COUNT = 26; // drifting ionized sparks emitted around both terminals
const CORE_COLOR = '#f4fdff';
const INNER_COLOR = '#7ee8ff';
const OUTER_COLOR = '#247cff';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const kvReadout = document.querySelector('[data-kv]');
const ampReadout = document.querySelector('[data-amp]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
const pointer = { active: false, x: 0.78, y: 0.48, tx: 0.78, ty: 0.48 };

// Pre-render soft radial glow sprite once so the frame loop never allocates gradients.
function makeGlowSprite(size, inner, mid, outer) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const gctx = off.getContext('2d');
  const half = size / 2;
  const grad = gctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.28, mid);
  grad.addColorStop(1, outer);
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, size, size);
  return off;
}

const coronaSprite = makeGlowSprite(256, 'rgba(215, 250, 255, 0.92)', 'rgba(56, 175, 255, 0.34)', 'rgba(18, 60, 140, 0)');
const sparkSprite = makeGlowSprite(64, 'rgba(255, 248, 224, 0.95)', 'rgba(116, 226, 255, 0.45)', 'rgba(36, 124, 255, 0)');

// Pre-allocated point arrays for recursive midpoint displacement (no per-frame GC).
const SEGMENTS = 1 << SUBDIVISIONS;
const arcX = new Float32Array(SEGMENTS + 1);
const arcY = new Float32Array(SEGMENTS + 1);
const branchX = new Float32Array(17);
const branchY = new Float32Array(17);

function mulberry32(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildArc(x0, y0, x1, y1, rand, spread, bow) {
  arcX[0] = x0;
  arcY[0] = y0;
  arcX[SEGMENTS] = x1;
  arcY[SEGMENTS] = y1;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  // Bow the initial midpoint slightly for realistic thermal buoyancy rise.
  let step = SEGMENTS;
  let amp = len * spread;
  while (step > 1) {
    const half = step >> 1;
    for (let i = 0; i < SEGMENTS; i += step) {
      const mx = (arcX[i] + arcX[i + step]) * 0.5;
      const my = (arcY[i] + arcY[i + step]) * 0.5;
      const lift = step === SEGMENTS ? bow * len : 0;
      const offset = (rand() - 0.5) * 2 * amp + lift;
      arcX[i + half] = mx + nx * offset;
      arcY[i + half] = my + ny * offset;
    }
    step = half;
    amp *= 0.52;
  }
}

function strokePolyline(xs, ys, count, widthPx, color, alpha) {
  ctx.beginPath();
  ctx.moveTo(xs[0], ys[0]);
  for (let i = 1; i <= count; i++) ctx.lineTo(xs[i], ys[i]);
  ctx.strokeStyle = color;
  ctx.lineWidth = widthPx;
  ctx.globalAlpha = alpha;
  ctx.stroke();
}

function drawBranch(sx, sy, angle, length, rand, surge) {
  const count = 16;
  branchX[0] = sx;
  branchY[0] = sy;
  branchX[count] = sx + Math.cos(angle) * length;
  branchY[count] = sy + Math.sin(angle) * length;
  const nx = -Math.sin(angle);
  const ny = Math.cos(angle);
  let step = count;
  let amp = length * 0.24;
  while (step > 1) {
    const half = step >> 1;
    for (let i = 0; i < count; i += step) {
      const offset = (rand() - 0.5) * 2 * amp;
      branchX[i + half] = (branchX[i] + branchX[i + step]) * 0.5 + nx * offset;
      branchY[i + half] = (branchY[i] + branchY[i + step]) * 0.5 + ny * offset;
    }
    step = half;
    amp *= 0.54;
  }
  strokePolyline(branchX, branchY, count, 6, OUTER_COLOR, 0.22 * surge);
  strokePolyline(branchX, branchY, count, 2.2, INNER_COLOR, 0.55 * surge);
  strokePolyline(branchX, branchY, count, 0.9, CORE_COLOR, 0.85 * surge);
}

function drawElectrode(x, y, dir, radius, surge) {
  // Insulator ceramic rings and metallic stem pointing into the bay.
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  const stemLen = radius * 3.4;
  const sx = x + dir * stemLen;
  ctx.strokeStyle = '#182233';
  ctx.lineWidth = radius * 1.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + dir * radius * 0.5, y);
  ctx.lineTo(sx, y);
  ctx.stroke();

  // Ceramic ribs
  for (let i = 1; i <= 4; i++) {
    const rx = x + dir * (radius * 1.1 + i * radius * 0.52);
    ctx.strokeStyle = i % 2 === 0 ? '#2b3a52' : '#1f2c40';
    ctx.lineWidth = radius * 0.34;
    ctx.beginPath();
    ctx.moveTo(rx, y - radius * 0.85);
    ctx.lineTo(rx, y + radius * 0.85);
    ctx.stroke();
  }

  // Tungsten tip sphere
  ctx.fillStyle = '#33445e';
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(155, 238, 255, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Corona halo from pre-rendered sprite
  ctx.globalCompositeOperation = 'lighter';
  const halo = radius * (10 + surge * 5.5);
  ctx.globalAlpha = 0.55 + surge * 0.35;
  ctx.drawImage(coronaSprite, x - halo * 0.5, y - halo * 0.5, halo, halo);

  // Hot white discharge point
  ctx.fillStyle = CORE_COLOR;
  ctx.globalAlpha = 0.95;
  ctx.beginPath();
  ctx.arc(x - dir * radius * 0.35, y, radius * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function render(now) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#06090f';
  ctx.fillRect(0, 0, width, height);

  // Subtle laboratory engineering grid
  const grid = Math.max(44, Math.round(Math.min(width, height) / 14));
  ctx.strokeStyle = 'rgba(116, 178, 255, 0.055)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = grid * 0.5; x < width; x += grid) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = grid * 0.5; y < height; y += grid) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  // Electrode coordinates: right-weighted composition with lively rhythmic orbital motion.
  const driftX = Math.sin(now * 1.15) * 0.025;
  const driftY = Math.cos(now * 1.45) * 0.085;
  const ax = width * (0.44 + driftX * 0.6);
  const ay = height * (0.56 - driftY * 0.75);

  const bxTarget = pointer.active ? pointer.tx : 0.87 + Math.cos(now * 0.9) * 0.022;
  const byTarget = pointer.active ? pointer.ty : 0.42 + driftY;
  pointer.x += (bxTarget - pointer.x) * 0.14;
  pointer.y += (byTarget - pointer.y) * 0.14;
  const bx = width * pointer.x;
  const by = height * pointer.y;

  const surge = 0.72 + 0.28 * Math.sin(now * 7.4) * Math.cos(now * 3.1);
  const tick = Math.floor(now * FLICKER_HZ);
  const rand = mulberry32(tick * 9973 + 17);

  // Ambient plasma illumination behind the channel
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const midX = (ax + bx) * 0.5;
  const midY = (ay + by) * 0.5;
  const span = Math.hypot(bx - ax, by - ay);
  const ambientSize = span * 1.15;
  ctx.globalAlpha = 0.22 + surge * 0.14;
  ctx.drawImage(coronaSprite, midX - ambientSize * 0.5, midY - ambientSize * 0.5, ambientSize, ambientSize);

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Primary electric arcs and secondary forks
  for (let a = 0; a < MAIN_ARCS; a++) {
    const primary = a === 0;
    const spread = JAGGEDNESS * (primary ? 1.0 : 1.38);
    const bow = (a - 1) * 0.11 + Math.sin(now * 3.2 + a * 2.1) * 0.09;
    buildArc(ax, ay, bx, by, rand, spread, bow);

    const strength = primary ? surge : surge * 0.68;
    strokePolyline(arcX, arcY, SEGMENTS, primary ? 16 : 9, OUTER_COLOR, 0.22 * strength);
    strokePolyline(arcX, arcY, SEGMENTS, primary ? 6.5 : 3.5, INNER_COLOR, 0.58 * strength);
    strokePolyline(arcX, arcY, SEGMENTS, primary ? 2.2 : 1.1, CORE_COLOR, 0.96 * strength);

    // Spawn forked branches along the channel
    const baseAngle = Math.atan2(by - ay, bx - ax);
    for (let i = 8; i < SEGMENTS - 8; i += 8) {
      if (rand() < BRANCH_CHANCE) {
        const side = rand() < 0.5 ? -1 : 1;
        const forkAngle = baseAngle + side * (0.42 + rand() * 0.65);
        const forkLen = span * (0.14 + rand() * 0.22);
        drawBranch(arcX[i], arcY[i], forkAngle, forkLen, rand, strength);
      }
    }
  }

  // Drifting ionized sparks ejected from the terminals and arc midpoint
  for (let s = 0; s < SPARK_COUNT; s++) {
    const seed = s * 13.37;
    const life = (now * (0.75 + (s % 5) * 0.14) + seed) % 1;
    const origin = s % 3;
    const ox = origin === 0 ? ax : origin === 1 ? bx : midX;
    const oy = origin === 0 ? ay : origin === 1 ? by : midY;
    const angle = (seed * 5.1) % (Math.PI * 2);
    const dist = (20 + (s % 7) * 18) * life;
    const px = ox + Math.cos(angle) * dist;
    const py = oy + Math.sin(angle) * dist + life * life * 36;
    const size = (1 - life) * 18;
    ctx.globalAlpha = (1 - life) * 0.85;
    ctx.drawImage(sparkSprite, px - size * 0.5, py - size * 0.5, size, size);
  }
  ctx.restore();

  const elecR = Math.max(10, Math.min(width, height) * 0.018);
  drawElectrode(ax, ay, -1, elecR, surge);
  drawElectrode(bx, by, 1, elecR, surge);

  // Live telemetry readout
  const kv = 46.5 + surge * 5.8 + Math.sin(now * 19) * 0.4;
  const amp = 12.1 + surge * 4.4;
  kvReadout.textContent = `${kv.toFixed(1)} kV`;
  ampReadout.textContent = `${amp.toFixed(1)} A`;
}

hero.addEventListener('pointermove', (event) => {
  const rect = hero.getBoundingClientRect();
  pointer.active = true;
  pointer.tx = Math.max(0.55, Math.min(0.92, (event.clientX - rect.left) / rect.width));
  pointer.ty = Math.max(0.18, Math.min(0.82, (event.clientY - rect.top) / rect.height));
});
hero.addEventListener('pointerleave', () => {
  pointer.active = false;
});

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
