import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const canvas = document.getElementById('stereo-canvas');
const ctx = canvas.getContext('2d');
const stageLabelEl = document.getElementById('stage-label');
const disparityEl = document.getElementById('disparity-val');
const brassFillEl = document.getElementById('brass-fill');
const hoodStatusEl = document.getElementById('hood-status');
const focusValEl = document.getElementById('focus-val');
const bottomStateEl = document.getElementById('bottom-state');

const CONFIG = {
  scrub: 0.6,
  maxDpr: 1.5,
  maxParallax: 26,
  layerCount: 6,
};

let width = 1280;
let height = 720;
let dpr = 1;
let progress = 0;

// Quantized depth-layer offscreen canvases for crisp parallax relief
const LAYER_W = 640;
const LAYER_H = 400;
let layers = [];
let woodCanvas = null;
let cardTexture = null;
let imagesReady = false;

const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function buildWoodTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, '#2b180c');
  grad.addColorStop(0.28, '#462a17');
  grad.addColorStop(0.55, '#331d0f');
  grad.addColorStop(0.82, '#4d2e19');
  grad.addColorStop(1, '#26150b');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);

  // Fine walnut grain curves
  for (let i = 0; i < 190; i++) {
    const xBase = (i / 190) * 512;
    const amp = 3 + Math.sin(i * 1.7) * 5;
    const freq = 0.011 + (i % 7) * 0.002;
    const alpha = 0.06 + (i % 5) * 0.025;
    g.strokeStyle = i % 3 === 0 ? `rgba(218, 168, 110, ${alpha * 0.45})` : `rgba(14, 7, 3, ${alpha})`;
    g.lineWidth = i % 4 === 0 ? 1.8 : 0.9;
    g.beginPath();
    for (let y = 0; y <= 512; y += 16) {
      const x = xBase + Math.sin(y * freq + i * 0.43) * amp + Math.sin(y * 0.029 - i) * 2;
      if (y === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  return c;
}

function buildCardGrain() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#eee3cc';
  g.fillRect(0, 0, 256, 256);
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 2400; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const a = rand() * 0.08;
    g.fillStyle = rand() > 0.45 ? `rgba(92, 68, 42, ${a})` : `rgba(255, 250, 240, ${a * 1.4})`;
    g.fillRect(x, y, 1 + rand() * 1.5, 1);
  }
  return c;
}

function buildDepthLayers(colorImg, depthImg) {
  const colorC = document.createElement('canvas');
  colorC.width = LAYER_W;
  colorC.height = LAYER_H;
  const cg = colorC.getContext('2d');
  cg.drawImage(colorImg, 0, 0, LAYER_W, LAYER_H);
  const colorData = cg.getImageData(0, 0, LAYER_W, LAYER_H).data;

  const depthC = document.createElement('canvas');
  depthC.width = LAYER_W;
  depthC.height = LAYER_H;
  const dg = depthC.getContext('2d');
  dg.drawImage(depthImg, 0, 0, LAYER_W, LAYER_H);
  const depthData = dg.getImageData(0, 0, LAYER_W, LAYER_H).data;

  // Thresholds tuned to depth-map.jpg (sky ~25, sun ~40, ridges ~55, 95, 140, 175, 225)
  const ranges = [
    { min: 0, max: 52, depth: 0.0 },     // Sky & sun (farthest)
    { min: 52, max: 88, depth: 0.2 },    // Distant pale ridge
    { min: 86, max: 125, depth: 0.42 },  // Back violet ridge
    { min: 122, max: 162, depth: 0.64 }, // Mid purple ridge
    { min: 158, max: 202, depth: 0.84 }, // Near dark-violet ridge
    { min: 196, max: 256, depth: 1.0 },  // Foreground ridge
  ];

  // Slightly dilated horizontal/vertical bleed prevents parallax gap seams
  const out = ranges.map((r, idx) => {
    const lc = document.createElement('canvas');
    lc.width = LAYER_W;
    lc.height = LAYER_H;
    const lg = lc.getContext('2d');
    const imgData = lg.createImageData(LAYER_W, LAYER_H);
    const d = imgData.data;

    for (let y = 0; y < LAYER_H; y++) {
      for (let x = 0; x < LAYER_W; x++) {
        const i = (y * LAYER_W + x) * 4;
        const dv = depthData[i];
        // Make lower layer extend slightly beneath higher layer to hide parallax gaps
        let alpha = 0;
        if (idx === 0) {
          alpha = 255;
        } else if (dv >= r.min) {
          alpha = 255;
        }
        if (alpha > 0) {
          // Slight warm archival grading
          const sepiaShift = idx === 0 ? 0.08 : 0.05;
          d[i] = Math.min(255, colorData[i] * (1 + sepiaShift * 0.4));
          d[i + 1] = Math.min(255, colorData[i + 1] * (1 - sepiaShift * 0.1));
          d[i + 2] = Math.min(255, colorData[i + 2] * (1 - sepiaShift * 0.65));
          d[i + 3] = 255;
        }
      }
    }
    lg.putImageData(imgData, 0, 0);
    return { canvas: lc, depth: r.depth, index: idx };
  });

  // Also keep a crisp flat base print for Twin Print look
  return out;
}

