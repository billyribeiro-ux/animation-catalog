/**
 * Cocoon Reeling Bath.
 *
 * A 2D canvas sericulture simulation:
 *   Stage 1 (0.0–0.95s): Plump ivory cocoons bob in a simmering copper-ceramic basin with steam wisps.
 *   Stage 2 (0.95–2.35s): Gossamer filaments lift from 7 cocoons, merge through the porcelain guide eye,
 *                        and spin onto the rotating hexagonal wooden swift.
 *   Stage 3 (2.35–5.3s): The swift holds a thick, lustrous ivory-gold wound skein while spent cocoons
 *                        shrink and shed translucent amber-brown pupal husks to the side of the bath.
 *   Reset   (5.3–6.2s): Smooth transition to a fresh batch of cocoons.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP_SEC = 6.2; // full reeling cycle in seconds
const COCOON_COUNT = 7; // cocoons simmering in the hot basin
const STEAM_COUNT = 16; // rising steam ribbons above the water
const REEL_ARMS = 6; // hexagonal wooden reeling swift arms
const DPR_CAP = 1.5; // device pixel ratio cap
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const elFilaments = document.querySelector('[data-filaments]');
const elSkein = document.querySelector('[data-skein]');
const elStage = document.querySelector('[data-stage]');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

let seed = 8821;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Pre-generate cocoon positions inside the basin (normalized u, v inside ellipse).
const cocoons = [
  { u: -0.62, v: -0.18, rx: 32, ry: 21, tilt: -0.22, bobPhase: 0.4, tint: '#f7f1e1', sheds: true },
  { u: -0.36, v: 0.24, rx: 34, ry: 22, tilt: 0.18, bobPhase: 1.5, tint: '#f3e8ce', sheds: true },
  { u: -0.14, v: -0.28, rx: 31, ry: 20, tilt: -0.12, bobPhase: 2.3, tint: '#fbf6e8', sheds: false },
  { u: 0.08, v: 0.16, rx: 35, ry: 22, tilt: 0.28, bobPhase: 3.1, tint: '#f2e4c4', sheds: true },
  { u: 0.28, v: -0.15, rx: 33, ry: 21, tilt: -0.26, bobPhase: 4.2, tint: '#f8f0dc', sheds: true },
  { u: 0.48, v: 0.22, rx: 31, ry: 20, tilt: 0.14, bobPhase: 5.0, tint: '#efe0be', sheds: true },
  { u: -0.48, v: 0.02, rx: 30, ry: 19, tilt: 0.06, bobPhase: 5.8, tint: '#faf3e2', sheds: false },
];

// Pre-generate rising steam wisps.
const steamWisps = Array.from({ length: STEAM_COUNT }, () => ({
  u: (rand() - 0.5) * 1.45,
  phase: rand(),
  amp: 10 + rand() * 18,
  height: 95 + rand() * 110,
  width: 14 + rand() * 20,
}));

// Pre-generate simmering surface bubbles.
const simmerBubbles = Array.from({ length: 24 }, () => ({
  u: (rand() - 0.5) * 1.5,
  v: (rand() - 0.5) * 1.3,
  phase: rand(),
  maxR: 6 + rand() * 14,
}));

let width = 1280;
let height = 720;

function resize() {
  const rect = canvas.getBoundingClientRect();
  width = Math.max(320, rect.width || window.innerWidth);
  height = Math.max(200, rect.height || window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function drawWorkshopBackdrop() {
  const bg = ctx.createRadialGradient(width * 0.52, height * 0.45, 40, width * 0.5, height * 0.5, width * 0.78);
  bg.addColorStop(0, '#25211c');
  bg.addColorStop(0.55, '#191613');
  bg.addColorStop(1, '#100e0c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle vertical cedar timber slats in the background workshop wall
  ctx.strokeStyle = 'rgba(232, 206, 158, 0.035)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 80; x < width; x += 96) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  ctx.stroke();
}

function drawBasin(bx, by, brx, bry, elapsedSec) {
  // Cast shadow beneath the ceramic/copper basin
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(bx, by + bry * 0.42, brx * 1.06, bry * 0.92, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(6, 5, 4, 0.55)';
  ctx.fill();

  // Outer hammered-copper basin skirt
  ctx.beginPath();
  ctx.ellipse(bx, by + 34, brx * 0.98, bry * 0.96, 0, 0, Math.PI);
  ctx.lineTo(bx - brx, by);
  ctx.lineTo(bx + brx, by);
  ctx.closePath();
  const copperGrad = ctx.createLinearGradient(bx - brx, by, bx + brx, by + bry);
  copperGrad.addColorStop(0, '#4f3524');
  copperGrad.addColorStop(0.32, '#8b5e3c');
  copperGrad.addColorStop(0.68, '#5a3c28');
  copperGrad.addColorStop(1, '#312016');
  ctx.fillStyle = copperGrad;
  ctx.fill();

  // Wide rolled basin rim
  ctx.beginPath();
  ctx.ellipse(bx, by, brx * 1.02, bry * 1.04, 0, 0, Math.PI * 2);
  const rimGrad = ctx.createLinearGradient(bx - brx, by - bry, bx + brx, by + bry);
  rimGrad.addColorStop(0, '#a3754f');
  rimGrad.addColorStop(0.5, '#6d4a30');
  rimGrad.addColorStop(1, '#c09064');
  ctx.fillStyle = rimGrad;
  ctx.fill();

  // Hot simmering water interior
  ctx.beginPath();
  ctx.ellipse(bx, by, brx * 0.92, bry * 0.88, 0, 0, Math.PI * 2);
  const waterGrad = ctx.createRadialGradient(bx - brx * 0.12, by - bry * 0.14, 18, bx, by, brx * 0.95);
  waterGrad.addColorStop(0, '#3a4b52');
  waterGrad.addColorStop(0.52, '#243137');
  waterGrad.addColorStop(1, '#161f24');
  ctx.fillStyle = waterGrad;
  ctx.fill();

  // Clip to water surface for simmer ripples
  ctx.clip();
  for (let i = 0; i < simmerBubbles.length; i++) {
    const sb = simmerBubbles[i];
    const p = (sb.phase + elapsedSec * 0.55) % 1;
    const x = bx + sb.u * brx * 0.52;
    const y = by + sb.v * bry * 0.55;
    const r = 2 + p * sb.maxR;
    ctx.strokeStyle = `rgba(225, 238, 240, ${((1 - p) * 0.28).toFixed(3)})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCocoonsAndHusks(bx, by, brx, bry, mergeAmount, huskAmount, elapsedSec) {
  const anchors = [];

  for (let i = 0; i < cocoons.length; i++) {
    const c = cocoons[i];
    const bobY = Math.sin(elapsedSec * 2.4 + c.bobPhase) * 3.5;
    const bobX = Math.cos(elapsedSec * 1.7 + c.bobPhase) * 2.5;
    const x = bx + c.u * brx * 0.72 + bobX;
    const y = by + c.v * bry * 0.62 + bobY;

    // Cocoon shrinks as silk unwinds in Stage 3
    const shrink = c.sheds ? 1 - huskAmount * 0.44 : 1 - huskAmount * 0.18;
    const rx = c.rx * shrink;
    const ry = c.ry * shrink;

    // Water contact ring around each cocoon
    ctx.strokeStyle = 'rgba(220, 235, 238, 0.24)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(x, y + ry * 0.35, rx * 1.26, ry * 0.62, 0, 0, Math.PI * 2);
    ctx.stroke();

    // If shedding in Stage 3, draw a translucent amber-brown pupal husk drifting off to the right
    if (c.sheds && huskAmount > 0.12) {
      const driftX = x + huskAmount * (42 + (i % 3) * 14);
      const driftY = y + huskAmount * (14 + (i % 2) * 10);
      ctx.save();
      ctx.translate(driftX, driftY);
      ctx.rotate(c.tilt + huskAmount * 0.6);
      ctx.globalAlpha = clamp01(huskAmount * 0.92);

      // Translucent shed husk shell
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 9.5, 0, 0, Math.PI * 2);
      const huskGrad = ctx.createRadialGradient(-4, -3, 1, 0, 0, 16);
      huskGrad.addColorStop(0, '#b58450');
      huskGrad.addColorStop(0.65, '#6e4727');
      huskGrad.addColorStop(1, '#3b2413');
      ctx.fillStyle = huskGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(230, 188, 128, 0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Subtle segmented pupal rings on the shed husk
      ctx.strokeStyle = 'rgba(42, 24, 12, 0.55)';
      ctx.beginPath();
      ctx.moveTo(-4, -8);
      ctx.lineTo(-4, 8);
      ctx.moveTo(3, -8.5);
      ctx.lineTo(3, 8.5);
      ctx.stroke();
      ctx.restore();
    }

    // Plump oval silk cocoon
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(c.tilt + Math.sin(elapsedSec * 2 + c.bobPhase) * 0.08 * (1 + mergeAmount));

    const cGrad = ctx.createRadialGradient(-rx * 0.28, -ry * 0.32, 3, 0, 0, rx * 1.15);
    cGrad.addColorStop(0, '#fffdf7');
    cGrad.addColorStop(0.55, c.tint);
    cGrad.addColorStop(1, '#baa682');

    // Slight peanut/oval silkworm cocoon silhouette
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = cGrad;
    ctx.fill();

    // Subtle wrapped silk texture lines on the cocoon
    ctx.strokeStyle = 'rgba(182, 158, 118, 0.34)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.72, ry * 0.65, 0.15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    anchors.push({ x, y: y - ry * 0.75 });
  }

  return anchors;
}

function drawSteam(bx, by, brx, bry, elapsedSec) {
  ctx.save();
  for (let i = 0; i < steamWisps.length; i++) {
    const s = steamWisps[i];
    const p = (s.phase + elapsedSec * 0.24) % 1;
    const x0 = bx + s.u * brx * 0.55;
    const y0 = by - bry * 0.15 - p * s.height;
    const alpha = Math.sin(p * Math.PI) * 0.14;

    ctx.strokeStyle = `rgba(240, 236, 228, ${alpha.toFixed(3)})`;
    ctx.lineWidth = s.width * (0.6 + p * 0.8);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0 + 26);
    ctx.bezierCurveTo(
      x0 + Math.sin(elapsedSec * 1.5 + i) * s.amp,
      y0,
      x0 - Math.sin(elapsedSec * 1.2 + i) * s.amp,
      y0 - 28,
      x0 + Math.cos(elapsedSec + i) * (s.amp * 0.5),
      y0 - 52
    );
    ctx.stroke();
  }
  ctx.restore();
}

function drawGuideEyeAndFilaments(anchors, eyeX, eyeY, reelX, reelY, reelR, mergeAmount, skeinAmount, elapsedSec) {
  // Brass bracket arm supporting the porcelain guide eye (croisure)
  ctx.save();
  ctx.strokeStyle = '#6c563a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(eyeX, 0);
  ctx.lineTo(eyeX, eyeY - 16);
  ctx.stroke();
  ctx.strokeStyle = '#c5a26b';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(eyeX - 1.5, 0);
  ctx.lineTo(eyeX - 1.5, eyeY - 16);
  ctx.stroke();

  // Individual gossamer filaments lifting from cocoons to the guide eye
  if (mergeAmount > 0.04) {
    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i];
      const reach = clamp01(mergeAmount * 1.25 - i * 0.04);
      if (reach <= 0.01) continue;

      const tx = a.x + (eyeX - a.x) * reach;
      const ty = a.y + (eyeY - a.y) * reach;
      const sway = Math.sin(elapsedSec * 6.5 + i * 1.4) * 5 * mergeAmount;

      // Soft luminous halo
      ctx.strokeStyle = `rgba(255, 240, 198, ${(0.22 * mergeAmount).toFixed(3)})`;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo((a.x + tx) * 0.5 + sway, (a.y + ty) * 0.5 - 12, tx, ty);
      ctx.stroke();

      // Crisp pearlescent silk strand
      ctx.strokeStyle = `rgba(255, 250, 234, ${(0.62 + 0.34 * mergeAmount).toFixed(3)})`;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo((a.x + tx) * 0.5 + sway, (a.y + ty) * 0.5 - 12, tx, ty);
      ctx.stroke();
    }
  }

  // Merged single gossamer thread running from guide eye to top-left tangent of the wooden swift
  if (mergeAmount > 0.35) {
    const threadAlpha = smoothstep(0.35, 0.72, mergeAmount);
    const tangentX = reelX - reelR * 0.14;
    const tangentY = reelY - reelR * 0.88;

    // Subtle luminous thread glow
    ctx.strokeStyle = `rgba(252, 224, 152, ${(0.34 * threadAlpha).toFixed(3)})`;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(eyeX, eyeY);
    ctx.quadraticCurveTo(
      (eyeX + tangentX) * 0.5,
      Math.min(eyeY, tangentY) - 18 + Math.sin(elapsedSec * 9) * 2,
      tangentX,
      tangentY
    );
    ctx.stroke();

    // Taut golden-ivory merged silk thread
    ctx.strokeStyle = `rgba(255, 250, 232, ${(0.95 * threadAlpha).toFixed(3)})`;
    ctx.lineWidth = 2.1;
    ctx.stroke();
  }

  // Porcelain guide eye ring
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, 17, 0, Math.PI * 2);
  ctx.fillStyle = '#e7dfcf';
  ctx.fill();
  ctx.strokeStyle = '#a8844c';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(eyeX, eyeY, 7.5, 0, Math.PI * 2);
  ctx.fillStyle = '#181512';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 246, 222, 0.75)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Subtle gleam at the eye when silk passes through
  if (mergeAmount > 0.25) {
    ctx.fillStyle = `rgba(255, 248, 220, ${(0.55 * mergeAmount).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(eyeX, eyeY, 3.5 + skeinAmount * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawWoodenReel(reelX, reelY, reelR, spinAngle, skeinAmount) {
  // Support stanchion holding the reel hub
  ctx.save();
  ctx.fillStyle = '#2d2219';
  ctx.fillRect(reelX - 10, reelY, 20, height - reelY);
  ctx.fillStyle = '#4c3929';
  ctx.fillRect(reelX - 6, reelY, 5, height - reelY);

  ctx.translate(reelX, reelY);
  ctx.rotate(spinAngle);

  // Hexagonal wooden swift arms
  for (let i = 0; i < REEL_ARMS; i++) {
    const a = (i * Math.PI * 2) / REEL_ARMS;
    const x1 = Math.cos(a) * reelR;
    const y1 = Math.sin(a) * reelR;

    ctx.strokeStyle = '#6f5238';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    ctx.strokeStyle = '#a47e58';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    // Wooden cross-bar peg at arm tip
    ctx.fillStyle = '#c49d72';
    ctx.beginPath();
    ctx.arc(x1, y1, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Outer hexagonal perimeter rim (bare wood)
  ctx.beginPath();
  for (let i = 0; i < REEL_ARMS; i++) {
    const a = (i * Math.PI * 2) / REEL_ARMS;
    const x = Math.cos(a) * (reelR * 0.88);
    const y = Math.sin(a) * (reelR * 0.88);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.strokeStyle = 'rgba(168, 130, 92, 0.45)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Wound lustrous silk skein accumulating around the hexagonal swift
  if (skeinAmount > 0.03) {
    const bandWidth = 4 + skeinAmount * 28;
    const layers = 5;
    for (let l = 0; l < layers; l++) {
      const frac = l / (layers - 1);
      const rScale = 0.84 + frac * (0.04 + skeinAmount * 0.14);
      ctx.beginPath();
      for (let i = 0; i < REEL_ARMS; i++) {
        const a = (i * Math.PI * 2) / REEL_ARMS;
        const x = Math.cos(a) * (reelR * rScale);
        const y = Math.sin(a) * (reelR * rScale);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      const tone = l % 2 === 0 ? 'rgba(252, 244, 222, 0.88)' : 'rgba(235, 208, 148, 0.84)';
      ctx.strokeStyle = tone;
      ctx.lineWidth = bandWidth * 0.34;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }

    // Specular silk sheen highlight across the wound skein
    ctx.beginPath();
    for (let i = 0; i < REEL_ARMS; i++) {
      const a = (i * Math.PI * 2) / REEL_ARMS;
      const x = Math.cos(a) * (reelR * (0.88 + skeinAmount * 0.08));
      const y = Math.sin(a) * (reelR * (0.88 + skeinAmount * 0.08));
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = `rgba(255, 253, 244, ${(0.45 + skeinAmount * 0.45).toFixed(2)})`;
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }

  // Center brass & cedar hub
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.fillStyle = '#4a3524';
  ctx.fill();
  ctx.strokeStyle = '#d4b078';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#e6c992';
  ctx.fill();

  ctx.restore();
}

function render(elapsedSec) {
  const t = ((elapsedSec % LOOP_SEC) + LOOP_SEC) % LOOP_SEC;

  // Stage envelopes:
  // 0.0–0.95s: Floating cocoons simmering in hot basin (merge = 0, skein = 0, husks = 0)
  // 0.95–2.35s: Merging filaments lifting through porcelain guide eye onto turning reel
  // 2.35–5.3s: Thick wound skein on swift + spent cocoons shedding amber-brown husks
  // 5.3–6.2s: Smooth reset
  const resetMask = 1 - smoothstep(5.45, 6.15, t);
  const mergeAmount = smoothstep(0.85, 1.5, t) * resetMask;
  const skeinAmount = smoothstep(1.25, 3.05, t) * resetMask;
  const huskAmount = smoothstep(2.35, 3.15, t) * resetMask;

  const spinSpeed = 0.25 + mergeAmount * 1.45;
  const spinAngle = elapsedSec * spinSpeed;

  const bx = width * 0.37;
  const by = height * 0.74;
  const brx = Math.min(340, width * 0.27);
  const bry = Math.min(126, height * 0.175);

  const eyeX = width * 0.51;
  const eyeY = height * 0.31;

  const reelX = width * 0.79;
  const reelY = height * 0.38;
  const reelR = Math.min(152, height * 0.22, width * 0.13);

  drawWorkshopBackdrop();
  drawBasin(bx, by, brx, bry, elapsedSec);
  const anchors = drawCocoonsAndHusks(bx, by, brx, bry, mergeAmount, huskAmount, elapsedSec);
  drawSteam(bx, by, brx, bry, elapsedSec);
  drawWoodenReel(reelX, reelY, reelR, spinAngle, skeinAmount);
  drawGuideEyeAndFilaments(anchors, eyeX, eyeY, reelX, reelY, reelR, mergeAmount, skeinAmount, elapsedSec);

  // Update DOM readouts
  const activeFilaments = mergeAmount > 0.1 ? Math.round(mergeAmount * COCOON_COUNT) : 0;
  elFilaments.textContent = `${String(activeFilaments).padStart(2, '0')} ACTIVE`;
  elSkein.textContent = `${String(Math.round(skeinAmount * 100)).padStart(2, '0')}%`;
  if (huskAmount > 0.35) {
    elStage.textContent = 'WOUND · SHEDDING';
  } else if (mergeAmount > 0.25) {
    elStage.textContent = 'MERGING FILAMENTS';
  } else {
    elStage.textContent = 'SIMMERING';
  }
}

resize();
window.addEventListener('resize', () => {
  resize();
  if (reducedMotion) render(3.2);
});

render(reducedMotion ? 3.2 : 0.1);

if (!reducedMotion) {
  document.fonts.ready.then(() => {
    let startMs = null;
    function frame(nowMs) {
      if (startMs === null) startMs = nowMs;
      const elapsedSec = (nowMs - startMs) / 1000;
      render(elapsedSec);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
}
