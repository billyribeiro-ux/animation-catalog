/**
 * Glassine sleeve slide-out: a photographic print slides out of its translucent glassine
 * envelope on scroll, with static-cling edge wobble, raking specular paper creases, and
 * translucent fold shadows as the emptied sleeve curls behind the naked plate.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the extraction lags behind scroll
const CLING_AMPLITUDE = 13; // pixels of static-cling wobble at mid-extraction
const CLING_CYCLES = 3.5; // oscillations across the extraction curve
const CREASE_INTENSITY = 0.42; // brightness of specular diagonal creases on glassine
const SLEEVE_CURL_DEG = -8.5; // resting tilt of the emptied curled sleeve behind the plate
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const stateEl = document.querySelector('[data-state]');
const extractEl = document.querySelector('[data-extract]');
const clingEl = document.querySelector('[data-cling]');
const fillEl = document.querySelector('[data-fill]');

const photo = new Image();
photo.src = '/assets/depth-color.jpg';

// Pre-blurred translucent proxy of the photo for authentic frosted glassine diffusion.
const blurCanvas = document.createElement('canvas');
const blurCtx = blurCanvas.getContext('2d');
let photoReady = false;

const buildBlurredProxy = () => {
  const bw = 320;
  const bh = 210;
  blurCanvas.width = bw;
  blurCanvas.height = bh;
  blurCtx.clearRect(0, 0, bw, bh);
  blurCtx.filter = 'blur(5px) saturate(0.68) contrast(0.84) brightness(1.12)';
  blurCtx.drawImage(photo, 0, 0, bw, bh);
  blurCtx.filter = 'none';
};

let width = 800;
let height = 720;
let dpr = 1;

const resize = () => {
  const rect = canvas.parentElement.getBoundingClientRect();
  width = Math.max(320, rect.width);
  height = Math.max(240, rect.height);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  draw(currentProgress);
};

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const drawRoundedRect = (c, x, y, w, h, r) => {
  c.beginPath();
  c.moveTo(x + r, y);
  c.lineTo(x + w - r, y);
  c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r);
  c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + r, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - r);
  c.lineTo(x, y + r);
  c.quadraticCurveTo(x, y, x + r, y);
  c.closePath();
};

const drawPrintPlate = (cx, cy, pw, ph, rotRad, wobbleY, shadowDepth, isSharp) => {
  ctx.save();
  ctx.translate(cx, cy + wobbleY);
  ctx.rotate(rotRad);

  const x = -pw / 2;
  const y = -ph / 2;

  // Archival rag paper drop shadow
  ctx.save();
  ctx.shadowColor = `rgba(38, 30, 20, ${0.18 + shadowDepth * 0.14})`;
  ctx.shadowBlur = 18 + shadowDepth * 22;
  ctx.shadowOffsetX = 6 + shadowDepth * 10;
  ctx.shadowOffsetY = 10 + shadowDepth * 14;
  ctx.fillStyle = '#faf7f0';
  ctx.fillRect(x, y, pw, ph);
  ctx.restore();

  // Cotton rag paper base
  ctx.fillStyle = '#faf7f0';
  ctx.fillRect(x, y, pw, ph);

  // Subtle paper bevel border
  ctx.strokeStyle = 'rgba(28, 25, 22, 0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, pw - 1, ph - 1);

  const padX = pw * 0.068;
  const padTop = ph * 0.075;
  const padBot = ph * 0.145;
  const imgW = pw - padX * 2;
  const imgH = ph - padTop - padBot;
  const imgX = x + padX;
  const imgY = y + padTop;

  // Debossed plate-mark rim around image
  ctx.fillStyle = '#ede8dc';
  ctx.fillRect(imgX - 3, imgY - 3, imgW + 6, imgH + 6);

  if (photoReady) {
    ctx.drawImage(isSharp ? photo : blurCanvas, imgX, imgY, imgW, imgH);
  } else {
    const grad = ctx.createLinearGradient(imgX, imgY, imgX, imgY + imgH);
    grad.addColorStop(0, '#304352');
    grad.addColorStop(1, '#c98a5b');
    ctx.fillStyle = grad;
    ctx.fillRect(imgX, imgY, imgW, imgH);
  }

  // Crisp inner exposure edge
  ctx.strokeStyle = 'rgba(20, 18, 15, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(imgX + 0.5, imgY + 0.5, imgW - 1, imgH - 1);

  // Archival blind stamp & pencil edition note in bottom margin
  ctx.fillStyle = 'rgba(42, 37, 32, 0.62)';
  ctx.font = `500 ${Math.max(9, Math.round(pw * 0.022))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('14 / 25', imgX, y + ph - padBot * 0.48);
  ctx.textAlign = 'right';
  ctx.fillText('SILVER GELATIN · ARCHIVE', imgX + imgW, y + ph - padBot * 0.48);

  ctx.restore();
};

const drawGlassineBack = (sx, sy, sw, sh, rotRad, curlAmount) => {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(rotRad);

  const x = -sw / 2;
  const y = -sh / 2;

  // Soft translucent paper shadow on table
  ctx.save();
  ctx.shadowColor = 'rgba(45, 36, 26, 0.16)';
  ctx.shadowBlur = 16 + curlAmount * 14;
  ctx.shadowOffsetX = 4 + curlAmount * 8;
  ctx.shadowOffsetY = 8 + curlAmount * 10;
  ctx.fillStyle = 'rgba(246, 241, 231, 0.72)';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + sw, y - curlAmount * 14);
  ctx.quadraticCurveTo(x + sw + curlAmount * 10, y + sh * 0.5, x + sw - curlAmount * 12, y + sh + curlAmount * 10);
  ctx.lineTo(x, y + sh);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Inner glued side-fold seams (left, top, bottom)
  ctx.fillStyle = 'rgba(232, 224, 208, 0.55)';
  ctx.fillRect(x, y, 16, sh);
  ctx.fillRect(x, y, sw, 14);
  ctx.fillRect(x, y + sh - 14, sw, 14);

  ctx.restore();
};

const drawGlassineFront = (sx, sy, sw, sh, rotRad, p, clingPull, curlAmount) => {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(rotRad);

  const x = -sw / 2;
  const y = -sh / 2;
  const lipBow = clingPull * 1.15;
  const notchR = sh * 0.085;

  // Glassine front sheet path (right edge is the open mouth with thumb notch + static-cling bow)
  const traceSheet = () => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + sw - curlAmount * 10, y - curlAmount * 10);
    // Upper half of open mouth
    ctx.quadraticCurveTo(
      x + sw + lipBow,
      y + sh * 0.25,
      x + sw - curlAmount * 6,
      y + sh * 0.5 - notchR
    );
    // Semicircular archival thumb notch
    ctx.arc(x + sw - curlAmount * 6, y + sh * 0.5, notchR, -Math.PI / 2, Math.PI / 2, true);
    // Lower half of open mouth
    ctx.quadraticCurveTo(
      x + sw + lipBow * 0.9,
      y + sh * 0.75,
      x + sw - curlAmount * 14,
      y + sh + curlAmount * 12
    );
    ctx.lineTo(x, y + sh);
    ctx.closePath();
  };

  ctx.save();
  traceSheet();
  ctx.clip();

  // Frosted milky glassine body
  const baseGrad = ctx.createLinearGradient(x, y, x + sw, y + sh);
  baseGrad.addColorStop(0, `rgba(250, 247, 239, ${0.56 + curlAmount * 0.12})`);
  baseGrad.addColorStop(0.45, `rgba(244, 239, 228, ${0.46 + curlAmount * 0.1})`);
  baseGrad.addColorStop(1, `rgba(235, 228, 214, ${0.58 + curlAmount * 0.14})`);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(x - 24, y - 24, sw + 48, sh + 48);

  // Translucent folded-edge double-thickness bands along top, bottom, and left seam
  ctx.fillStyle = 'rgba(222, 213, 196, 0.42)';
  ctx.fillRect(x, y, sw, 14);
  ctx.fillRect(x, y + sh - 14, sw, 14);
  ctx.fillRect(x, y, 16, sh);

  // Crease shadows + raking specular highlights catching studio light as sleeve empties
  const creaseShift = p * sw * 0.22;
  const creases = [
    { x0: x + sw * 0.18 + creaseShift * 0.4, y0: y - 10, x1: x + sw * 0.48 + creaseShift, y1: y + sh + 10, w: 34, strength: 0.75 },
    { x0: x + sw * 0.54 - creaseShift * 0.3, y0: y - 10, x1: x + sw * 0.84 + creaseShift * 0.4, y1: y + sh + 10, w: 46, strength: 1.0 },
    { x0: x + sw * 0.76, y0: y - 10, x1: x + sw * 0.42 - creaseShift * 0.5, y1: y + sh + 10, w: 28, strength: 0.65 * (0.3 + p * 0.9) },
  ];

  creases.forEach((cr) => {
    const dx = cr.x1 - cr.x0;
    const dy = cr.y1 - cr.y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const midX = (cr.x0 + cr.x1) * 0.5;
    const midY = (cr.y0 + cr.y1) * 0.5;
    const g = ctx.createLinearGradient(
      midX - nx * cr.w,
      midY - ny * cr.w,
      midX + nx * cr.w,
      midY + ny * cr.w
    );
    const bright = CREASE_INTENSITY * cr.strength * (0.55 + 0.65 * Math.sin(p * Math.PI * 0.85 + 0.3));
    const shadow = 0.13 * cr.strength * (0.6 + p * 0.6);
    g.addColorStop(0, 'rgba(255, 255, 255, 0)');
    g.addColorStop(0.36, `rgba(112, 96, 76, ${shadow})`);
    g.addColorStop(0.5, `rgba(255, 253, 248, ${Math.min(0.82, bright)})`);
    g.addColorStop(0.66, `rgba(255, 252, 245, ${bright * 0.35})`);
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 24, y - 24, sw + 48, sh + 48);
  });

  // Curled corner fold shadow when sleeve is emptying/empty
  if (curlAmount > 0.02) {
    const curlGrad = ctx.createLinearGradient(x + sw * 0.58, y + sh * 0.65, x + sw, y + sh);
    curlGrad.addColorStop(0, 'rgba(72, 58, 42, 0)');
    curlGrad.addColorStop(0.55, `rgba(72, 58, 42, ${0.18 * curlAmount})`);
    curlGrad.addColorStop(0.82, `rgba(255, 253, 247, ${0.58 * curlAmount})`);
    curlGrad.addColorStop(1, `rgba(180, 165, 144, ${0.32 * curlAmount})`);
    ctx.fillStyle = curlGrad;
    ctx.fillRect(x, y, sw + 20, sh + 20);
  }

  ctx.restore();

  // Crisp translucent paper edge outline
  traceSheet();
  ctx.strokeStyle = 'rgba(255, 253, 248, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  traceSheet();
  ctx.strokeStyle = 'rgba(98, 86, 70, 0.28)';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // Sealed archival flap + paper tab at p near 0 (folds back smoothly as extraction starts)
  const sealFold = 1 - smoothstep(0.0, 0.24, p);
  if (sealFold > 0.01) {
    const flapW = sw * 0.14 * sealFold;
    ctx.save();
    ctx.shadowColor = `rgba(42, 34, 24, ${0.16 * sealFold})`;
    ctx.shadowBlur = 10;
    ctx.shadowOffsetX = -4;
    ctx.fillStyle = `rgba(247, 242, 232, ${0.86 * sealFold})`;
    ctx.beginPath();
    ctx.moveTo(x + sw, y + 6);
    ctx.lineTo(x + sw - flapW, y + 24);
    ctx.lineTo(x + sw - flapW, y + sh - 24);
    ctx.lineTo(x + sw, y + sh - 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = `rgba(98, 86, 70, ${0.32 * sealFold})`;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Terracotta archival seal tape across the flap
    const tapeW = 28 * sealFold + 10;
    const tapeH = 66;
    drawRoundedRect(ctx, x + sw - flapW - tapeW * 0.55, y + sh * 0.5 - tapeH * 0.5, tapeW, tapeH, 3);
    ctx.fillStyle = `rgba(158, 67, 36, ${0.84 * sealFold})`;
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
};

let currentProgress = 0;

const draw = (rawP) => {
  const p = clamp01(rawP);
  currentProgress = p;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  // Subtle archival light-table hairline mat frame
  const margin = 28;
  ctx.strokeStyle = 'rgba(28, 25, 22, 0.08)';
  ctx.lineWidth = 1;
  ctx.strokeRect(margin, margin, width - margin * 2, height - margin * 2);

  // Compute responsive plate & sleeve dimensions (fills ~62% of viewport height)
  const plateH = Math.min(height * 0.64, width * 0.56);
  const plateW = plateH * 1.18;
  const sleeveW = plateW * 1.07;
  const sleeveH = plateH * 1.07;

  // Motion phases:
  // 0.0 -> 0.78: print slides out to the right while sleeve holds and shifts slightly left
  // 0.78 -> 1.0: print centers cleanly in foreground as naked plate; emptied sleeve curls behind
  const slideOut = smoothstep(0.06, 0.82, p);
  const settlePhase = smoothstep(0.74, 1.0, p);
  const curlAmount = smoothstep(0.45, 1.0, p);

  // Static-cling wobble envelope peaks during extraction (p ~ 0.2..0.75)
  const clingEnv = Math.sin(clamp01((p - 0.05) / 0.78) * Math.PI);
  const clingWave = reduced ? 0 : Math.sin(p * Math.PI * 2 * CLING_CYCLES) * clingEnv;
  const clingPx = clingWave * CLING_AMPLITUDE;
  const clingPull = clingEnv * (10 + Math.abs(clingWave) * 7);

  const centerX = width * 0.5;
  const centerY = height * 0.5;

  // Positions
  const sleeveX = centerX - slideOut * plateW * 0.28 + settlePhase * plateW * 0.09;
  const sleeveY = centerY + settlePhase * plateH * 0.06;
  const sleeveRot = (SLEEVE_CURL_DEG * curlAmount * Math.PI) / 180;

  const printX = centerX + slideOut * plateW * 0.34 - settlePhase * plateW * 0.24;
  const printY = centerY - settlePhase * plateH * 0.04;
  const printRot = ((reduced ? 0 : clingWave * 1.1) + settlePhase * 0.6) * (Math.PI / 180);

  // 1. Draw glassine back sheet
  drawGlassineBack(sleeveX, sleeveY, sleeveW, sleeveH, sleeveRot, curlAmount);

  // 2. If plate is still inside or sliding out (p < 0.82), draw print sandwiched between sleeve back & front.
  // Once fully extracted (p >= 0.82), the naked plate rises cleanly in front of the curled sleeve!
  const plateInFront = p >= 0.82;

  if (!plateInFront) {
    // Draw sharp print first
    drawPrintPlate(printX, printY, plateW, plateH, printRot, clingPx * 0.45, slideOut * 0.5, true);

    // Inside the sleeve bounds, overlay the frosted diffused version of the print + glassine front
    ctx.save();
    ctx.translate(sleeveX, sleeveY);
    ctx.rotate(sleeveRot);
    const sx = -sleeveW / 2;
    const sy = -sleeveH / 2;
    ctx.beginPath();
    ctx.rect(sx, sy, sleeveW, sleeveH);
    ctx.clip();
    ctx.rotate(-sleeveRot);
    ctx.translate(-sleeveX, -sleeveY);

    // Draw blurred print clipped to the glassine sleeve overlap
    ctx.globalAlpha = 0.86;
    drawPrintPlate(printX, printY, plateW, plateH, printRot, clingPx * 0.45, 0, false);
    ctx.globalAlpha = 1;
    ctx.restore();

    // Draw translucent glassine front with creases and fold shadows on top
    drawGlassineFront(sleeveX, sleeveY, sleeveW, sleeveH, sleeveRot, p, clingPull, curlAmount);
  } else {
    // Emptied sleeve sits behind the naked plate
    drawGlassineFront(sleeveX, sleeveY, sleeveW, sleeveH, sleeveRot, p, 0, curlAmount);
    // Naked plate floats cleanly in front with crisp shadow
    drawPrintPlate(printX, printY, plateW, plateH, printRot, 0, 1.0, true);
  }

  // Update editorial ledger readouts
  if (p < 0.16) {
    stateEl.textContent = 'SEALED SLEEVE';
  } else if (p < 0.82) {
    stateEl.textContent = 'HALF EXTRACTED';
  } else {
    stateEl.textContent = 'NAKED PLATE';
  }
  extractEl.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
  clingEl.textContent = `${(Math.abs(clingPx) * 0.35 + clingEnv * 1.4).toFixed(1)} mm`;
  fillEl.style.transform = `scaleX(${p})`;
};

// Scrubbed ScrollTrigger timeline (single timeline spanning 0..1)
const state = { progress: 0 };
const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduced ? 0 : SCRUB,
  },
  onUpdate() {
    draw(timeline.progress());
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

photo.addEventListener('load', () => {
  photoReady = true;
  buildBlurredProxy();
  draw(currentProgress);
});
if (photo.complete && photo.naturalWidth > 0) {
  photoReady = true;
  buildBlurredProxy();
}

window.addEventListener('resize', resize);
resize();