function roundedRect(c, x, y, w, h, r) {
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
}

function archedWindowPath(c, x, y, w, h, archH) {
  c.beginPath();
  c.moveTo(x, y + h);
  c.lineTo(x, y + archH);
  c.quadraticCurveTo(x + w * 0.5, y - archH * 0.42, x + w, y + archH);
  c.lineTo(x + w, y + h);
  c.closePath();
}

function drawLayeredScene(x, y, w, h, shiftX, depthStrength, liftScale, hazeStrength, eyeBias = 0) {
  if (!layers.length) return;
  const maxS = Math.max(w / LAYER_W, h / LAYER_H);
  const baseW = LAYER_W * maxS;
  const baseH = LAYER_H * maxS;

  for (let i = 0; i < layers.length; i++) {
    const layer = layers[i];
    const relDepth = layer.depth - 0.18;
    const scale = 1.04 + relDepth * liftScale * depthStrength;
    const dw = baseW * scale;
    const dh = baseH * scale;

    // Binocular shift + subtle vertical lift of foreground planes
    const ox = (relDepth * shiftX + eyeBias * relDepth * 9) * (w / 320);
    const oy = relDepth * depthStrength * (h * 0.055);
    const dx = x + (w - dw) * 0.5 + ox;
    const dy = y + (h - dh) * 0.5 + oy;

    // Real diorama drop shadow between depth strata once fused
    if (i > 0 && depthStrength > 0.08) {
      ctx.save();
      ctx.shadowColor = `rgba(12, 8, 18, ${0.42 * depthStrength})`;
      ctx.shadowBlur = 10 + i * 3.5 * depthStrength;
      ctx.shadowOffsetY = -4 * depthStrength;
      ctx.drawImage(layer.canvas, dx, dy, dw, dh);
      ctx.restore();
    } else {
      ctx.drawImage(layer.canvas, dx, dy, dw, dh);
    }

    // Soft atmospheric golden-peach depth haze between mountain strata
    if (hazeStrength > 0.02 && i > 0 && i < layers.length - 1) {
      const hazeGrad = ctx.createLinearGradient(0, y + h * 0.3, 0, y + h);
      const hazeAlpha = hazeStrength * (0.14 - i * 0.02);
      hazeGrad.addColorStop(0, `rgba(255, 212, 168, ${hazeAlpha})`);
      hazeGrad.addColorStop(0.65, `rgba(232, 178, 146, ${hazeAlpha * 0.55})`);
      hazeGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = hazeGrad;
      ctx.fillRect(x, y, w, h);
    }
  }
}

function drawBrassRivet(cx, cy, r) {
  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
  g.addColorStop(0, '#f4dda0');
  g.addColorStop(0.45, '#c49642');
  g.addColorStop(1, '#583f15');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 10, 4, 0.55)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
}

