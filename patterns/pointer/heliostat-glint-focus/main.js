/**
 * Heliostat Glint Focus.
 *
 * A perspective hillside of 280 heliostat mirrors. At rest the panels sit dull slate-grey;
 * once the pointer enters the field, each mirror slews toward the cursor in a distance-ordered
 * wave, sweeping glints across the slope until the whole array converges into a white-hot
 * solar bloom with rising convective air shimmer.
 */

// --- Tunables ---------------------------------------------------------------------------------
const ROWS = 14; // terraced rows receding up the hillside
const COLS = 20; // mirrors per row (280 total)
const HORIZON_Y = 0.34; // horizon line as fraction of viewport height
const SLEW_DURATION = 1.55; // seconds for the full array to lock onto the pointer
const WAVE_SPREAD = 0.82; // fraction of normalized distance over which the glint wave sweeps
const SHIMMER_RINGS = 5; // refractive heat-haze rings around the focus bloom
const BLOOM_SCALE = 1.08; // multiplier on the white-hot focal flare size
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const alignedEl = document.querySelector('[data-aligned]');
const fluxEl = document.querySelector('[data-flux]');
const stateEl = document.querySelector('[data-state]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let width = 1280;
let height = 720;
let dpr = 1;

// Pre-rendered additive glow sprites so the frame loop allocates zero gradients.
function makeGlowSprite(size, stops) {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const gctx = off.getContext('2d');
  const half = size / 2;
  const grad = gctx.createRadialGradient(half, half, 0, half, half, half);
  for (const [offset, color] of stops) grad.addColorStop(offset, color);
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, size, size);
  return off;
}

const bloomSprite = makeGlowSprite(256, [
  [0, 'rgba(255, 255, 255, 1)'],
  [0.14, 'rgba(255, 252, 232, 0.96)'],
  [0.32, 'rgba(255, 214, 130, 0.56)'],
  [0.62, 'rgba(255, 152, 58, 0.18)'],
  [1, 'rgba(255, 120, 30, 0)'],
]);

const glintSprite = makeGlowSprite(96, [
  [0, 'rgba(255, 255, 250, 1)'],
  [0.25, 'rgba(255, 232, 175, 0.72)'],
  [0.6, 'rgba(255, 185, 95, 0.16)'],
  [1, 'rgba(255, 160, 60, 0)'],
]);

// Deterministic PRNG for organic micro-jitter on the hillside.
let seed = 419;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const mirrors = [];
function buildField() {
  mirrors.length = 0;
  seed = 419;
  for (let r = 0; r < ROWS; r++) {
    // Perspective spacing: dense near horizon, wider in foreground
    const depth = r / (ROWS - 1); // 0 = far horizon, 1 = near foreground
    const persp = Math.pow(depth, 1.48);
    const baseY = HORIZON_Y + 0.04 + persp * (0.955 - (HORIZON_Y + 0.04));
    const scale = 0.34 + persp * 0.96;
    const rowSpan = 0.88 + persp * 0.24; // wider fan near viewer
    for (let c = 0; c < COLS; c++) {
      const u = (c + 0.5) / COLS - 0.5;
      // Subtle hillside terrace arch
      const arch = Math.cos(u * Math.PI * 1.35) * 0.022 * (1 - persp * 0.55);
      const jitterX = (rand() - 0.5) * 0.008;
      const jitterY = (rand() - 0.5) * 0.006;
      const nx = 0.5 + u * rowSpan + jitterX;
      const ny = baseY - arch + jitterY;
      mirrors.push({
        nx,
        ny,
        depth,
        scale,
        restTilt: (rand() - 0.5) * 0.18,
        restShade: 0.44 + rand() * 0.12,
        glint: 0,
        steerX: 0,
        steerY: 0,
        phase: rand() * Math.PI * 2,
      });
    }
  }
}

const pointer = {
  active: false,
  x: 0.5,
  y: 0.54,
  targetX: 0.5,
  targetY: 0.54,
  engagedAt: 0,
  energy: 0, // 0 = standby dull grey, 0.5 = glints sweeping, 1 = white-hot convergence
};

