/**
 * Lava lamp metaball convection simulation on 2D canvas.
 *
 * Wax globules carry individual temperature states: heated at the incandescent bottom coil
 * they become buoyant and ascend, cooling near the upper cap until they sink back down.
 * A 2D scalar metaball field smoothly fuses nearby blobs inside a sculpted glass vessel.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BLOB_COUNT = 10; // rising and sinking wax blobs
const FIELD_W = 144; // horizontal resolution of the metaball scalar field
const FIELD_H = 240; // vertical resolution of the metaball scalar field
const BUOYANCY = 0.88; // thermal lift/sink acceleration strength
const HEAT_RATE = 0.65; // heating speed near the bottom bulb
const COOL_RATE = 0.48; // cooling speed near the upper cap
const DRAG = 1.15; // viscous damping in the glass fluid
const THRESHOLD = 1.38; // isosurface threshold where wax separates cleanly from liquid
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const cycleOut = document.querySelector('[data-cycle]');

const fieldCanvas = document.createElement('canvas');
fieldCanvas.width = FIELD_W;
fieldCanvas.height = FIELD_H;
const fctx = fieldCanvas.getContext('2d');
const fieldImg = fctx.createImageData(FIELD_W, FIELD_H);
const fpix = fieldImg.data;

// Normalized vessel width profile for y in [0, 1] (0 = top neck, 1 = wide lower belly).
function vesselHalfWidth(ny) {
  if (ny < 0.72) {
    const t = ny / 0.72;
    return 0.21 + 0.26 * Math.pow(t, 0.92);
  }
  const t = (ny - 0.72) / 0.28;
  return 0.47 - 0.16 * (t * t);
}

// Precompute vessel interior mask and soft wall distance.
const insideMask = new Uint8Array(FIELD_W * FIELD_H);
const rimShade = new Float32Array(FIELD_W * FIELD_H);
for (let y = 0; y < FIELD_H; y++) {
  const ny = y / (FIELD_H - 1);
  const hw = vesselHalfWidth(ny);
  for (let x = 0; x < FIELD_W; x++) {
    const nx = x / (FIELD_W - 1) - 0.5;
    const d = Math.abs(nx) / hw;
    const idx = y * FIELD_W + x;
    if (d <= 1) {
      insideMask[idx] = 1;
      rimShade[idx] = d;
    }
  }
}

// Seed distinct wax blobs across varied heights and thermal phases.
const blobs = [];
for (let i = 0; i < BLOB_COUNT; i++) {
  const frac = i / BLOB_COUNT;
  const ny = 0.14 + frac * 0.72;
  const hw = vesselHalfWidth(ny) * 0.45;
  const nx = Math.sin(i * 2.55) * hw;
  const hot = i % 2 === 0;
  blobs.push({
    x: nx,
    y: ny,
    vx: ((i % 3) - 1) * 0.05,
    vy: hot ? -0.26 : 0.22,
    r: 0.068 + (i % 4) * 0.015,
    temp: hot ? 0.85 + (i % 2) * 0.1 : 0.12 + (i % 2) * 0.08,
    phase: i * 1.29,
  });
}

// Base molten wax pool and tiny top meniscus cap for authentic pinch-off and merging.
const anchors = [
  { x: -0.11, y: 0.99, r: 0.095, temp: 1.0 },
  { x: 0.11, y: 0.99, r: 0.095, temp: 1.0 },
  { x: 0.0, y: 0.98, r: 0.105, temp: 1.0 },
  { x: 0.0, y: 0.01, r: 0.068, temp: 0.08 },
];

let simTime = 0;

function step(dt) {
  simTime += dt;
  for (let i = 0; i < blobs.length; i++) {
    const b = blobs[i];
    const bottomHeat = Math.max(0, (b.y - 0.66) / 0.34);
    const topCool = Math.max(0, (0.32 - b.y) / 0.32);
    b.temp += bottomHeat * bottomHeat * HEAT_RATE * dt;
    b.temp -= topCool * topCool * COOL_RATE * dt;
    b.temp = Math.max(0.04, Math.min(1, b.temp));

    // Strong thermal buoyancy drives clear vertical circulation.
    const lift = (0.5 - b.temp) * BUOYANCY;
    const swirl = Math.sin(simTime * 1.15 + b.phase) * 0.14;
    b.vx += swirl * dt;
    b.vy += lift * dt;

    // Soft mutual repulsion keeps blobs distinct until they pass close and fuse.
    for (let j = i + 1; j < blobs.length; j++) {
      const o = blobs[j];
      const dx = b.x - o.x;
      const dy = b.y - o.y;
      const dist = Math.hypot(dx, dy) + 0.001;
      const minD = (b.r + o.r) * 1.15;
      if (dist < minD) {
        const push = (minD - dist) * 0.62 * dt;
        const ux = dx / dist;
        const uy = dy / dist;
        b.vx += ux * push;
        b.vy += uy * push;
        o.vx -= ux * push;
        o.vy -= uy * push;
      }
    }

    const damp = Math.exp(-DRAG * dt);
    b.vx *= damp;
    b.vy *= damp;
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    if (b.y < 0.09) {
      b.y = 0.09;
      b.vy = Math.abs(b.vy) * 0.45;
    } else if (b.y > 0.92) {
      b.y = 0.92;
      b.vy = -Math.abs(b.vy) * 0.45;
    }
    const maxW = Math.max(0.05, vesselHalfWidth(b.y) - b.r * 0.95);
    if (b.x > maxW) {
      b.x = maxW;
      b.vx = -Math.abs(b.vx) * 0.55;
    } else if (b.x < -maxW) {
      b.x = -maxW;
      b.vx = Math.abs(b.vx) * 0.55;
    }
  }
}

const ASPECT_Y = FIELD_H / FIELD_W;

function renderField() {
  const allCount = blobs.length + anchors.length;
  for (let y = 0; y < FIELD_H; y++) {
    const ny = y / (FIELD_H - 1);
    const row = y * FIELD_W;
    // Deep violet-burgundy fluid bath glowing softly warmer near the bottom heating coil.
    const baseGlow = Math.pow(ny, 2.2);
    const liqR = 38 + baseGlow * 96;
    const liqG = 10 + baseGlow * 28;
    const liqB = 54 + (1 - ny) * 28 - baseGlow * 20;

    for (let x = 0; x < FIELD_W; x++) {
      const idx = row + x;
      const p = idx * 4;
      if (!insideMask[idx]) {
        fpix[p + 3] = 0;
        continue;
      }
      const nx = x / (FIELD_W - 1) - 0.5;
      let field = 0;
      let tempSum = 0;

      for (let i = 0; i < allCount; i++) {
        const b = i < blobs.length ? blobs[i] : anchors[i - blobs.length];
        const dx = nx - b.x;
        const dy = (ny - b.y) * ASPECT_Y * 0.62;
        const d2 = dx * dx + dy * dy + 0.0003;
        const r2 = b.r * b.r;
        // Sharper falloff (r^4 / d^4) gives crisp, distinct globules with glossy necks on merge.
        const c = (r2 * r2) / (d2 * d2);
        field += c;
        tempSum += c * b.temp;
      }

      const edge = rimShade[idx];
      let r = liqR;
      let g = liqG;
      let bCol = liqB;

      // Subtle warm scattering glow immediately around wax edges.
      if (field > THRESHOLD * 0.35) {
        const halo = Math.min(1, (field - THRESHOLD * 0.35) / (THRESHOLD * 0.65));
        r += halo * 64;
        g += halo * 18;
        bCol += halo * 14;
      }

      if (field >= THRESHOLD) {
        const heat = Math.max(0, Math.min(1, tempSum / field));
        const depth = Math.min(1, Math.log(1 + (field - THRESHOLD) * 0.65) * 0.62);
        const aa = Math.min(1, (field - THRESHOLD) / 0.18);
        // Sculpted translucent wax: rich ruby-vermilion rim fading into luminous molten amber-gold core.
        const waxR = 236 + depth * 19;
        const waxG = 48 + heat * 96 + depth * 108;
        const waxB = 72 - heat * 36 + depth * 56;
        r = r * (1 - aa) + waxR * aa;
        g = g * (1 - aa) + waxG * aa;
        bCol = bCol * (1 - aa) + waxB * aa;
      }

      // Glass edge vignette and curved studio specular highlight.
      const vignette = 1 - edge * edge * 0.42;
      const spec = Math.exp(-(((nx + vesselHalfWidth(ny) * 0.64) / 0.045) ** 2)) * 0.42;
      const specR = Math.exp(-(((nx - vesselHalfWidth(ny) * 0.78) / 0.03) ** 2)) * 0.18;
      r = r * vignette + (spec + specR) * 255;
      g = g * vignette + (spec + specR) * 232;
      bCol = bCol * vignette + (spec + specR) * 224;

      fpix[p] = Math.max(0, Math.min(255, r));
      fpix[p + 1] = Math.max(0, Math.min(255, g));
      fpix[p + 2] = Math.max(0, Math.min(255, bCol));
      fpix[p + 3] = 255;
    }
  }
  fctx.putImageData(fieldImg, 0, 0);
}

let width = 1;
let height = 1;
let roomGlow = null;

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const cx = width * 0.68;
  const cy = height * 0.56;
  roomGlow = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(width, height) * 0.52);
  roomGlow.addColorStop(0, 'rgba(255, 98, 56, 0.24)');
  roomGlow.addColorStop(0.45, 'rgba(156, 32, 92, 0.14)');
  roomGlow.addColorStop(1, 'rgba(18, 8, 16, 0)');
}

function drawLamp() {
  ctx.fillStyle = '#120810';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = roomGlow;
  ctx.fillRect(0, 0, width, height);

  const lampH = Math.min(height * 0.84, 620);
  const lampW = lampH * 0.44;
  const cx = width * 0.68;
  const topY = (height - lampH) * 0.5;

  // Floor glow beneath pedestal.
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = '#ff6536';
  ctx.beginPath();
  ctx.ellipse(cx, topY + lampH * 0.985, lampW * 0.56, lampH * 0.03, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const glassTop = topY + lampH * 0.13;
  const glassH = lampH * 0.64;
  const glassW = lampW * 0.96;

  ctx.drawImage(fieldCanvas, cx - glassW * 0.5, glassTop, glassW, glassH);

  // Glass outline highlight.
  ctx.beginPath();
  for (let i = 0; i <= 32; i++) {
    const ny = i / 32;
    const x = cx + vesselHalfWidth(ny) * glassW;
    const y = glassTop + ny * glassH;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = 32; i >= 0; i--) {
    const ny = i / 32;
    const x = cx - vesselHalfWidth(ny) * glassW;
    const y = glassTop + ny * glassH;
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255, 224, 200, 0.24)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Brushed brass cap and pedestal.
  const brass = ctx.createLinearGradient(cx - lampW * 0.45, 0, cx + lampW * 0.45, 0);
  brass.addColorStop(0, '#36231a');
  brass.addColorStop(0.28, '#b88652');
  brass.addColorStop(0.5, '#f0cc96');
  brass.addColorStop(0.76, '#875b36');
  brass.addColorStop(1, '#2a1a13');

  const capTopW = lampW * 0.16;
  const capBotW = lampW * 0.21;
  ctx.fillStyle = brass;
  ctx.beginPath();
  ctx.moveTo(cx - capTopW, topY + lampH * 0.01);
  ctx.lineTo(cx + capTopW, topY + lampH * 0.01);
  ctx.lineTo(cx + capBotW, glassTop + 2);
  ctx.lineTo(cx - capBotW, glassTop + 2);
  ctx.closePath();
  ctx.fill();

  const waistY = glassTop + glassH - 2;
  const collarW = lampW * 0.31;
  const neckW = lampW * 0.23;
  const footW = lampW * 0.42;
  const baseMidY = topY + lampH * 0.855;
  const footY = topY + lampH * 0.985;

  ctx.fillStyle = brass;
  ctx.beginPath();
  ctx.moveTo(cx - collarW, waistY);
  ctx.lineTo(cx + collarW, waistY);
  ctx.lineTo(cx + neckW, baseMidY);
  ctx.lineTo(cx + footW, footY);
  ctx.lineTo(cx - footW, footY);
  ctx.lineTo(cx - neckW, baseMidY);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 232, 198, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - neckW, baseMidY);
  ctx.lineTo(cx + neckW, baseMidY);
  ctx.stroke();

  cycleOut.textContent = `${simTime.toFixed(1)}s`;
}

for (let i = 0; i < 80; i++) step(0.05);
renderField();

new ResizeObserver(resize).observe(hero);
resize();
drawLamp();

let lastMs = performance.now();

function frame(nowMs) {
  const wallDt = Math.min(0.45, Math.max(0.001, (nowMs - lastMs) / 1000));
  lastMs = nowMs;

  const subSteps = Math.max(1, Math.min(8, Math.ceil(wallDt / 0.04)));
  const subDt = wallDt / subSteps;
  for (let s = 0; s < subSteps; s++) step(subDt);

  renderField();
  drawLamp();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
