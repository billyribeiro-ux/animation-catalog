import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.58;
const GREY_LEVEL = 122; // Neutral ~18% perceptual mid-grey field
const AFTERIMAGE_BLUR = 9;
const PLATE_SRC = '/assets/abstract-07.jpg';

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const track = document.getElementById('track');
const fieldText = document.getElementById('fieldText');
const chromaText = document.getElementById('chromaText');
const fixateText = document.getElementById('fixateText');
const kickerText = document.getElementById('kickerText');
const meterLabel = document.getElementById('meterLabel');
const meterFill = document.getElementById('meterFill');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Precompute negative plate, soft foveal afterimage, and subtle cone-noise grain
function buildPlateBuffers(img) {
  const w = 960;
  const h = 600;

  // 1. Exact colour-inverted negative plate with gentle saturation boost for strong cone fatigue
  const negCanvas = document.createElement('canvas');
  negCanvas.width = w;
  negCanvas.height = h;
  const nctx = negCanvas.getContext('2d', { willReadFrequently: true });
  nctx.drawImage(img, 0, 0, w, h);
  const nd = nctx.getImageData(0, 0, w, h);
  const p = nd.data;
  for (let i = 0; i < p.length; i += 4) {
    let r = 255 - p[i];
    let g = 255 - p[i + 1];
    let b = 255 - p[i + 2];
    const avg = (r + g + b) / 3;
    // Boost chromatic opponent distance cleanly
    r = clamp(avg + (r - avg) * 1.24, 0, 255);
    g = clamp(avg + (g - avg) * 1.24, 0, 255);
    b = clamp(avg + (b - avg) * 1.24, 0, 255);
    p[i] = r;
    p[i + 1] = g;
    p[i + 2] = b;
  }
  nctx.putImageData(nd, 0, 0);

  // 2. Soft blurred complementary afterimage (the TRUE image glowing inside the eye)
  const ghostCanvas = document.createElement('canvas');
  ghostCanvas.width = w;
  ghostCanvas.height = h;
  const gctx = ghostCanvas.getContext('2d');
  gctx.fillStyle = `rgb(${GREY_LEVEL}, ${GREY_LEVEL}, ${GREY_LEVEL})`;
  gctx.fillRect(0, 0, w, h);
  gctx.save();
  gctx.filter = `blur(${AFTERIMAGE_BLUR}px) saturate(1.28) contrast(0.92)`;
  gctx.drawImage(img, 0, 0, w, h);
  gctx.restore();

  // Softly feather peripheral edges to mid-grey so it reads as an internal retinal projection
  const feather = gctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.22, w * 0.5, h * 0.5, w * 0.58);
  feather.addColorStop(0, `rgba(${GREY_LEVEL}, ${GREY_LEVEL}, ${GREY_LEVEL}, 0)`);
  feather.addColorStop(0.66, `rgba(${GREY_LEVEL}, ${GREY_LEVEL}, ${GREY_LEVEL}, 0.24)`);
  feather.addColorStop(1, `rgba(${GREY_LEVEL}, ${GREY_LEVEL}, ${GREY_LEVEL}, 0.92)`);
  gctx.fillStyle = feather;
  gctx.fillRect(0, 0, w, h);

  // 3. Subtle static neural grain overlay drawn once
  const grainCanvas = document.createElement('canvas');
  grainCanvas.width = 256;
  grainCanvas.height = 256;
  const rctx = grainCanvas.getContext('2d');
  const gd = rctx.createImageData(256, 256);
  let seed = 314159;
  for (let i = 0; i < gd.data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = 112 + ((seed >>> 24) % 34);
    gd.data[i] = v;
    gd.data[i + 1] = v;
    gd.data[i + 2] = v;
    gd.data[i + 3] = 28;
  }
  rctx.putImageData(gd, 0, 0);

  return { negCanvas, ghostCanvas, grainCanvas };
}

