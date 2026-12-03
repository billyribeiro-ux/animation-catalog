/**
 * Frost fern window ice crystallization.
 *
 * Pre-computes a lean, high-contrast network (~2,200 segments) of curved hexagonal dendritic
 * frost ferns nucleating from all four window corners and frame edges. Every crystalline branch
 * carries a growth window along a pure wall-clock cycle, rendering in milliseconds while crisp
 * snow-white feathered ice plumes creep dramatically inward across cold winter glass.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE_SECONDS = 8.4; // full freeze, hold and thaw loop duration
const WARMUP_SECONDS = 0.8; // frost already grown on screen when the page opens
const GROW_PORTION = 0.8; // share of the cycle spent actively crystallizing inward
const BRANCH_ANGLE = 0.86; // radians (~49 deg) for feathery hexagonal ice-crystal pinnae
const CORNER_PLUMES = 5; // primary curved fern stems launching from each corner zone
const MAX_DEPTH = 2; // dendritic branching levels (main rib -> side pinna -> crystalline barb)
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let scale = 1;
let glassCanvas = null;

// Flat typed arrays for ultra-fast batched rendering (~2,200 segments).
let segCount = 0;
let sx0, sy0, sx1, sy1, sStart, sEnd, sDepth;

// Pre-bake soft frosted corner ice haze sprite once.
function makeFrostHaze(size) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const g = off.getContext('2d');
  const h = size / 2;
  const grad = g.createRadialGradient(h, h, size * 0.04, h, h, h);
  grad.addColorStop(0, 'rgba(235, 247, 255, 0.68)');
  grad.addColorStop(0.45, 'rgba(182, 218, 244, 0.3)');
  grad.addColorStop(1, 'rgba(140, 188, 224, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return off;
}
const frostHaze = makeFrostHaze(160);

let seed = 5507;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

function buildGlassBackdrop() {
  glassCanvas = document.createElement('canvas');
  glassCanvas.width = Math.round(width * DPR);
  glassCanvas.height = Math.round(height * DPR);
  const g = glassCanvas.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Rich crisp winter-twilight window pane so pure white dendritic ferns pop unmistakably.
  const sky = g.createLinearGradient(0, 0, width, height);
  sky.addColorStop(0.0, '#2e5170');
  sky.addColorStop(0.48, '#5a83a8');
  sky.addColorStop(1.0, '#375c7d');
  g.fillStyle = sky;
  g.fillRect(0, 0, width, height);

  // Soft diagonal sunlit winter glare across the middle glass.
  g.fillStyle = 'rgba(220, 240, 255, 0.14)';
  g.beginPath();
  g.moveTo(width * 0.16, 0);
  g.lineTo(width * 0.42, 0);
  g.lineTo(width * 0.18, height);
  g.lineTo(-width * 0.08, height);
  g.closePath();
  g.fill();

  // Subtle architectural window mullion shadow frame around the pane perimeter.
  g.strokeStyle = 'rgba(15, 34, 52, 0.42)';
  g.lineWidth = 16 * scale;
  g.strokeRect(0, 0, width, height);
}

function buildFrostGraph() {
  seed = 5507;
  const list = [];

  function growFrond(x, y, angle, length, curve, tStart, tDuration, depth) {
    const steps = depth === 0 ? 10 : depth === 1 ? 5 : 2;
    const stepLen = length / steps;
    let cx = x;
    let cy = y;
    let ang = angle;

    for (let k = 0; k < steps; k++) {
      const u0 = k / steps;
      const u1 = (k + 1) / steps;
      const nx = cx + Math.cos(ang) * stepLen;
      const ny = cy + Math.sin(ang) * stepLen;
      const segT0 = tStart + u0 * tDuration;
      const segT1 = tStart + u1 * tDuration;

      list.push(cx, cy, nx, ny, segT0, segT1, depth);

      if (depth < MAX_DEPTH && k >= 1 && k < steps) {
        const taper = 1 - u0 * 0.56;
        const childLen = length * (depth === 0 ? 0.38 : 0.44) * taper * (0.85 + rand() * 0.28);
        const childDur = tDuration * 0.44 * taper;
        const jitter = (rand() - 0.5) * 0.12;
        if (childLen > 7 * scale) {
          growFrond(
            nx,
            ny,
            ang + BRANCH_ANGLE + jitter,
            childLen,
            curve * 0.55 + 0.06,
            segT1,
            childDur,
            depth + 1
          );
          growFrond(
            nx,
            ny,
            ang - BRANCH_ANGLE + jitter,
            childLen,
            curve * 0.55 - 0.06,
            segT1,
            childDur,
            depth + 1
          );
        }
      }

      cx = nx;
      cy = ny;
      ang += curve + (rand() - 0.5) * 0.04;
    }
  }

  const diag = Math.hypot(width, height);
  const corners = [
    { x: 0, y: 0, baseAng: Math.atan2(height, width), ex: 1, ey: 1 },
    { x: width, y: 0, baseAng: Math.atan2(height, -width), ex: -1, ey: 1 },
    { x: 0, y: height, baseAng: Math.atan2(-height, width), ex: 1, ey: -1 },
    { x: width, y: height, baseAng: Math.atan2(-height, -width), ex: -1, ey: -1 },
  ];

  corners.forEach((c, cIdx) => {
    for (let p = 0; p < CORNER_PLUMES; p++) {
      const spread = (p / (CORNER_PLUMES - 1) - 0.5) * 1.18;
      const edgeShift = p % 2 === 1 ? 0.07 + rand() * 0.14 : 0;
      const ox = p === 1 ? c.x + c.ex * width * edgeShift : c.x;
      const oy = p === 3 ? c.y + c.ey * height * edgeShift : c.y;
      const ang = c.baseAng + spread + (rand() - 0.5) * 0.06;
      const len = diag * (0.28 + (1 - Math.abs(spread)) * 0.16 + rand() * 0.05);
      // Sweeping natural fern curl away from diagonal center so ferns frame the card gracefully.
      const curve = (spread >= 0 ? 1 : -1) * (0.045 + rand() * 0.035);
      const startDelay = 0.02 * (cIdx % 2) + rand() * 0.12;
      growFrond(ox, oy, ang, len, curve, startDelay, 0.72 + rand() * 0.12, 0);
    }
  });

  segCount = list.length / 7;
  sx0 = new Float32Array(segCount);
  sy0 = new Float32Array(segCount);
  sx1 = new Float32Array(segCount);
  sy1 = new Float32Array(segCount);
  sStart = new Float32Array(segCount);
  sEnd = new Float32Array(segCount);
  sDepth = new Uint8Array(segCount);

  for (let i = 0; i < segCount; i++) {
    const o = i * 7;
    sx0[i] = list[o];
    sy0[i] = list[o + 1];
    sx1[i] = list[o + 2];
    sy1[i] = list[o + 3];
    sStart[i] = list[o + 4];
    sEnd[i] = list[o + 5];
    sDepth[i] = list[o + 6];
  }
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.min(width / 1280, height / 720);

  buildGlassBackdrop();
  buildFrostGraph();
}

function render(now) {
  const loopT = ((now + WARMUP_SECONDS) % CYCLE_SECONDS) / CYCLE_SECONDS;

  let progress = 1;
  let fade = 1;
  if (loopT < GROW_PORTION) {
    progress = loopT / GROW_PORTION;
  } else if (loopT > 0.9) {
    fade = Math.max(0, (1 - loopT) / 0.1);
  }

  ctx.globalAlpha = 1;
  ctx.drawImage(glassCanvas, 0, 0, width, height);

  // Frosted white-blue ice haze spreading steadily inward from each corner.
  const hazeRadius = (130 + progress * 380) * scale;
  ctx.globalAlpha = fade * (0.4 + progress * 0.5);
  ctx.drawImage(frostHaze, -hazeRadius * 0.45, -hazeRadius * 0.45, hazeRadius * 1.9, hazeRadius * 1.9);
  ctx.drawImage(frostHaze, width - hazeRadius * 1.45, -hazeRadius * 0.45, hazeRadius * 1.9, hazeRadius * 1.9);
  ctx.drawImage(frostHaze, -hazeRadius * 0.45, height - hazeRadius * 1.45, hazeRadius * 1.9, hazeRadius * 1.9);
  ctx.drawImage(frostHaze, width - hazeRadius * 1.45, height - hazeRadius * 1.45, hazeRadius * 1.9, hazeRadius * 1.9);

  ctx.lineCap = 'round';
  ctx.globalAlpha = fade;

  // Soft glacial glow under primary ribs.
  ctx.strokeStyle = 'rgba(182, 228, 255, 0.34)';
  ctx.lineWidth = 6.2 * scale;
  ctx.beginPath();
  for (let i = 0; i < segCount; i++) {
    if (sDepth[i] !== 0) continue;
    const t0 = sStart[i];
    if (progress <= t0) continue;
    const frac = Math.min(1, (progress - t0) / Math.max(0.001, sEnd[i] - t0));
    ctx.moveTo(sx0[i], sy0[i]);
    ctx.lineTo(sx0[i] + (sx1[i] - sx0[i]) * frac, sy0[i] + (sy1[i] - sy0[i]) * frac);
  }
  ctx.stroke();

  // Batched crisp crystalline branches by recursive depth.
  const styles = [
    { color: 'rgba(255, 255, 255, 0.96)', lw: 2.6 * scale },
    { color: 'rgba(236, 248, 255, 0.88)', lw: 1.55 * scale },
    { color: 'rgba(216, 239, 255, 0.72)', lw: 0.95 * scale },
  ];

  for (let d = 0; d <= MAX_DEPTH; d++) {
    ctx.strokeStyle = styles[d].color;
    ctx.lineWidth = styles[d].lw;
    ctx.beginPath();
    for (let i = 0; i < segCount; i++) {
      if (sDepth[i] !== d) continue;
      const t0 = sStart[i];
      if (progress <= t0) continue;
      const frac = Math.min(1, (progress - t0) / Math.max(0.001, sEnd[i] - t0));
      ctx.moveTo(sx0[i], sy0[i]);
      ctx.lineTo(sx0[i] + (sx1[i] - sx0[i]) * frac, sy0[i] + (sy1[i] - sy0[i]) * frac);
    }
    ctx.stroke();
  }

  // Sparkling star glints along the active freezing frontier.
  ctx.strokeStyle = `rgba(255, 255, 255, ${0.9 * fade})`;
  ctx.lineWidth = 1.3 * scale;
  ctx.beginPath();
  let sparkles = 0;
  for (let i = 0; i < segCount && sparkles < 36; i++) {
    const t0 = sStart[i];
    const t1 = sEnd[i];
    if (progress > t0 && progress < t1 + 0.045 && sDepth[i] <= 1) {
      const frac = Math.min(1, (progress - t0) / Math.max(0.001, t1 - t0));
      const ex = sx0[i] + (sx1[i] - sx0[i]) * frac;
      const ey = sy0[i] + (sy1[i] - sy0[i]) * frac;
      const sz = (4.5 + (1 - sDepth[i]) * 3.5) * scale;
      ctx.moveTo(ex - sz, ey);
      ctx.lineTo(ex + sz, ey);
      ctx.moveTo(ex, ey - sz);
      ctx.lineTo(ex, ey + sz);
      sparkles++;
    }
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(nowMs) {
  render(nowMs / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
