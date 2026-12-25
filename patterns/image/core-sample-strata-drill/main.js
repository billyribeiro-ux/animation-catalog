import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.65;
const MAX_DEPTH_M = 60.0;
const BAND_COUNT = 6;
const CORE_RADIUS = 38;

const STRATA = [
  { depth: '08 m', name: 'Aeolian Loess', short: 'Loess', color: '#e6caa8' },
  { depth: '19 m', name: 'Ochre Silt', short: 'Ochre Silt', color: '#d58c6c' },
  { depth: '31 m', name: 'Ferric Sand', short: 'Ferric Sand', color: '#bd6949' },
  { depth: '42 m', name: 'Terracotta', short: 'Terracotta', color: '#9c4830' },
  { depth: '52 m', name: 'Umber Clay', short: 'Umber Clay', color: '#5d2b22' },
  { depth: '60 m', name: 'Basalt Shale', short: 'Basalt Shale', color: '#2b1615' },
];

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

const phaseEl = document.querySelector('[data-phase]');
const depthEl = document.querySelector('[data-depth]');
const stratumEl = document.querySelector('[data-stratum]');
const sheenEl = document.querySelector('[data-sheen]');
const fillEl = document.querySelector('[data-fill]');
const hintEl = document.querySelector('[data-hint]');
const stepEls = [...document.querySelectorAll('[data-step]')];

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: reduceMotion ? 1 : 0 };

// Deterministic pseudo-random helper for cuttings & surface micro-grain
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

// Pre-seeded sediment cuttings thrown sideways from the rotary collar
const CUTTINGS = Array.from({ length: 44 }, (_, i) => ({
  side: i % 2 === 0 ? -1 : 1,
  speed: 0.35 + hash(i + 1) * 0.85,
  height: 0.4 + hash(i + 23) * 0.9,
  radius: 1.4 + hash(i + 57) * 2.8,
  phase: hash(i + 91),
  colorIdx: Math.floor(hash(i + 131) * STRATA.length),
}));

const sourceImg = new Image();
sourceImg.src = '/assets/abstract-05.jpg';

// Offscreen cropped texture canvas sized cleanly to the terrain frame
const photoCanvas = document.createElement('canvas');
const photoCtx = photoCanvas.getContext('2d');

let vw = 860;
let vh = 590;
let dpr = 1;

function buildPhotoCache(targetW, targetH) {
  if (!sourceImg.complete || !sourceImg.naturalWidth) return;
  photoCanvas.width = Math.max(1, Math.round(targetW));
  photoCanvas.height = Math.max(1, Math.round(targetH));
  const ir = sourceImg.naturalWidth / sourceImg.naturalHeight;
  const tr = targetW / targetH;
  let sx = 0;
  let sy = 0;
  let sw = sourceImg.naturalWidth;
  let sh = sourceImg.naturalHeight;
  if (ir > tr) {
    sw = sh * tr;
    sx = (sourceImg.naturalWidth - sw) * 0.5;
  } else {
    sh = sw / tr;
    sy = (sourceImg.naturalHeight - sh) * 0.5;
  }
  photoCtx.drawImage(sourceImg, sx, sy, sw, sh, 0, 0, photoCanvas.width, photoCanvas.height);
}

function clamp(v, lo = 0, hi = 1) {
  return Math.min(hi, Math.max(lo, v));
}

function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function resize() {
  const rect = canvas.parentElement.getBoundingClientRect();
  vw = Math.max(320, rect.width);
  vh = Math.max(260, rect.height);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  const frameW = Math.round(vw * 0.56);
  const frameH = Math.round(vh * 0.72);
  buildPhotoCache(frameW, frameH);
  render();
}

function drawRoundedRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawCornerBrackets(x, y, w, h, size, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  // Top-left
  ctx.moveTo(x, y + size);
  ctx.lineTo(x, y);
  ctx.lineTo(x + size, y);
  // Top-right
  ctx.moveTo(x + w - size, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + size);
  // Bottom-left
  ctx.moveTo(x, y + h - size);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x + size, y + h);
  // Bottom-right
  ctx.moveTo(x + w - size, y + h);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w, y + h - size);
  ctx.stroke();
  ctx.restore();
}

function drawDrillBarrel(cx, topY, bottomY, halfW, spinAngle, bitHeat) {
  const h = bottomY - topY;
  if (h < 4) return;

  // Cylindrical brushed steel shaft
  const steelGrad = ctx.createLinearGradient(cx - halfW, 0, cx + halfW, 0);
  steelGrad.addColorStop(0, '#1e1b18');
  steelGrad.addColorStop(0.22, '#696259');
  steelGrad.addColorStop(0.42, '#d6cfc4');
  steelGrad.addColorStop(0.62, '#7d746a');
  steelGrad.addColorStop(0.84, '#2a2521');
  steelGrad.addColorStop(1, '#12100e');

  ctx.save();
  ctx.fillStyle = steelGrad;
  ctx.fillRect(cx - halfW, topY, halfW * 2, h - 18);

  // Clip helical auger flutes inside the shaft
  ctx.beginPath();
  ctx.rect(cx - halfW, topY, halfW * 2, h - 18);
  ctx.clip();

  const pitch = 30;
  const scrollOffset = ((spinAngle / (Math.PI * 2)) * pitch) % pitch;
  for (let y = topY - pitch + scrollOffset; y < bottomY; y += pitch) {
    // Dark recessed helical groove
    ctx.strokeStyle = 'rgba(22, 16, 12, 0.78)';
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.moveTo(cx - halfW - 6, y - 8);
    ctx.bezierCurveTo(cx - halfW * 0.2, y + 6, cx + halfW * 0.2, y + 8, cx + halfW + 6, y + 20);
    ctx.stroke();

    // Terracotta mud residue inside the groove
    ctx.strokeStyle = 'rgba(176, 86, 52, 0.45)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - halfW - 4, y - 5);
    ctx.bezierCurveTo(cx - halfW * 0.2, y + 8, cx + halfW * 0.2, y + 10, cx + halfW + 4, y + 22);
    ctx.stroke();

    // Crisp metallic flute lip highlight
    ctx.strokeStyle = 'rgba(246, 238, 224, 0.58)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx - halfW - 2, y - 11);
    ctx.bezierCurveTo(cx - halfW * 0.2, y + 3, cx + halfW * 0.2, y + 5, cx + halfW + 2, y + 17);
    ctx.stroke();
  }
  ctx.restore();

  // Diamond-matrix annular cutting crown
  const crownTop = bottomY - 22;
  const crownW = halfW + 3.5;
  const crownGrad = ctx.createLinearGradient(cx - crownW, 0, cx + crownW, 0);
  crownGrad.addColorStop(0, '#3a2416');
  crownGrad.addColorStop(0.28, '#c98849');
  crownGrad.addColorStop(0.46, '#f6d69d');
  crownGrad.addColorStop(0.7, '#9c5d2c');
  crownGrad.addColorStop(1, '#261811');

  ctx.save();
  ctx.fillStyle = crownGrad;
  drawRoundedRect(cx - crownW, crownTop, crownW * 2, 16, 2);
  ctx.fill();

  // Serrated carbide teeth along bottom edge
  const teeth = 7;
  const toothW = (crownW * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const tx = cx - crownW + i * toothW;
    ctx.fillStyle = i % 2 === 0 ? '#f0dec4' : '#7a5234';
    ctx.beginPath();
    ctx.moveTo(tx + 1, crownTop + 16);
    ctx.lineTo(tx + toothW * 0.5, bottomY + 1);
    ctx.lineTo(tx + toothW - 1, crownTop + 16);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle amber friction glow on active drilling teeth
  if (bitHeat > 0.02) {
    const glow = ctx.createRadialGradient(cx, bottomY, 4, cx, bottomY, crownW * 1.9);
    glow.addColorStop(0, `rgba(255, 165, 86, ${(0.52 * bitHeat).toFixed(3)})`);
    glow.addColorStop(0.5, `rgba(217, 102, 48, ${(0.22 * bitHeat).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(217, 102, 48, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - crownW * 2.2, bottomY - crownW * 1.4, crownW * 4.4, crownW * 2.6);
  }
  ctx.restore();

  // Upper brass collar chuck
  const chuckY = topY;
  const chuckW = halfW + 7;
  const chuckGrad = ctx.createLinearGradient(cx - chuckW, 0, cx + chuckW, 0);
  chuckGrad.addColorStop(0, '#402c18');
  chuckGrad.addColorStop(0.35, '#d99757');
  chuckGrad.addColorStop(0.55, '#f4d3a4');
  chuckGrad.addColorStop(1, '#302011');
  ctx.fillStyle = chuckGrad;
  drawRoundedRect(cx - chuckW, chuckY - 4, chuckW * 2, 16, 2);
  ctx.fill();
}

function drawExtractedCore(cx, topY, totalH, coreR, photoW, photoH, extractAmt, settleAmt) {
  if (extractAmt <= 0.01) return;

  const bandH = totalH / BAND_COUNT;
  const srcBandH = photoCanvas.height / BAND_COUNT;
  const maxGap = 8.5 * settleAmt;
  const stackSpan = totalH + maxGap * (BAND_COUNT - 1);
  const startY = topY - (stackSpan - totalH) * 0.5;
  const capRy = Math.max(5.5, coreR * 0.24);

  // Drop shadow behind core cylinder
  ctx.save();
  ctx.globalAlpha = extractAmt * 0.65;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
  ctx.beginPath();
  ctx.roundRect(cx - coreR + 8, startY + 12, coreR * 2, stackSpan, coreR * 0.45);
  ctx.fill();
  ctx.restore();

  // Draw bottom-to-top so beveled top faces layer naturally in perspective
  for (let i = BAND_COUNT - 1; i >= 0; i--) {
    const sy = startY + i * (bandH + maxGap);
    const sampleY = i * srcBandH;
    const sampleX = clamp(photoCanvas.width * 0.5 - coreR * 1.15, 0, Math.max(0, photoCanvas.width - coreR * 2.3));
    const sampleW = Math.min(coreR * 2.3, photoCanvas.width);
    const stratum = STRATA[i];

    ctx.save();
    ctx.globalAlpha = extractAmt;

    // Cylindrical body clip
    ctx.beginPath();
    ctx.moveTo(cx - coreR, sy);
    ctx.lineTo(cx - coreR, sy + bandH);
    ctx.ellipse(cx, sy + bandH, coreR, capRy, 0, Math.PI, 0, true);
    ctx.lineTo(cx + coreR, sy);
    ctx.ellipse(cx, sy, coreR, capRy, 0, 0, Math.PI, true);
    ctx.closePath();

    ctx.save();
    ctx.clip();

    // Photographic stratum slice
    if (photoCanvas.width > 0 && photoCanvas.height > 0) {
      ctx.drawImage(
        photoCanvas,
        sampleX,
        sampleY,
        sampleW,
        srcBandH,
        cx - coreR,
        sy - capRy,
        coreR * 2,
        bandH + capRy * 2,
      );
    } else {
      ctx.fillStyle = stratum.color;
      ctx.fillRect(cx - coreR, sy - capRy, coreR * 2, bandH + capRy * 2);
    }

    // 3D cylindrical wrap lighting & wet clay sheen
    const cylGrad = ctx.createLinearGradient(cx - coreR, 0, cx + coreR, 0);
    cylGrad.addColorStop(0, 'rgba(10, 6, 4, 0.72)');
    cylGrad.addColorStop(0.18, 'rgba(20, 10, 6, 0.16)');
    cylGrad.addColorStop(0.32, 'rgba(255, 244, 224, 0.34)');
    cylGrad.addColorStop(0.39, 'rgba(255, 246, 232, 0.10)');
    cylGrad.addColorStop(0.65, 'rgba(14, 8, 5, 0.22)');
    cylGrad.addColorStop(0.88, 'rgba(8, 5, 4, 0.62)');
    cylGrad.addColorStop(1, 'rgba(5, 3, 2, 0.85)');
    ctx.fillStyle = cylGrad;
    ctx.fillRect(cx - coreR, sy - capRy, coreR * 2, bandH + capRy * 2);

    // Extra crisp glossy wet specular streak
    const sheenGrad = ctx.createLinearGradient(cx - coreR * 0.44, 0, cx - coreR * 0.22, 0);
    sheenGrad.addColorStop(0, 'rgba(255, 246, 230, 0)');
    sheenGrad.addColorStop(0.45, `rgba(255, 250, 238, ${(0.42 * extractAmt).toFixed(3)})`);
    sheenGrad.addColorStop(1, 'rgba(255, 246, 230, 0)');
    ctx.fillStyle = sheenGrad;
    ctx.fillRect(cx - coreR * 0.48, sy - capRy, coreR * 0.32, bandH + capRy * 2);

    // Wet dark bottom rim shadowing
    const rimGrad = ctx.createLinearGradient(0, sy + bandH - 12, 0, sy + bandH + capRy);
    rimGrad.addColorStop(0, 'rgba(0,0,0,0)');
    rimGrad.addColorStop(1, 'rgba(0,0,0,0.52)');
    ctx.fillStyle = rimGrad;
    ctx.fillRect(cx - coreR, sy + bandH - 12, coreR * 2, capRy + 12);

    ctx.restore();

    // Subtle hairline outline around bottom arc
    ctx.strokeStyle = 'rgba(255, 236, 212, 0.22)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(cx, sy + bandH, coreR, capRy, 0, 0, Math.PI, false);
    ctx.stroke();

    // Beveled wet-clay top cut face visible as segments separate
    const topFaceGrad = ctx.createLinearGradient(cx - coreR, sy - capRy, cx + coreR, sy + capRy);
    topFaceGrad.addColorStop(0, '#1e130f');
    topFaceGrad.addColorStop(0.35, stratum.color);
    topFaceGrad.addColorStop(0.65, '#f2d9b8');
    topFaceGrad.addColorStop(1, '#261712');

    ctx.fillStyle = topFaceGrad;
    ctx.globalAlpha = extractAmt * (i === 0 ? 0.96 : 0.45 + 0.55 * settleAmt);
    ctx.beginPath();
    ctx.ellipse(cx, sy, coreR, capRy, 0, 0, Math.PI * 2);
    ctx.fill();

    // Specular ring glint on wet cut bevel
    ctx.strokeStyle = 'rgba(255, 245, 226, 0.48)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(cx, sy, coreR - 0.5, capRy - 0.4, 0, Math.PI * 1.05, Math.PI * 1.9);
    ctx.stroke();

    ctx.restore();
  }
}

function updateUI(p) {
  fillEl.style.width = `${(p * 100).toFixed(1)}%`;

  let phase = 'Intact Ground';
  let activeStep = 0;
  let sheen = 'Unbroken';
  let depthFrac = 0;

  if (p < 0.08) {
    phase = 'Intact Ground';
    activeStep = 0;
    depthFrac = 0;
    sheen = 'Unbroken';
  } else if (p < 0.56) {
    phase = 'Rotary Drilling';
    activeStep = 1;
    depthFrac = smooth(0.05, 0.54, p) * 0.92;
    sheen = 'Wet Clay Sheen';
  } else if (p < 0.86) {
    phase = 'Core Extraction';
    activeStep = 1;
    depthFrac = lerp(0.92, 0.0, smooth(0.56, 0.84, p));
    sheen = 'Exposed Walls';
  } else {
    phase = 'Extracted Core';
    activeStep = 2;
    depthFrac = 0;
    sheen = 'Logged & Sealed';
  }

  const maxReachedM = (p >= 0.56 ? 1.0 : depthFrac) * MAX_DEPTH_M;
  const shownDepthM = p >= 0.86 ? MAX_DEPTH_M : depthFrac * MAX_DEPTH_M;

  phaseEl.textContent = phase;
  depthEl.textContent = p >= 0.86 ? `60.0 m Log` : `${shownDepthM.toFixed(1)} m`;
  sheenEl.textContent = sheen;

  const stratumIdx = clamp(Math.floor((maxReachedM / MAX_DEPTH_M) * (STRATA.length - 0.01)), 0, STRATA.length - 1);
  stratumEl.textContent = p < 0.06 ? 'Datum Surface' : p >= 0.86 ? '6 Strata Bands' : STRATA[stratumIdx].name;

  stepEls.forEach((el, idx) => el.classList.toggle('is-active', idx === activeStep));
  hintEl.style.opacity = p > 0.92 ? '0' : '0.48';
}

function render() {
  const p = clamp(proxy.p, 0, 1);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, vw, vh);

  // Geometry coordinates inside the specimen canvas
  const rulerW = 54;
  const frameX = rulerW + 10;
  const frameY = Math.round(vh * 0.16);
  const frameW = Math.round(vw * 0.56);
  const frameH = Math.round(vh * 0.72);
  const boreCx = frameX + frameW * 0.5;
  const boreHalfW = Math.min(34, frameW * 0.072);

  const cradleCx = frameX + frameW + Math.round(vw * 0.125);
  const labelX = cradleCx + CORE_RADIUS + 20;

  // Timeline segments
  const drillDown = smooth(0.02, 0.54, p);
  const pullUp = smooth(0.56, 0.84, p);
  const holeDepthFrac = p < 0.56 ? drillDown * 0.96 : 0.96;
  const bitBottomY =
    p < 0.56
      ? lerp(frameY - 12, frameY + frameH * 0.96, drillDown)
      : lerp(frameY + frameH * 0.96, frameY - 26, pullUp);
  const spinAngle = p * Math.PI * 22;
  const bitActive = p > 0.04 && p < 0.58 ? Math.sin(clamp((p - 0.04) / 0.54) * Math.PI) : 0;

  const extractProgress = smooth(0.60, 0.88, p);
  const coreSettle = smooth(0.82, 0.98, p);
  const coreCx = lerp(boreCx, cradleCx, smooth(0.62, 0.88, p));
  const coreTopY = lerp(frameY + 18, frameY + 34, smooth(0.62, 0.92, p));
  const coreH = frameH - 68;

  // Top surface datum hairline across the canvas
  ctx.save();
  ctx.strokeStyle = 'rgba(217, 151, 87, 0.36)';
  ctx.setLineDash([4, 5]);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(frameX - 16, frameY);
  ctx.lineTo(cradleCx + CORE_RADIUS + 18, frameY);
  ctx.stroke();
  ctx.restore();

  // Specimen photograph frame shadow
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(frameX + 8, frameY + 12, frameW, frameH);
  ctx.restore();

  // Draw geological photograph inside frame
  ctx.save();
  ctx.beginPath();
  ctx.rect(frameX, frameY, frameW, frameH);
  ctx.clip();

  if (photoCanvas.width > 0 && photoCanvas.height > 0) {
    ctx.drawImage(photoCanvas, frameX, frameY, frameW, frameH);
  } else {
    const grad = ctx.createLinearGradient(0, frameY, 0, frameY + frameH);
    grad.addColorStop(0, '#e6caa8');
    grad.addColorStop(0.45, '#bd6949');
    grad.addColorStop(1, '#2b1615');
    ctx.fillStyle = grad;
    ctx.fillRect(frameX, frameY, frameW, frameH);
  }

  // Subtle horizontal stratum guide hairlines over terrain
  ctx.strokeStyle = 'rgba(243, 236, 224, 0.14)';
  ctx.lineWidth = 0.75;
  for (let i = 1; i < BAND_COUNT; i++) {
    const ly = frameY + (frameH / BAND_COUNT) * i;
    ctx.beginPath();
    ctx.moveTo(frameX, ly);
    ctx.lineTo(frameX + frameW, ly);
    ctx.stroke();
  }

  // Carved borehole slot + glossy wet-clay cut walls
  if (holeDepthFrac > 0.005) {
    const holeH = frameH * holeDepthFrac;
    const leftX = boreCx - boreHalfW;
    const rightX = boreCx + boreHalfW;

    // Damp saturated margin darkening along outer cut edges
    const leftMargin = ctx.createLinearGradient(leftX - 18, 0, leftX, 0);
    leftMargin.addColorStop(0, 'rgba(18, 9, 6, 0)');
    leftMargin.addColorStop(1, 'rgba(18, 9, 6, 0.62)');
    ctx.fillStyle = leftMargin;
    ctx.fillRect(leftX - 18, frameY, 18, holeH + 4);

    const rightMargin = ctx.createLinearGradient(rightX, 0, rightX + 18, 0);
    rightMargin.addColorStop(0, 'rgba(18, 9, 6, 0.62)');
    rightMargin.addColorStop(1, 'rgba(18, 9, 6, 0)');
    ctx.fillStyle = rightMargin;
    ctx.fillRect(rightX, frameY, 18, holeH + 4);

    // Deep dark excavated cylinder cavity
    const cavGrad = ctx.createLinearGradient(leftX, 0, rightX, 0);
    cavGrad.addColorStop(0, '#0d0705');
    cavGrad.addColorStop(0.2, '#1f120c');
    cavGrad.addColorStop(0.5, '#0b0706');
    cavGrad.addColorStop(0.8, '#21130d');
    cavGrad.addColorStop(1, '#090504');
    ctx.fillStyle = cavGrad;
    ctx.fillRect(leftX, frameY, boreHalfW * 2, holeH);

    // Curved bottom seat of borehole
    ctx.beginPath();
    ctx.ellipse(boreCx, frameY + holeH, boreHalfW, 8, 0, 0, Math.PI, false);
    ctx.fill();

    // Subtle horizontal strata striations visible inside empty wet bore wall
    for (let i = 0; i < BAND_COUNT; i++) {
      const sy = frameY + (frameH / BAND_COUNT) * i;
      if (sy > frameY + holeH) break;
      const sh = Math.min(frameH / BAND_COUNT, frameY + holeH - sy);
      ctx.fillStyle = STRATA[i].color;
      ctx.globalAlpha = 0.24;
      ctx.fillRect(leftX + 1, sy, 8, sh);
      ctx.fillRect(rightX - 9, sy, 8, sh);
    }
    ctx.globalAlpha = 1;

    // Wet clay specular sheen streaks along both freshly sliced vertical faces
    const leftSheen = ctx.createLinearGradient(leftX - 2, 0, leftX + 7, 0);
    leftSheen.addColorStop(0, 'rgba(255, 224, 190, 0.05)');
    leftSheen.addColorStop(0.45, 'rgba(255, 236, 210, 0.72)');
    leftSheen.addColorStop(0.7, 'rgba(217, 151, 87, 0.28)');
    leftSheen.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = leftSheen;
    ctx.fillRect(leftX - 2, frameY, 9, holeH);

    const rightSheen = ctx.createLinearGradient(rightX - 7, 0, rightX + 2, 0);
    rightSheen.addColorStop(0, 'rgba(0,0,0,0)');
    rightSheen.addColorStop(0.32, 'rgba(217, 151, 87, 0.24)');
    rightSheen.addColorStop(0.58, 'rgba(255, 234, 206, 0.56)');
    rightSheen.addColorStop(1, 'rgba(255, 220, 180, 0.04)');
    ctx.fillStyle = rightSheen;
    ctx.fillRect(rightX - 7, frameY, 9, holeH);
  }

  // Subtle brass frame inset border
  ctx.strokeStyle = 'rgba(243, 236, 224, 0.24)';
  ctx.lineWidth = 1;
  ctx.strokeRect(frameX + 0.5, frameY + 0.5, frameW - 1, frameH - 1);

  // If drill is inside the hole, draw it clipped to the upper viewport down into the bore
  ctx.restore();

  // Survey frame corner brackets
  drawCornerBrackets(frameX - 4, frameY - 4, frameW + 8, frameH + 8, 12, 'rgba(217, 151, 87, 0.72)');

  // Plumb guide line when ground is intact
  if (p < 0.08) {
    ctx.save();
    ctx.globalAlpha = 1 - smooth(0.03, 0.08, p);
    ctx.strokeStyle = 'rgba(255, 232, 198, 0.48)';
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(boreCx, frameY);
    ctx.lineTo(boreCx, frameY + frameH);
    ctx.stroke();
    ctx.restore();
  }

  // Left vertical depth ruler (0m - 60m)
  ctx.save();
  ctx.font = '500 10px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= 4; i++) {
    const frac = i / 4;
    const ry = frameY + frac * frameH;
    ctx.strokeStyle = 'rgba(243, 236, 224, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(frameX - 10, ry);
    ctx.lineTo(frameX - 2, ry);
    ctx.stroke();

    ctx.fillStyle = 'rgba(243, 236, 224, 0.56)';
    ctx.fillText(`${Math.round(frac * MAX_DEPTH_M)}m`, frameX - 14, ry);
  }

  // Depth marker triangle tracking active bit depth
  const markerY = clamp(bitBottomY, frameY, frameY + frameH);
  ctx.fillStyle = '#d99757';
  ctx.beginPath();
  ctx.moveTo(frameX - 1, markerY);
  ctx.lineTo(frameX - 9, markerY - 4.5);
  ctx.lineTo(frameX - 9, markerY + 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Top surface label
  ctx.save();
  ctx.font = '600 9.5px "Inter Var", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(217, 151, 87, 0.85)';
  ctx.textAlign = 'left';
  ctx.fillText('DATUM · 0.0 m', frameX, frameY - 12);
  ctx.restore();

  // Overhead derrick rail bar
  ctx.save();
  const rigTopY = 26;
  ctx.fillStyle = 'rgba(42, 36, 32, 0.92)';
  ctx.fillRect(boreCx - 64, rigTopY, 128, 7);
  ctx.strokeStyle = 'rgba(217, 151, 87, 0.45)';
  ctx.lineWidth = 1;
  ctx.strokeRect(boreCx - 64, rigTopY, 128, 7);
  ctx.restore();

  // Rotary drill barrel (always drawn from rig down to bitBottomY)
  const drillTopY = Math.max(rigTopY + 7, bitBottomY - frameH * 0.96);
  const shaftHalfW = boreHalfW - 4.5;
  drawDrillBarrel(boreCx, rigTopY + 7, Math.max(rigTopY + 34, bitBottomY), shaftHalfW, spinAngle, bitActive);

  // Surface collar cuttings spray while actively drilling
  if (bitActive > 0.05) {
    ctx.save();
    for (const c of CUTTINGS) {
      const cycle = (p * 14 + c.phase) % 1;
      const spreadX = c.side * (boreHalfW + cycle * 66 * c.speed);
      const liftY = -Math.sin(cycle * Math.PI) * 34 * c.height + cycle * 12;
      ctx.globalAlpha = (1 - cycle) * bitActive * 0.85;
      ctx.fillStyle = STRATA[c.colorIdx].color;
      ctx.beginPath();
      ctx.arc(boreCx + spreadX, frameY + liftY, c.radius * (1 - cycle * 0.35), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Right-hand machined specimen cradle (always subtly present for compositional balance)
  const cradleTopY = frameY + 6;
  const cradleH = frameH - 12;
  ctx.save();
  ctx.strokeStyle = extractProgress > 0.2 ? 'rgba(217, 151, 87, 0.48)' : 'rgba(243, 236, 224, 0.14)';
  ctx.lineWidth = 1;
  ctx.fillStyle = 'rgba(22, 19, 17, 0.72)';
  drawRoundedRect(cradleCx - CORE_RADIUS - 14, cradleTopY, (CORE_RADIUS + 14) * 2, cradleH, 6);
  ctx.fill();
  ctx.stroke();

  // Cradle vertical axis centerline
  ctx.strokeStyle = 'rgba(243, 236, 224, 0.08)';
  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  ctx.moveTo(cradleCx, cradleTopY + 12);
  ctx.lineTo(cradleCx, cradleTopY + cradleH - 12);
  ctx.stroke();
  ctx.setLineDash([]);

  // Cradle header label
  ctx.font = '600 9.5px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = extractProgress > 0.4 ? 'rgba(217, 151, 87, 0.92)' : 'rgba(243, 236, 224, 0.38)';
  ctx.fillText(extractProgress > 0.4 ? 'CORE LOG' : 'CRADLE', cradleCx, frameY - 12);

  if (extractProgress < 0.25) {
    ctx.globalAlpha = 1 - extractProgress * 4;
    ctx.font = '500 9px "Inter Var", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(243, 236, 224, 0.32)';
    ctx.fillText('EMPTY', cradleCx, cradleTopY + cradleH * 0.5 - 6);
    ctx.fillText('HOLDER', cradleCx, cradleTopY + cradleH * 0.5 + 8);
  }
  ctx.restore();

  // Extracted banded core cylinder moving from bore into cradle
  drawExtractedCore(coreCx, coreTopY, coreH, CORE_RADIUS, frameW, frameH, extractProgress, coreSettle);

  // Stratum leader callouts beside the extracted core column
  if (coreSettle > 0.05) {
    const bandH = coreH / BAND_COUNT;
    const maxGap = 8.5 * coreSettle;
    const stackSpan = coreH + maxGap * (BAND_COUNT - 1);
    const startY = coreTopY - (stackSpan - coreH) * 0.5;

    ctx.save();
    ctx.globalAlpha = coreSettle;
    for (let i = 0; i < BAND_COUNT; i++) {
      const cy = startY + i * (bandH + maxGap) + bandH * 0.5;
      const st = STRATA[i];

      ctx.strokeStyle = 'rgba(217, 151, 87, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cradleCx + CORE_RADIUS + 4, cy);
      ctx.lineTo(labelX - 5, cy);
      ctx.stroke();

      ctx.fillStyle = st.color;
      ctx.beginPath();
      ctx.arc(cradleCx + CORE_RADIUS + 4, cy, 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.font = '600 9px "Inter Var", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(217, 151, 87, 0.88)';
      ctx.fillText(st.depth, labelX, cy - 5);

      ctx.font = '500 10.5px "Inter Var", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(243, 236, 224, 0.9)';
      ctx.fillText(st.short, labelX, cy + 8);
    }
    ctx.restore();
  }

  // Borehole collar steel sleeve ring at ground level (drawn last so it hugs drill shaft cleanly)
  ctx.save();
  ctx.fillStyle = '#2d2620';
  ctx.strokeStyle = '#d99757';
  ctx.lineWidth = 1.25;
  drawRoundedRect(boreCx - boreHalfW - 8, frameY - 4, (boreHalfW + 8) * 2, 8, 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  updateUI(p);
}

sourceImg.addEventListener('load', () => {
  resize();
});

window.addEventListener('resize', resize);
resize();

if (!reduceMotion) {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: render,
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
}