function drawBrassEyepiece(cx, cy, outerR, lensR, highlightAlpha) {
  // Outer brass bezel
  const bezel = ctx.createRadialGradient(
    cx - outerR * 0.28,
    cy - outerR * 0.32,
    outerR * 0.25,
    cx,
    cy,
    outerR
  );
  bezel.addColorStop(0, '#f2da9a');
  bezel.addColorStop(0.35, '#c79c4b');
  bezel.addColorStop(0.75, '#7c5a20');
  bezel.addColorStop(1, '#3b290c');
  ctx.fillStyle = bezel;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.fill();

  // Inner dark ring
  ctx.fillStyle = '#18100a';
  ctx.beginPath();
  ctx.arc(cx, cy, lensR + 4, 0, Math.PI * 2);
  ctx.fill();

  // Subtle brass chamfer
  ctx.strokeStyle = 'rgba(235, 200, 120, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, lensR + 2, 0, Math.PI * 2);
  ctx.stroke();

  // Curved optical glass glint
  const glass = ctx.createRadialGradient(
    cx - lensR * 0.32,
    cy - lensR * 0.34,
    lensR * 0.1,
    cx,
    cy,
    lensR
  );
  glass.addColorStop(0, `rgba(255, 244, 214, ${0.22 * highlightAlpha})`);
  glass.addColorStop(0.55, `rgba(170, 200, 210, ${0.07 * highlightAlpha})`);
  glass.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.arc(cx, cy, lensR, 0, Math.PI * 2);
  ctx.fill();
}

function drawWalnutHood(cx, topY, hoodW, hoodH, openAmount, fusedAmount) {
  ctx.save();

  // Outer drop shadow cast by hood onto card
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 18;

  // Sculpted binocular walnut hood silhouette (curved top arch, flared cheek wings)
  const curveDepth = 26;
  const wing = lerp(18, 34, openAmount);
  const archDip = 12;

  ctx.beginPath();
  ctx.moveTo(cx - hoodW * 0.5, topY + curveDepth);
  ctx.quadraticCurveTo(cx - hoodW * 0.25, topY - 12, cx, topY + archDip);
  ctx.quadraticCurveTo(cx + hoodW * 0.25, topY - 12, cx + hoodW * 0.5, topY + curveDepth);
  ctx.lineTo(cx + hoodW * 0.5 + wing, topY + hoodH - 18);
  ctx.quadraticCurveTo(
    cx + hoodW * 0.5 + wing,
    topY + hoodH + 8,
    cx + hoodW * 0.5 - 24,
    topY + hoodH + 6
  );
  // Subtle lower bridge indentation mimicking carved wooden hood
  ctx.quadraticCurveTo(cx, topY + hoodH - 18 + fusedAmount * 6, cx - hoodW * 0.5 + 24, topY + hoodH + 6);
  ctx.quadraticCurveTo(
    cx - hoodW * 0.5 - wing,
    topY + hoodH + 8,
    cx - hoodW * 0.5 - wing,
    topY + hoodH - 18
  );
  ctx.closePath();

  // Clip walnut grain inside hood shape
  ctx.save();
  ctx.clip();
  ctx.shadowColor = 'transparent';
  if (woodCanvas) {
    ctx.drawImage(woodCanvas, cx - hoodW * 0.62, topY - 30, hoodW * 1.24, hoodH + 60);
  } else {
    ctx.fillStyle = '#3c2313';
    ctx.fillRect(cx - hoodW * 0.65, topY - 30, hoodW * 1.3, hoodH + 60);
  }

  // Sculpted cylindrical shading over walnut hood
  const shade = ctx.createLinearGradient(cx - hoodW * 0.55, 0, cx + hoodW * 0.55, 0);
  shade.addColorStop(0, 'rgba(8, 4, 2, 0.72)');
  shade.addColorStop(0.22, 'rgba(135, 86, 48, 0.14)');
  shade.addColorStop(0.5, 'rgba(15, 8, 4, 0.28)');
  shade.addColorStop(0.78, 'rgba(152, 98, 56, 0.18)');
  shade.addColorStop(1, 'rgba(8, 4, 2, 0.74)');
  ctx.fillStyle = shade;
  ctx.fillRect(cx - hoodW * 0.65, topY - 30, hoodW * 1.3, hoodH + 60);

  // Top warm specular sheen
  const topSheen = ctx.createLinearGradient(0, topY, 0, topY + hoodH);
  topSheen.addColorStop(0, 'rgba(255, 222, 175, 0.22)');
  topSheen.addColorStop(0.25, 'rgba(255, 222, 175, 0.04)');
  topSheen.addColorStop(0.88, 'rgba(0, 0, 0, 0.4)');
  topSheen.addColorStop(1, 'rgba(0, 0, 0, 0.7)');
  ctx.fillStyle = topSheen;
  ctx.fillRect(cx - hoodW * 0.65, topY - 30, hoodW * 1.3, hoodH + 60);
  ctx.restore();

  // Polished brass perimeter rim around the hood
  ctx.shadowColor = 'transparent';
  const rimGrad = ctx.createLinearGradient(cx - hoodW * 0.5, topY, cx + hoodW * 0.5, topY + hoodH);
  rimGrad.addColorStop(0, '#a88138');
  rimGrad.addColorStop(0.28, '#f0d797');
  rimGrad.addColorStop(0.55, '#8c6726');
  rimGrad.addColorStop(0.8, '#e8cb86');
  rimGrad.addColorStop(1, '#6f501b');
  ctx.strokeStyle = rimGrad;
  ctx.lineWidth = 4;
  ctx.stroke();

  // Inner velvet shadow line
  ctx.strokeStyle = 'rgba(18, 10, 6, 0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Central riveted brass nose-bridge plate
  const plateW = 86;
  const plateH = Math.min(46, hoodH * 0.48);
  const plateX = cx - plateW * 0.5;
  const plateY = topY + hoodH * 0.5 - plateH * 0.5;
  if (plateH > 20) {
    roundedRect(ctx, plateX, plateY, plateW, plateH, 6);
    const pGrad = ctx.createLinearGradient(plateX, plateY, plateX, plateY + plateH);
    pGrad.addColorStop(0, '#edd492');
    pGrad.addColorStop(0.5, '#b6893a');
    pGrad.addColorStop(1, '#6f4e19');
    ctx.fillStyle = pGrad;
    ctx.fill();
    ctx.strokeStyle = '#33210b';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    drawBrassRivetsOnPlate(plateX, plateY, plateW, plateH);

    // Engraved maker text
    ctx.fillStyle = '#2d1c08';
    ctx.font = '600 9px "Inter Var", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('HOLMES · 1861', cx, plateY + plateH * 0.5);
  }

  // Side corner rivets
  drawBrassRivet(cx - hoodW * 0.43, topY + hoodH - 12, 4.5);
  drawBrassRivet(cx + hoodW * 0.43, topY + hoodH - 12, 4.5);
  drawBrassRivet(cx - hoodW * 0.43, topY + 34, 4);
  drawBrassRivet(cx + hoodW * 0.43, topY + 34, 4);

  // Twin brass optical eyepieces positioned symmetrically along the hood front
  const eyeOffset = lerp(hoodW * 0.255, hoodW * 0.235, fusedAmount);
  const eyeY = topY + hoodH * 0.52;
  const eyeOuter = lerp(26, 30, fusedAmount);
  drawBrassEyepiece(cx - eyeOffset, eyeY, eyeOuter, eyeOuter - 8, 1);
  drawBrassEyepiece(cx + eyeOffset, eyeY, eyeOuter, eyeOuter - 8, 1);

  ctx.restore();
}