function resize() {
  const rect = stage.getBoundingClientRect();
  width = Math.max(1, Math.round(rect.width));
  height = Math.max(1, Math.round(rect.height));
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function drawBackdrop(t, convergence) {
  const hy = height * HORIZON_Y;

  // Cool desert twilight sky that warms subtly near the horizon as solar flux rises
  const sky = ctx.createLinearGradient(0, 0, 0, hy);
  sky.addColorStop(0, '#0a0f18');
  sky.addColorStop(0.58, '#172233');
  sky.addColorStop(1, convergence > 0.1 ? '#3b4252' : '#2a3342');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, hy + 4);

  // Distant mountain ridge silhouette
  ctx.beginPath();
  ctx.moveTo(0, hy + 4);
  const ridgePoints = [
    [0.0, 0.01], [0.11, -0.032], [0.23, -0.015], [0.36, -0.048],
    [0.49, -0.02], [0.64, -0.052], [0.78, -0.022], [0.91, -0.038], [1.0, -0.01],
  ];
  for (const [rx, ry] of ridgePoints) {
    ctx.lineTo(rx * width, hy + ry * height);
  }
  ctx.lineTo(width, hy + 4);
  ctx.closePath();
  ctx.fillStyle = '#141b26';
  ctx.fill();

  // Terraced desert hillside
  const ground = ctx.createLinearGradient(0, hy, 0, height);
  ground.addColorStop(0, '#1c212b');
  ground.addColorStop(0.35, '#181c24');
  ground.addColorStop(1, '#101319');
  ctx.fillStyle = ground;
  ctx.fillRect(0, hy, width, height - hy);

  // Subtle contour terraces
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
  ctx.lineWidth = 1;
  for (let i = 1; i <= 7; i++) {
    const ty = hy + Math.pow(i / 7, 1.45) * (height - hy);
    ctx.beginPath();
    ctx.moveTo(0, ty);
    ctx.quadraticCurveTo(width * 0.5, ty - 14 * (1 - i / 9), width, ty);
    ctx.stroke();
  }

  // Atmospheric warm bounce on the hillside around the focal point
  if (convergence > 0.05) {
    const px = pointer.x * width;
    const py = pointer.y * height;
    const glowR = (160 + convergence * 340) * BLOOM_SCALE;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = convergence * 0.36;
    ctx.drawImage(bloomSprite, px - glowR, py - glowR, glowR * 2, glowR * 2);
    ctx.restore();
  }
}

