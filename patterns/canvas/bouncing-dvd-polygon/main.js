/**
 * Bouncing DVD polygon. A glowing multi-vertex geometric prism glides and rotates cleanly
 * inside an architectural frame, resolving exact vertex wall impacts that trigger edge
 * flashes, spark bursts, and immediate palette shifts with color-retaining motion trails.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SIDES = 7; // number of polygon vertices
const RADIUS = 112; // outer circumradius in pixels
const SPEED_X = 300; // initial horizontal velocity (px/s)
const SPEED_Y = 235; // initial vertical velocity (px/s)
const SPIN = 1.25; // polygon angular velocity (rad/s)
const FRAME_PAD = 30; // inset frame margin in pixels
const TRAIL_COUNT = 26; // trailing ghost outlines retained behind the polygon
const FIXED_DT = 1 / 120; // substep size for crisp wall collision timing
const PALETTES = [
  { name: 'Cyan Volt', stroke: '#3cf0ff', glow: 'rgba(60, 240, 255, 0.26)', core: '#dffcff', fill: 'rgba(60, 240, 255, 0.12)' },
  { name: 'Hot Magenta', stroke: '#ff3da8', glow: 'rgba(255, 61, 168, 0.28)', core: '#ffe0f2', fill: 'rgba(255, 61, 168, 0.13)' },
  { name: 'Solar Gold', stroke: '#ffc938', glow: 'rgba(255, 201, 56, 0.26)', core: '#fff5d6', fill: 'rgba(255, 201, 56, 0.12)' },
  { name: 'Acid Mint', stroke: '#46ff9c', glow: 'rgba(70, 255, 156, 0.26)', core: '#e0ffef', fill: 'rgba(70, 255, 156, 0.12)' },
  { name: 'Ultraviolet', stroke: '#ad6bff', glow: 'rgba(173, 107, 255, 0.28)', core: '#efe3ff', fill: 'rgba(173, 107, 255, 0.14)' },
  { name: 'Coral Flare', stroke: '#ff6342', glow: 'rgba(255, 99, 66, 0.28)', core: '#ffe4dc', fill: 'rgba(255, 99, 66, 0.13)' },
];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const swatchEl = document.querySelector('[data-swatch]');
const paletteEl = document.querySelector('[data-palette]');
const hitsEl = document.querySelector('[data-hits]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TWO_PI = Math.PI * 2;

let width = 1280;
let height = 720;

// Polygon kinematic state.
let px = 710;
let py = 416;
let vx = SPEED_X;
let vy = SPEED_Y;
let angle = 0.2;
let spin = SPIN;
let paletteIdx = 0;
let impacts = 0;

// Fixed trail ring buffer (no frame allocations).
const trailX = new Float32Array(TRAIL_COUNT);
const trailY = new Float32Array(TRAIL_COUNT);
const trailA = new Float32Array(TRAIL_COUNT);
const trailP = new Uint8Array(TRAIL_COUNT);
let trailHead = 0;
let trailTimer = 0;

// Edge flash intensity & contact coordinate: 0=left, 1=right, 2=top, 3=bottom.
const wallFlash = new Float32Array(4);
const wallHitPos = new Float32Array(4);
const wallColor = [0, 0, 0, 0];

// Fixed spark particle pool.
const MAX_SPARKS = 48;
const spX = new Float32Array(MAX_SPARKS);
const spY = new Float32Array(MAX_SPARKS);
const spVX = new Float32Array(MAX_SPARKS);
const spVY = new Float32Array(MAX_SPARKS);
const spLife = new Float32Array(MAX_SPARKS);
const spPal = new Uint8Array(MAX_SPARKS);
let sparkCursor = 0;

// Reusable vertex buffers.
const vertX = new Float32Array(SIDES);
const vertY = new Float32Array(SIDES);

function syncReadout() {
  const pal = PALETTES[paletteIdx];
  swatchEl.style.background = pal.stroke;
  paletteEl.textContent = pal.name;
  hitsEl.textContent = String(impacts).padStart(2, '0');
}

function layout() {
  const prevW = width;
  const prevH = height;
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  if (prevW > 1 && prevH > 1) {
    px = Math.max(FRAME_PAD + RADIUS, Math.min(width - FRAME_PAD - RADIUS, (px / prevW) * width));
    py = Math.max(FRAME_PAD + RADIUS, Math.min(height - FRAME_PAD - RADIUS, (py / prevH) * height));
  }
}

function seedTrail() {
  // Centered launch so the polygon drifts through open space before the first wall kiss (~1.3s in).
  px = width * 0.5;
  py = height * 0.45;
  angle = 0.25;
  for (let i = 0; i < TRAIL_COUNT; i++) {
    const back = (TRAIL_COUNT - 1 - i) * 0.03;
    trailX[i] = px - vx * back;
    trailY[i] = py - vy * back;
    trailA[i] = angle - spin * back;
    trailP[i] = paletteIdx;
  }
  trailHead = TRAIL_COUNT - 1;
}

function emitSparks(x, y, nx, ny, palIdx) {
  for (let i = 0; i < 14; i++) {
    const idx = sparkCursor;
    sparkCursor = (sparkCursor + 1) % MAX_SPARKS;
    const spread = (Math.random() - 0.5) * 1.9;
    const baseAng = Math.atan2(ny, nx) + spread;
    const spd = 120 + Math.random() * 240;
    spX[idx] = x;
    spY[idx] = y;
    spVX[idx] = Math.cos(baseAng) * spd;
    spVY[idx] = Math.sin(baseAng) * spd;
    spLife[idx] = 0.55 + Math.random() * 0.35;
    spPal[idx] = palIdx;
  }
}

function onImpact(edge, hitCoord, cx, cy, nx, ny) {
  paletteIdx = (paletteIdx + 1) % PALETTES.length;
  impacts++;
  spin = -spin * (0.94 + ((impacts % 3) * 0.06));
  wallFlash[edge] = 1;
  wallHitPos[edge] = hitCoord;
  wallColor[edge] = paletteIdx;
  emitSparks(cx, cy, nx, ny, paletteIdx);
  syncReadout();
}

function stepPhysics(dt) {
  px += vx * dt;
  py += vy * dt;
  angle += spin * dt;

  // Compute exact world-space bounding extrema of all polygon vertices.
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minXY = py;
  let maxXY = py;
  let minYX = px;
  let maxYX = px;

  for (let i = 0; i < SIDES; i++) {
    const a = angle + (i * TWO_PI) / SIDES;
    const x = px + Math.cos(a) * RADIUS;
    const y = py + Math.sin(a) * RADIUS;
    if (x < minX) { minX = x; minXY = y; }
    if (x > maxX) { maxX = x; maxXY = y; }
    if (y < minY) { minY = y; minYX = x; }
    if (y > maxY) { maxY = y; maxYX = x; }
  }

  const left = FRAME_PAD;
  const right = width - FRAME_PAD;
  const top = FRAME_PAD;
  const bottom = height - FRAME_PAD;

  if (minX <= left && vx < 0) {
    px += left - minX;
    vx = -vx;
    onImpact(0, minXY, left, minXY, 1, 0);
  } else if (maxX >= right && vx > 0) {
    px -= maxX - right;
    vx = -vx;
    onImpact(1, maxXY, right, maxXY, -1, 0);
  }

  if (minY <= top && vy < 0) {
    py += top - minY;
    vy = -vy;
    onImpact(2, minYX, minYX, top, 0, 1);
  } else if (maxY >= bottom && vy > 0) {
    py -= maxY - bottom;
    vy = -vy;
    onImpact(3, maxYX, maxYX, bottom, 0, -1);
  }

  // Record smooth motion trail snapshot.
  trailTimer += dt;
  if (trailTimer >= 0.03) {
    trailTimer -= 0.03;
    trailHead = (trailHead + 1) % TRAIL_COUNT;
    trailX[trailHead] = px;
    trailY[trailHead] = py;
    trailA[trailHead] = angle;
    trailP[trailHead] = paletteIdx;
  }

  // Decay wall glows and integrate sparks.
  for (let e = 0; e < 4; e++) {
    if (wallFlash[e] > 0) wallFlash[e] = Math.max(0, wallFlash[e] - dt * 1.15);
  }
  for (let i = 0; i < MAX_SPARKS; i++) {
    if (spLife[i] <= 0) continue;
    spLife[i] -= dt;
    spX[i] += spVX[i] * dt;
    spY[i] += spVY[i] * dt;
    spVX[i] *= 0.985;
    spVY[i] *= 0.985;
  }
}

function tracePoly(cx, cy, rot, rad) {
  ctx.beginPath();
  for (let i = 0; i < SIDES; i++) {
    const a = rot + (i * TWO_PI) / SIDES;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function draw() {
  ctx.fillStyle = '#0a0a12';
  ctx.fillRect(0, 0, width, height);

  // Subtle geometric dot-grid inside the bounding frame.
  const left = FRAME_PAD;
  const right = width - FRAME_PAD;
  const top = FRAME_PAD;
  const bottom = height - FRAME_PAD;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  for (let y = top + 40; y < bottom - 20; y += 56) {
    for (let x = left + 40; x < right - 20; x += 56) {
      ctx.fillRect(x, y, 2, 2);
    }
  }

  // Architectural bounding frame border.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.13)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(left + 0.5, top + 0.5, right - left - 1, bottom - top - 1);

  // Luminous impact edge flashes on recently struck walls.
  for (let e = 0; e < 4; e++) {
    const f = wallFlash[e];
    if (f <= 0) continue;
    const pal = PALETTES[wallColor[e]];
    const span = 180 + (1 - f) * 260;
    ctx.save();
    ctx.globalAlpha = f;
    ctx.strokeStyle = pal.stroke;
    ctx.lineWidth = 4;
    ctx.beginPath();
    if (e === 0 || e === 1) {
      const x = e === 0 ? left : right;
      ctx.moveTo(x, Math.max(top, wallHitPos[e] - span));
      ctx.lineTo(x, Math.min(bottom, wallHitPos[e] + span));
    } else {
      const y = e === 2 ? top : bottom;
      ctx.moveTo(Math.max(left, wallHitPos[e] - span), y);
      ctx.lineTo(Math.min(right, wallHitPos[e] + span), y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Color-retaining polygon ghost trails (shows palette shift right at the bounce point).
  for (let i = 0; i < TRAIL_COUNT; i++) {
    const idx = (trailHead + 1 + i) % TRAIL_COUNT;
    const t = (i + 1) / TRAIL_COUNT;
    const pal = PALETTES[trailP[idx]];
    ctx.save();
    ctx.globalAlpha = t * t * 0.42;
    tracePoly(trailX[idx], trailY[idx], trailA[idx], RADIUS * (0.88 + 0.12 * t));
    ctx.strokeStyle = pal.stroke;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  // Impact sparks.
  for (let i = 0; i < MAX_SPARKS; i++) {
    if (spLife[i] <= 0) continue;
    const pal = PALETTES[spPal[i]];
    ctx.globalAlpha = Math.min(1, spLife[i] * 1.4);
    ctx.fillStyle = pal.core;
    ctx.fillRect(spX[i] - 2, spY[i] - 2, 4, 4);
  }
  ctx.globalAlpha = 1;

  // Main glowing multi-vertex polygon.
  const pal = PALETTES[paletteIdx];
  for (let i = 0; i < SIDES; i++) {
    const a = angle + (i * TWO_PI) / SIDES;
    vertX[i] = px + Math.cos(a) * RADIUS;
    vertY[i] = py + Math.sin(a) * RADIUS;
  }

  // Layered glow + translucent prism fill.
  tracePoly(px, py, angle, RADIUS);
  ctx.fillStyle = pal.fill;
  ctx.fill();
  ctx.strokeStyle = pal.glow;
  ctx.lineWidth = 14;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = pal.stroke;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // Inner counter-phased star chord & radial spokes.
  ctx.beginPath();
  for (let i = 0; i < SIDES; i++) {
    const next = (i + 2) % SIDES;
    ctx.moveTo(vertX[i], vertY[i]);
    ctx.lineTo(vertX[next], vertY[next]);
  }
  ctx.strokeStyle = pal.glow;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  tracePoly(px, py, angle + Math.PI / SIDES, RADIUS * 0.46);
  ctx.strokeStyle = pal.core;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Crisp luminous vertex nodes.
  for (let i = 0; i < SIDES; i++) {
    ctx.beginPath();
    ctx.arc(vertX[i], vertY[i], 7, 0, TWO_PI);
    ctx.fillStyle = pal.glow;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(vertX[i], vertY[i], 3.2, 0, TWO_PI);
    ctx.fillStyle = pal.core;
    ctx.fill();
  }
}

new ResizeObserver(layout).observe(hero);
layout();
seedTrail();
syncReadout();
draw();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.25, Math.max(0, (now - last) / 1000));
  last = now;
  let rem = dt;
  let steps = 0;
  while (rem > 0.0001 && steps < 28) {
    const h = Math.min(FIXED_DT, rem);
    stepPhysics(h);
    rem -= h;
    steps++;
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