function drawBrassRivetsOnPlate(px, py, pw, ph) {
  drawBrassRivet(px + 8, py + 8, 2.3);
  drawBrassRivet(px + pw - 8, py + 8, 2.3);
  drawBrassRivet(px + 8, py + ph - 8, 2.3);
  drawBrassRivet(px + pw - 8, py + ph - 8, 2.3);
}

function drawBrassFocusTrack(cx, y, trackW, t) {
  const half = trackW * 0.5;
  ctx.save();
  // Ruled mahogany rail beneath the card
  roundedRect(ctx, cx - half - 14, y - 8, trackW + 28, 16, 4);
  const railGrad = ctx.createLinearGradient(0, y - 8, 0, y + 8);
  railGrad.addColorStop(0, '#5a3821');
  railGrad.addColorStop(0.5, '#2b190d');
  railGrad.addColorStop(1, '#1a0e07');
  ctx.fillStyle = railGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(212, 173, 99, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Inlaid brass scale strip
  ctx.fillStyle = '#b4893c';
  ctx.fillRect(cx - half, y - 1.5, trackW, 3);

  // Graduated focal tick marks
  ctx.strokeStyle = 'rgba(244, 218, 152, 0.65)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 16; i++) {
    const tx = cx - half + (i / 16) * trackW;
    const th = i % 4 === 0 ? 7 : 3.5;
    ctx.beginPath();
    ctx.moveTo(tx, y - 10 - th);
    ctx.lineTo(tx, y - 10);
    ctx.stroke();
  }

  // Sliding brass carrier thumbscrew
  const knobX = cx - half + lerp(0.12, 0.88, t) * trackW;
  ctx.fillStyle = '#0e0804';
  ctx.beginPath();
  ctx.arc(knobX, y + 2, 11, 0, Math.PI * 2);
  ctx.fill();

  const knob = ctx.createRadialGradient(knobX - 3, y - 3, 2, knobX, y, 10.5);
  knob.addColorStop(0, '#f7e4aa');
  knob.addColorStop(0.45, '#c99b44');
  knob.addColorStop(1, '#5d4114');
  ctx.fillStyle = knob;
  ctx.beginPath();
  ctx.arc(knobX, y, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#332008';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Knurled line indicator
  ctx.strokeStyle = '#2d1c08';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(knobX, y - 6);
  ctx.lineTo(knobX, y + 6);
  ctx.stroke();

  ctx.restore();
}

function drawFrame() {
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const t = progress;
  // Clear 3-beat choreography:
  // 0.0 -> Flat twin prints, walnut hood parked cleanly high near top center
  // 0.5 -> Walnut hood half-lowered over the upper views, prints sliding together, early depth shift
  // 1.0 -> Walnut hood fully seated framing one deep fused stereoscopic window with rich parallax
  const hoodDrop = smoothstep(0.06, 0.88, t);
  const fuseT = smoothstep(0.18, 0.86, t);
  const depthT = smoothstep(0.28, 1.0, t);
  const hazeT = smoothstep(0.32, 0.96, t);

  // Subtle brass table lamp halo behind apparatus
  const cx = width * 0.5;
  const stageCenterY = height * 0.555;
  const lamp = ctx.createRadialGradient(cx, stageCenterY - 20, 40, cx, stageCenterY, width * 0.48);
  lamp.addColorStop(0, `rgba(218, 165, 92, ${lerp(0.12, 0.2, fuseT)})`);
  lamp.addColorStop(0.55, 'rgba(92, 58, 28, 0.06)');
  lamp.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, width, height);

  // Card dimensions responsive to viewport with generous header/footer clearance
  const cardW = Math.min(820, width * 0.68);
  const cardH = Math.min(378, height * 0.52);
  const cardX = cx - cardW * 0.5;
  const cardY = stageCenterY - cardH * 0.5 + 18;

  // Draw antique walnut stereocard backing
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.62)';
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 22;
  roundedRect(ctx, cardX, cardY, cardW, cardH, 16);
  ctx.fillStyle = '#e9dcc2';
  ctx.fill();
  ctx.restore();

  // Clip card texture and engraved border rules
  ctx.save();
  roundedRect(ctx, cardX, cardY, cardW, cardH, 16);
  ctx.clip();
  if (cardTexture) {
    const pat = ctx.createPattern(cardTexture, 'repeat');
    ctx.fillStyle = pat;
    ctx.fillRect(cardX, cardY, cardW, cardH);
  }
  // Subtle aged vignette on card edges
  const cardVig = ctx.createRadialGradient(cx, cardY + cardH * 0.5, cardW * 0.28, cx, cardY + cardH * 0.5, cardW * 0.62);
  cardVig.addColorStop(0, 'rgba(255, 250, 238, 0.14)');
  cardVig.addColorStop(1, 'rgba(116, 86, 52, 0.3)');
  ctx.fillStyle = cardVig;
  ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.restore();

  // Double gold hairline border on the card stock
  roundedRect(ctx, cardX + 8, cardY + 8, cardW - 16, cardH - 16, 11);
  ctx.strokeStyle = 'rgba(128, 94, 44, 0.52)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Vertical side labels printed on the twin stereocard margins
  const marginAlpha = 1 - smoothstep(0.55, 0.85, fuseT);
  if (marginAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = marginAlpha;
    ctx.fillStyle = '#6c5334';
    ctx.font = '600 9.5px "Inter Var", sans-serif';
    ctx.textAlign = 'center';
    ctx.translate(cardX + 24, cardY + cardH * 0.5);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('LEFT EYE · 64 MM', 0, 0);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = marginAlpha;
    ctx.fillStyle = '#6c5334';
    ctx.font = '600 9.5px "Inter Var", sans-serif';
    ctx.textAlign = 'center';
    ctx.translate(cardX + cardW - 24, cardY + cardH * 0.5);
    ctx.rotate(Math.PI / 2);
    ctx.fillText('RIGHT EYE · 64 MM', 0, 0);
    ctx.restore();
  }

  // Twin print window geometry -> smoothly slides inward & widens slightly into one deep window
  const twinW = (cardW - 110) * 0.485;
  const twinH = cardH - 84;
  const twinGap = 24;
  const leftStartX = cx - twinGap * 0.5 - twinW;
  const rightStartX = cx + twinGap * 0.5;
  const winY = cardY + 34;

  const fusedW = cardW - 96;
  const fusedH = cardH - 76;
  const fusedX = cx - fusedW * 0.5;
  const fusedY = cardY + 30;

  // 1) Draw twin stereo prints (fading softly into the unified view during convergence)
  const twinAlpha = 1 - smoothstep(0.45, 0.92, fuseT);
  const currentTwinLeftX = lerp(leftStartX, cx - twinW * 0.5, fuseT);
  const currentTwinRightX = lerp(rightStartX, cx - twinW * 0.5, fuseT);
  const currentTwinY = lerp(winY, fusedY + 4, fuseT);

  if (imagesReady && twinAlpha > 0.01) {
    // Left eye view
    ctx.save();
    ctx.globalAlpha = twinAlpha * lerp(1, 0.65, fuseT);
    archedWindowPath(ctx, currentTwinLeftX, currentTwinY, twinW, twinH, 28);
    ctx.clip();
    drawLayeredScene(currentTwinLeftX, currentTwinY, twinW, twinH, -8, depthT * 0.3, 0.04, 0, -1);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = twinAlpha;
    archedWindowPath(ctx, currentTwinLeftX, currentTwinY, twinW, twinH, 28);
    ctx.strokeStyle = 'rgba(72, 48, 22, 0.72)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Right eye view
    ctx.save();
    ctx.globalAlpha = twinAlpha * lerp(1, 0.62, fuseT);
    archedWindowPath(ctx, currentTwinRightX, currentTwinY, twinW, twinH, 28);
    ctx.clip();
    drawLayeredScene(currentTwinRightX, currentTwinY, twinW, twinH, 8, depthT * 0.3, 0.04, 0, 1);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = twinAlpha;
    archedWindowPath(ctx, currentTwinRightX, currentTwinY, twinW, twinH, 28);
    ctx.strokeStyle = 'rgba(72, 48, 22, 0.72)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Delicate convergence registration crosshair while sliding together
    if (fuseT > 0.08 && fuseT < 0.88) {
      const regAlpha = Math.sin(clamp((fuseT - 0.08) / 0.8) * Math.PI) * 0.7;
      ctx.save();
      ctx.strokeStyle = `rgba(218, 178, 102, ${regAlpha})`;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(cx, cardY + 20);
      ctx.lineTo(cx, cardY + cardH - 22);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  // 2) Draw the unified deep stereo scene expanding across the window as hood seats
  const unifiedAlpha = smoothstep(0.32, 0.84, fuseT);
  if (imagesReady && unifiedAlpha > 0.01) {
    const uw = lerp(twinW * 1.18, fusedW, fuseT);
    const uh = lerp(twinH, fusedH, fuseT);
    const ux = cx - uw * 0.5;
    const uy = lerp(winY, fusedY, fuseT);
    const shiftX = lerp(0, CONFIG.maxParallax, depthT);

    // Subtle inset brass shadow well
    ctx.save();
    ctx.globalAlpha = unifiedAlpha;
    roundedRect(ctx, ux - 6, uy - 6, uw + 12, uh + 12, 16);
    ctx.fillStyle = '#20130a';
    ctx.fill();

    // Real brass bevel frame
    const bevel = ctx.createLinearGradient(ux, uy, ux + uw, uy + uh);
    bevel.addColorStop(0, '#f2d999');
    bevel.addColorStop(0.5, '#9d7430');
    bevel.addColorStop(1, '#e8ca82');
    ctx.strokeStyle = bevel;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Clip scene inside unified binocular window
    roundedRect(ctx, ux, uy, uw, uh, 12);
    ctx.clip();

    // Dramatic multi-strata relief pull
    drawLayeredScene(ux, uy, uw, uh, shiftX, depthT, 0.13, hazeT, 0.45 * depthT);

    // Subtle optical chromatic stereo fringe at peak fusion
    if (fuseT < 0.92 && depthT > 0.12) {
      const ghostA = (1 - fuseT) * 0.18;
      ctx.fillStyle = `rgba(110, 210, 225, ${ghostA})`;
      ctx.fillRect(ux, uy, 8, uh);
      ctx.fillStyle = `rgba(255, 175, 110, ${ghostA})`;
      ctx.fillRect(ux + uw - 8, uy, 8, uh);
    }

    // Inner curved binocular velvet vignette
    const vRad = ctx.createRadialGradient(cx, uy + uh * 0.5, uh * 0.34, cx, uy + uh * 0.5, uw * 0.62);
    vRad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vRad.addColorStop(0.76, `rgba(18, 10, 6, ${0.18 * unifiedAlpha})`);
    vRad.addColorStop(1, `rgba(10, 6, 4, ${0.58 * unifiedAlpha})`);
    ctx.fillStyle = vRad;
    ctx.fillRect(ux, uy, uw, uh);

    // Subtle optical glass reflection arc on upper left
    ctx.strokeStyle = `rgba(255, 244, 218, ${0.16 * depthT})`;
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, uy + uh * 0.92, uw * 0.58, Math.PI * 1.18, Math.PI * 1.38);
    ctx.stroke();

    // Hairline brass depth distance ticks along bottom of fused view
    if (depthT > 0.35) {
      const tickA = smoothstep(0.35, 0.85, depthT);
      ctx.globalAlpha = tickA;
      ctx.fillStyle = 'rgba(18, 12, 8, 0.58)';
      ctx.fillRect(ux + 18, uy + uh - 32, 260, 20);
      ctx.strokeStyle = 'rgba(218, 180, 104, 0.55)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(ux + 18, uy + uh - 32, 260, 20);
      ctx.fillStyle = '#efd9a4';
      ctx.font = '600 9.5px "Inter Var", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('FG 1.2 M  ·  MID 4.8 M  ·  HORIZON ∞', ux + 28, uy + uh - 22);
    }

    ctx.restore();
  }

  // Printed card caption along bottom strip
  ctx.fillStyle = '#5a4329';
  ctx.font = '600 10.5px "Lora Var", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cardCaption =
    fuseT < 0.45
      ? 'No. 42 · Paired Stereo Views — Unfused Flat Card'
      : fuseT < 0.85
        ? 'No. 42 · Binocular Convergence in Progress'
        : 'No. 42 · Highland Ridge — True Stereoscopic Relief';
  ctx.fillText(cardCaption, cx, cardY + cardH - 22);

  // Draw ruled brass focus track beneath the card
  drawBrassFocusTrack(cx, cardY + cardH + 28, Math.min(440, cardW * 0.58), t);

  // Draw walnut stereoscope hood lowering smoothly from above the card into seated position
  // At t=0.0: bottom rim rests cleanly above the card top (twin prints 100% open & flat!)
  // At t=0.5: hood has lowered straight across the upper half of the twin views casting shadow
  // At t=1.0: hood rests seated across the upper crown framing the deep fused viewport
  const hoodW = Math.min(cardW * 0.84, 670);
  const hoodH = lerp(82, 106, hoodDrop);
  const hoodStartY = Math.max(82, cardY - hoodH - 12);
  const hoodMidY = cardY + 26;
  const hoodEndY = cardY - 46;
  // Two-stage motion: lowers right over the upper views at mid-scroll, then seats cleanly onto crown
  let hoodY;
  if (t <= 0.55) {
    hoodY = lerp(hoodStartY, hoodMidY, smoothstep(0.05, 0.55, t));
  } else {
    hoodY = lerp(hoodMidY, hoodEndY, smoothstep(0.55, 0.96, t));
  }

  // Cast occlusion shadow on the prints directly beneath the lowered hood
  if (t > 0.08) {
    const shAlpha = t <= 0.55 ? smoothstep(0.08, 0.55, t) * 0.42 : lerp(0.42, 0.16, smoothstep(0.55, 0.96, t));
    const shGrad = ctx.createLinearGradient(0, hoodY + hoodH - 8, 0, hoodY + hoodH + 74);
    shGrad.addColorStop(0, `rgba(14, 8, 4, ${shAlpha})`);
    shGrad.addColorStop(1, 'rgba(14, 8, 4, 0)');
    ctx.fillStyle = shGrad;
    ctx.fillRect(cardX + 8, hoodY + hoodH - 8, cardW - 16, 82);
  }

  drawWalnutHood(cx, hoodY, hoodW, hoodH, hoodDrop, fuseT);

  // Subtle translucent binocular sight-cones descending from eyepieces while half lowered
  if (t > 0.2 && t < 0.85) {
    const coneAlpha = Math.sin(clamp((t - 0.2) / 0.65) * Math.PI) * 0.22;
    const eyeOff = lerp(hoodW * 0.255, hoodW * 0.235, fuseT);
    const eyeY = hoodY + hoodH * 0.52;
    const coneGrad = ctx.createLinearGradient(0, eyeY + 26, 0, cardY + cardH * 0.88);
    coneGrad.addColorStop(0, `rgba(255, 228, 174, ${coneAlpha})`);
    coneGrad.addColorStop(1, 'rgba(255, 228, 174, 0)');
    ctx.fillStyle = coneGrad;

    ctx.beginPath();
    ctx.moveTo(cx - eyeOff - 22, eyeY + 24);
    ctx.lineTo(cx - eyeOff + 22, eyeY + 24);
    ctx.lineTo(cx - lerp(90, -24, fuseT), cardY + cardH * 0.86);
    ctx.lineTo(cx - lerp(280, 120, fuseT), cardY + cardH * 0.86);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx + eyeOff - 22, eyeY + 24);
    ctx.lineTo(cx + eyeOff + 22, eyeY + 24);
    ctx.lineTo(cx + lerp(280, 120, fuseT), cardY + cardH * 0.86);
    ctx.lineTo(cx + lerp(90, -24, fuseT), cardY + cardH * 0.86);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();

  // Update crisp DOM readouts
  brassFillEl.style.width = `${(t * 100).toFixed(1)}%`;
  const dispMm = (depthT * 18.0).toFixed(1);
  disparityEl.textContent = `Δ ${dispMm} mm`;
  const focusMm = Math.round(lerp(64, 0, fuseT));
  focusValEl.textContent = focusMm > 0 ? `Sep. ${focusMm} mm` : 'Fused ∞';

  if (t < 0.25) {
    stageLabelEl.textContent = '01 / Twin Prints';
    hoodStatusEl.textContent = 'Hood Raised';
    bottomStateEl.textContent = 'Scroll to lower hood & fuse pair';
  } else if (t < 0.78) {
    stageLabelEl.textContent = '02 / Convergence';
    hoodStatusEl.textContent = 'Hood Lowering';
    bottomStateEl.textContent = 'Dual images merging beneath lenses';
  } else {
    stageLabelEl.textContent = '03 / Fused Relief';
    hoodStatusEl.textContent = 'Hood Seated';
    bottomStateEl.textContent = 'Foreground strata pulled forward in depth';
  }
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, CONFIG.maxDpr);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  drawFrame();
}

async function init() {
  woodCanvas = buildWoodTexture();
  cardTexture = buildCardGrain();
  resize();

  const [colorImg, depthImg] = await Promise.all([
    loadImage('/assets/depth-color.jpg'),
    loadImage('/assets/depth-map.jpg'),
  ]);
  layers = buildDepthLayers(colorImg, depthImg);
  imagesReady = true;
  drawFrame();

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const proxy = { t: 0 };

  gsap.to(proxy, {
    t: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: reduced ? true : CONFIG.scrub,
    },
    onUpdate: () => {
      progress = proxy.t;
      drawFrame();
    },
  });

  window.addEventListener('resize', resize);
}

init();