let buffers = null;
let grainPattern = null;
let currentP = 0;
let viewW = 1280;
let viewH = 720;
let dpr = 1;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  canvas.style.width = `${viewW}px`;
  canvas.style.height = `${viewH}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (buffers) render(currentP);
}

function updateHUD(p) {
  meterFill.style.transform = `scaleX(${p.toFixed(4)})`;
  meterLabel.textContent = `Bleach ${String(Math.round(p * 100)).padStart(2, '0')}%`;

  if (p < 0.30) {
    kickerText.textContent = '01 / Adapt · Negative Plate';
    fieldText.textContent = 'Negative';
    chromaText.textContent = '−100%';
    fixateText.textContent = 'Stare';
  } else if (p < 0.70) {
    kickerText.textContent = '02 / Flash Drop · Neutral Grey';
    fieldText.textContent = '#7A7A7C';
    chromaText.textContent = '0%';
    fixateText.textContent = 'Bleach';
  } else {
    kickerText.textContent = '03 / Opponent Afterimage';
    fieldText.textContent = 'Retinal';
    chromaText.textContent = '+78%';
    fixateText.textContent = 'Locked';
  }
}

function drawFixationDisc(cx, cy, radius, p, isLightField) {
  // Subtle concentric adaptation reticle pinned dead-center across every stop
  ctx.save();
  ctx.translate(cx, cy);

  // Outer progress ring ticks
  const tickCount = 24;
  for (let i = 0; i < tickCount; i++) {
    const a = (i / tickCount) * Math.PI * 2 - Math.PI / 2;
    const filled = i / tickCount <= p;
    const inner = radius + 8;
    const outer = filled ? radius + 16 : radius + 12;
    ctx.strokeStyle = isLightField
      ? filled
        ? 'rgba(18, 18, 20, 0.78)'
        : 'rgba(18, 18, 20, 0.22)'
      : filled
        ? 'rgba(244, 240, 232, 0.85)'
        : 'rgba(244, 240, 232, 0.25)';
    ctx.lineWidth = filled ? 1.6 : 1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
    ctx.stroke();
  }

  // Crisp inner hairline circle
  ctx.strokeStyle = isLightField ? 'rgba(14, 14, 16, 0.86)' : 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Crosshair notches outside ring
  const gap = radius + 20;
  const len = 10;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-gap - len, 0);
  ctx.lineTo(-gap, 0);
  ctx.moveTo(gap, 0);
  ctx.lineTo(gap + len, 0);
  ctx.moveTo(0, -gap - len);
  ctx.lineTo(0, -gap);
  ctx.moveTo(0, gap);
  ctx.lineTo(0, gap + len);
  ctx.stroke();

  // High-contrast bipartite bullseye fixation dot
  ctx.fillStyle = '#0e0e10';
  ctx.beginPath();
  ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f6f3ec';
  ctx.beginPath();
  ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function render(p) {
  currentP = clamp(p, 0, 1);
  updateHUD(currentP);
  if (!buffers) return;

  // Compute crisp framed gallery plate geometry centered cleanly above the bottom copy
  const padX = Math.max(24, viewW * 0.09);
  const padTop = Math.max(66, viewH * 0.115);
  const padBot = Math.max(158, viewH * 0.235);
  const availW = Math.max(160, viewW - padX * 2);
  const availH = Math.max(120, viewH - padTop - padBot);
  const aspect = 16 / 10;

  let pw = availW;
  let ph = pw / aspect;
  if (ph > availH) {
    ph = availH;
    pw = ph * aspect;
  }
  const px = Math.round((viewW - pw) * 0.5);
  const py = Math.round(padTop + (availH - ph) * 0.42);
  const cx = px + pw * 0.5;
  const cy = py + ph * 0.5;

  // Dark matte gallery wall
  ctx.fillStyle = '#0f0f11';
  ctx.fillRect(0, 0, viewW, viewH);

  // Subtle ambient bounce glow around frame matching active plate state
  const negWeight = 1 - smoothstep(0.16, 0.44, currentP);
  const flashPeak = Math.sin(clamp((currentP - 0.24) / 0.52, 0, 1) * Math.PI);
  const ghostWeight = smoothstep(0.58, 0.94, currentP);

  const wallGlow = ctx.createRadialGradient(cx, cy, ph * 0.28, cx, cy, pw * 0.78);
  if (negWeight > 0.35) {
    wallGlow.addColorStop(0, `rgba(60, 128, 138, ${(0.24 * negWeight).toFixed(3)})`);
  } else {
    wallGlow.addColorStop(0, `rgba(175, 175, 178, ${(0.12 + 0.14 * flashPeak).toFixed(3)})`);
  }
  wallGlow.addColorStop(1, 'rgba(15, 15, 17, 0)');
  ctx.fillStyle = wallGlow;
  ctx.fillRect(0, 0, viewW, viewH);

  // Crisp archival mat frame border around the optical plate
  ctx.fillStyle = '#060607';
  ctx.fillRect(px - 10, py - 10, pw + 20, ph + 20);
  ctx.strokeStyle = 'rgba(241, 238, 232, 0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px - 0.5, py - 0.5, pw + 1, ph + 1);

  ctx.save();
  ctx.beginPath();
  ctx.rect(px, py, pw, ph);
  ctx.clip();

  // Base neutral 18% grey optical field (visible throughout bleach flash & afterimage)
  ctx.fillStyle = `rgb(${GREY_LEVEL}, ${GREY_LEVEL}, ${GREY_LEVEL})`;
  ctx.fillRect(px, py, pw, ph);

  // Stop 0: full crisp colour-inverted negative plate
  if (negWeight > 0.005) {
    ctx.save();
    ctx.globalAlpha = negWeight;
    ctx.drawImage(buffers.negCanvas, px, py, pw, ph);
    ctx.restore();
  }

  // Stop 1: unmistakable neutral grey field with radiant retinal bleach flash halo + faint ring echo
  if (flashPeak > 0.02) {
    // Inner white bleach flash border fading softly inward
    const flashGrad = ctx.createRadialGradient(cx, cy, ph * 0.16, cx, cy, Math.max(pw, ph) * 0.64);
    flashGrad.addColorStop(0, `rgba(232, 232, 234, ${(0.14 * flashPeak).toFixed(3)})`);
    flashGrad.addColorStop(0.55, `rgba(122, 122, 124, 0)`);
    flashGrad.addColorStop(1, `rgba(244, 244, 246, ${(0.34 * flashPeak * (1 - ghostWeight * 0.85)).toFixed(3)})`);
    ctx.fillStyle = flashGrad;
    ctx.fillRect(px, py, pw, ph);

    // Whisper-faint retinal echo right around fixation during the grey flash stop
    ctx.save();
    ctx.globalAlpha = 0.028 * flashPeak * (1 - ghostWeight);
    ctx.drawImage(buffers.ghostCanvas, px, py, pw, ph);
    ctx.restore();

    // Subtle concentric bleach pressure rings on the austere grey field
    ctx.strokeStyle = `rgba(248, 248, 250, ${(0.18 * flashPeak * (1 - ghostWeight * 0.7)).toFixed(3)})`;
    ctx.lineWidth = 1;
    const rPulse = ph * (0.18 + (1 - flashPeak) * 0.24);
    ctx.beginPath();
    ctx.arc(cx, cy, rPulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, rPulse * 1.48, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Stop 2: true complementary afterimage floating ghost-like in the eye with gentle saccade drift
  if (ghostWeight > 0.005) {
    const driftX = Math.sin(currentP * Math.PI * 2.1) * pw * 0.012 * ghostWeight;
    const driftY = Math.cos(currentP * Math.PI * 1.7) * ph * 0.01 * ghostWeight;
    const scale = 1.0 + 0.045 * ghostWeight;
    const gw = pw * scale;
    const gh = ph * scale;
    const gx = cx - gw * 0.5 + driftX;
    const gy = cy - gh * 0.5 + driftY;

    ctx.save();
    ctx.globalAlpha = 0.84 * ghostWeight;
    ctx.drawImage(buffers.ghostCanvas, gx, gy, gw, gh);
    ctx.restore();

    // Add luminous retinal bloom halo framing the floating ghost image
    const halo = ctx.createRadialGradient(cx + driftX, cy + driftY, ph * 0.14, cx, cy, pw * 0.62);
    halo.addColorStop(0, 'rgba(255, 244, 224, 0.06)');
    halo.addColorStop(0.62, 'rgba(122, 122, 124, 0.14)');
    halo.addColorStop(1, `rgba(${GREY_LEVEL}, ${GREY_LEVEL}, ${GREY_LEVEL}, 0.72)`);
    ctx.fillStyle = halo;
    ctx.fillRect(px, py, pw, ph);

    // Subtle soft elliptical rim around the perceived visual field
    ctx.strokeStyle = `rgba(248, 244, 236, ${(0.22 * ghostWeight).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(cx + driftX * 0.5, cy + driftY * 0.5, pw * 0.41, ph * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Subtle retinal cone grain across the entire plate
  if (grainPattern) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = grainPattern;
    ctx.fillRect(px, py, pw, ph);
    ctx.restore();
  }

  ctx.restore();

  // Fixation disc stays pinned dead-center across all 3 stops
  const isLightField = currentP >= 0.30;
  drawFixationDisc(cx, cy, Math.max(16, Math.min(26, ph * 0.052)), currentP, isLightField);
}

function init() {
  const img = new Image();
  img.onload = () => {
    buffers = buildPlateBuffers(img);
    grainPattern = ctx.createPattern(buffers.grainCanvas, 'repeat');

    resize();
    window.addEventListener('resize', resize);

    const proxy = { p: 0 };
    if (reducedMotion) {
      ScrollTrigger.create({
        trigger: track,
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: (self) => render(self.progress),
      });
      render(0);
    } else {
      gsap.to(proxy, {
        p: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: track,
          start: 'top top',
          end: 'bottom bottom',
          scrub: SCRUB,
        },
        onUpdate: () => render(proxy.p),
      });
      render(0);
    }
  };
  img.src = PLATE_SRC;
}

init();