function drawFrame(nowMs) {
  const t = nowMs / 1000;

  // Smooth pointer tracking
  const follow = reduced ? 0.35 : 0.16;
  pointer.x += (pointer.targetX - pointer.x) * follow;
  pointer.y += (pointer.targetY - pointer.y) * follow;

  if (pointer.active) {
    const elapsed = Math.max(0, t - pointer.engagedAt);
    const targetEnergy = Math.min(1, elapsed / SLEW_DURATION);
    pointer.energy += (targetEnergy - pointer.energy) * (reduced ? 0.5 : 0.22);
  } else {
    pointer.energy += (0 - pointer.energy) * 0.08;
  }

  const px = pointer.x * width;
  const py = pointer.y * height;
  const energy = pointer.energy;

  drawBackdrop(t, energy);

  let alignedCount = 0;
  let totalGlint = 0;

  // Pass 1: Draw all 280 heliostat mirrors back-to-front
  for (let i = 0; i < mirrors.length; i++) {
    const m = mirrors[i];
    const mx = m.nx * width;
    const my = m.ny * height;
    const dx = px - mx;
    const dy = py - my;
    const distNorm = Math.hypot(dx / width, dy / height);

    // Distance-staggered wave: closer mirrors lock on first, outer mirrors sweep in later
    let targetGlint = 0;
    if (energy > 0.005) {
      // At energy ~0.55 (preview-1), waveFront ~0.48 so ~half the hillside glints while outer panels stay dull grey.
      // At energy ~1.0 (preview-2), waveFront ~1.02 so all 280 mirrors converge in a white-hot bloom.
      const waveFront = energy * (WAVE_SPREAD + 0.22);
      const localProgress = Math.max(0, Math.min(1, (waveFront - distNorm) / 0.22));
      targetGlint = localProgress * localProgress * (3 - 2 * localProgress);
      const shimmer = reduced ? 1 : 0.94 + 0.06 * Math.sin(t * 7 + m.phase);
      targetGlint = Math.min(1, targetGlint * shimmer);
    }

    m.glint += (targetGlint - m.glint) * (reduced ? 0.4 : 0.25);

    const aimAngle = Math.atan2(dy, dx);
    const targetSteerX = Math.cos(aimAngle) * m.glint;
    const targetSteerY = Math.sin(aimAngle) * m.glint;
    m.steerX += (targetSteerX - m.steerX) * 0.2;
    m.steerY += (targetSteerY - m.steerY) * 0.2;

    if (m.glint > 0.45) alignedCount++;
    totalGlint += m.glint;

    // Air-warp radial displacement on mirrors right next to the white-hot bloom
    let drawX = mx;
    let drawY = my;
    if (!reduced && energy > 0.45) {
      const distPx = Math.hypot(dx, dy);
      const warpRadius = 185 * BLOOM_SCALE;
      if (distPx > 6 && distPx < warpRadius) {
        const falloff = 1 - distPx / warpRadius;
        const ripple = Math.sin(distPx * 0.09 - t * 11) * falloff * falloff * (energy - 0.45) * 14;
        drawX += (dx / distPx) * ripple;
        drawY += (dy / distPx) * ripple - falloff * (energy - 0.45) * 5;
      }
    }

    const panelW = (24 + m.scale * 24);
    const panelH = (12 + m.scale * 13);
    const postH = 6 + m.scale * 11;

    // Ground shadow
    ctx.fillStyle = 'rgba(4, 6, 10, 0.55)';
    ctx.beginPath();
    ctx.ellipse(drawX + 3 * m.scale, drawY + postH, panelW * 0.52, panelH * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Steel stanchion post
    ctx.strokeStyle = '#333b48';
    ctx.lineWidth = Math.max(1.2, 2.2 * m.scale);
    ctx.beginPath();
    ctx.moveTo(drawX, drawY);
    ctx.lineTo(drawX, drawY + postH);
    ctx.stroke();

    // Tilted mirror face
    const tilt = m.restTilt * (1 - m.glint) + m.steerX * 0.34;
    const pitch = 0.82 - Math.abs(m.steerY) * 0.18;

    ctx.save();
    ctx.translate(drawX, drawY);
    ctx.rotate(tilt);

    const hw = panelW * 0.5;
    const hh = panelH * 0.5 * pitch;

    // Interpolate from dull slate-grey (standby) -> bright champagne -> searing white-gold
    const g = m.glint;
    const rCol = Math.round(92 * m.restShade * 1.45 + g * (255 - 92 * m.restShade * 1.45));
    const gCol = Math.round(101 * m.restShade * 1.45 + g * (246 - 101 * m.restShade * 1.45));
    const bCol = Math.round(115 * m.restShade * 1.45 + g * (212 - 115 * m.restShade * 1.45));

    ctx.fillStyle = `rgb(${rCol}, ${gCol}, ${bCol})`;
    ctx.fillRect(-hw, -hh, panelW, hh * 2);

    // Subtle specular sheen band across the glass
    if (g > 0.12) {
      ctx.fillStyle = `rgba(255, 255, 245, ${g * 0.55})`;
      ctx.fillRect(-hw + 1, -hh + 1, panelW - 2, hh * 0.85);
    }

    // Panel frame border & center seam
    ctx.strokeStyle = g > 0.5 ? `rgba(255, 232, 170, ${0.45 + g * 0.45})` : 'rgba(18, 22, 30, 0.72)';
    ctx.lineWidth = Math.max(0.8, 1.15 * m.scale);
    ctx.strokeRect(-hw, -hh, panelW, hh * 2);

    ctx.strokeStyle = g > 0.65 ? 'rgba(255, 240, 200, 0.3)' : 'rgba(20, 26, 36, 0.35)';
    ctx.beginPath();
    ctx.moveTo(0, -hh);
    ctx.lineTo(0, hh);
    ctx.stroke();

    ctx.restore();
  }

  // Pass 2: Converging reflected sunbeams + individual panel glints
  if (energy > 0.04) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < mirrors.length; i++) {
      const m = mirrors[i];
      if (m.glint < 0.28) continue;
      const mx = m.nx * width;
      const my = m.ny * height;
      const g = m.glint;

      // Reflected light shaft converging toward the cursor
      const beamAlpha = (0.025 + g * 0.068) * (0.4 + energy * 0.7);
      ctx.strokeStyle = `rgba(255, 224, 152, ${beamAlpha})`;
      ctx.lineWidth = 0.8 + m.scale * 1.3 * g;
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(px, py);
      ctx.stroke();

      // Glint flare on the mirror face itself
      if (g > 0.42) {
        const gs = (12 + m.scale * 22) * g;
        ctx.globalAlpha = g * 0.78;
        ctx.drawImage(glintSprite, mx - gs, my - gs, gs * 2, gs * 2);
      }
    }

    // Pass 3: White-hot focal bloom & anamorphic lens streak
    const bloomPower = Math.pow(energy, 1.25);
    const coreR = (58 + bloomPower * 165) * BLOOM_SCALE;
    ctx.globalAlpha = Math.min(1, 0.25 + bloomPower * 0.9);
    ctx.drawImage(bloomSprite, px - coreR, py - coreR, coreR * 2, coreR * 2);

    // Blinding white-hot center
    if (bloomPower > 0.3) {
      const hotR = (14 + bloomPower * 46) * BLOOM_SCALE;
      ctx.globalAlpha = Math.min(1, (bloomPower - 0.2) * 1.25);
      ctx.drawImage(bloomSprite, px - hotR, py - hotR, hotR * 2, hotR * 2);

      // Horizontal anamorphic flare streak
      const streakW = (110 + bloomPower * 300) * BLOOM_SCALE;
      const streakH = (5 + bloomPower * 14) * BLOOM_SCALE;
      ctx.globalAlpha = Math.min(0.85, (bloomPower - 0.25) * 1.05);
      ctx.drawImage(bloomSprite, px - streakW, py - streakH, streakW * 2, streakH * 2);
    }

    // Pass 4: Air-warping convective heat shimmer rings around the focal point
    if (bloomPower > 0.35) {
      const warpIntensity = (bloomPower - 0.35) / 0.65;
      for (let r = 0; r < SHIMMER_RINGS; r++) {
        const cycle = reduced ? (r + 0.3) / SHIMMER_RINGS : ((t * 0.95 + r / SHIMMER_RINGS) % 1);
        const radius = (28 + cycle * 155) * BLOOM_SCALE;
        const alpha = (1 - cycle) * warpIntensity * 0.42;
        ctx.strokeStyle = `rgba(255, 244, 214, ${alpha})`;
        ctx.lineWidth = 1.6 + (1 - cycle) * 2.2;
        ctx.beginPath();
        const segs = 40;
        for (let s = 0; s <= segs; s++) {
          const ang = (s / segs) * Math.PI * 2;
          const wave = reduced
            ? 0
            : Math.sin(ang * 5 + t * 8 + r * 2) * (3 + cycle * 5) * warpIntensity;
          const rx = px + Math.cos(ang) * (radius + wave);
          const ry = py + Math.sin(ang) * (radius * 0.88 + wave) - cycle * 14 * warpIntensity;
          if (s === 0) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  // Update telemetry HUD
  const avgGlint = totalGlint / mirrors.length;
  const flux = (0.8 + avgGlint * avgGlint * 520).toFixed(avgGlint > 0.1 ? 0 : 1);
  alignedEl.textContent = `${alignedCount} / ${mirrors.length}`;
  fluxEl.textContent = `${flux} kW/m²`;
  fluxEl.dataset.hot = String(avgGlint > 0.6);
  stateEl.textContent = avgGlint < 0.08 ? 'STANDBY' : avgGlint < 0.72 ? 'SLEWING' : 'CONVERGED';
  stateEl.dataset.hot = String(avgGlint >= 0.72);

  requestAnimationFrame(drawFrame);
}

function handlePointer(e) {
  const rect = stage.getBoundingClientRect();
  const nx = Math.max(0.06, Math.min(0.94, (e.clientX - rect.left) / rect.width));
  const ny = Math.max(HORIZON_Y + 0.06, Math.min(0.92, (e.clientY - rect.top) / rect.height));
  if (!pointer.active) {
    pointer.active = true;
    pointer.engagedAt = performance.now() / 1000;
    pointer.x = nx;
    pointer.y = ny;
  }
  pointer.targetX = nx;
  pointer.targetY = ny;
}

stage.addEventListener('pointerenter', handlePointer);
stage.addEventListener('pointermove', handlePointer);
stage.addEventListener('pointerleave', () => {
  pointer.active = false;
});

window.addEventListener('resize', resize);

buildField();
resize();
// Render initial standby frame synchronously before the first capture.
drawFrame(performance.now());
