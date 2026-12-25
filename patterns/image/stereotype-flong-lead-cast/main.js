import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const scrub = 0.65;
const POUR_TEMP_C = 340;
const SPARK_COUNT = 46;

const canvas = document.getElementById('cast-canvas');
const ctx = canvas.getContext('2d');

const tempVal = document.getElementById('temp-val');
const tempFill = document.getElementById('temp-fill');
const statePill = document.getElementById('state-pill');
const arcVal = document.getElementById('arc-val');
const faceVal = document.getElementById('face-val');
const footLabel = document.getElementById('foot-label');
const stepEls = Array.from(document.querySelectorAll('.step'));

let W = 0;
let H = 0;
let dpr = 1;
let srcImg = null;
let noiseImg = null;

// Prebaked material plates (modest offscreen resolution for instant scrubbing)
const TEX_W = 560;
const TEX_H = 350;
let plateOrigTex = null;
let flongTex = null;
let metalTex = null;
let hotMetalTex = null;
let texturesReady = false;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
function lerp(a, b, t) {
  return a + (b - a) * t;
}
function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Prebaked incandescent spark sprite
const sparkSprite = (() => {
  const s = 28;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(s / 2, s / 2, 1, s / 2, s / 2, s / 2);
  gr.addColorStop(0, 'rgba(255, 250, 214, 1)');
  gr.addColorStop(0.32, 'rgba(255, 148, 42, 0.88)');
  gr.addColorStop(0.7, 'rgba(255, 76, 14, 0.24)');
  gr.addColorStop(1, 'rgba(255, 50, 10, 0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, s, s);
  return c;
})();

// Prebaked soft steam wisp sprite for warm flong drying
const steamSprite = (() => {
  const s = 96;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s / 2);
  gr.addColorStop(0, 'rgba(235, 228, 214, 0.34)');
  gr.addColorStop(0.55, 'rgba(210, 200, 186, 0.14)');
  gr.addColorStop(1, 'rgba(190, 180, 168, 0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, s, s);
  return c;
})();

const sparks = (() => {
  const rand = mulberry32(73109);
  return Array.from({ length: SPARK_COUNT }, () => ({
    vx: (rand() - 0.5) * 2.1,
    vy: 0.4 + rand() * 1.4,
    phase: rand(),
    size: 7 + rand() * 17,
    alpha: 0.5 + rand() * 0.5,
  }));
})();

const steamPuffs = (() => {
  const rand = mulberry32(19843);
  return Array.from({ length: 12 }, () => ({
    x: rand(),
    y: rand(),
    sz: 80 + rand() * 120,
    alpha: 0.3 + rand() * 0.35,
  }));
})();

function buildTextures() {
  if (!srcImg || !srcImg.complete) return;

  const base = document.createElement('canvas');
  base.width = TEX_W;
  base.height = TEX_H;
  const bctx = base.getContext('2d');
  bctx.drawImage(srcImg, 0, 0, TEX_W, TEX_H);
  const srcData = bctx.getImageData(0, 0, TEX_W, TEX_H).data;

  // Optional subtle paper grain from local /assets/noise.png
  let nData = null;
  if (noiseImg && noiseImg.complete) {
    const nc = document.createElement('canvas');
    nc.width = TEX_W;
    nc.height = TEX_H;
    const nctx = nc.getContext('2d');
    const pat = nctx.createPattern(noiseImg, 'repeat');
    if (pat) {
      nctx.fillStyle = pat;
      nctx.fillRect(0, 0, TEX_W, TEX_H);
      nData = nctx.getImageData(0, 0, TEX_W, TEX_H).data;
    }
  }

  // 1. Original right-reading copper/brass composing plate
  plateOrigTex = document.createElement('canvas');
  plateOrigTex.width = TEX_W;
  plateOrigTex.height = TEX_H;
  const oCtx = plateOrigTex.getContext('2d');
  const oImg = oCtx.createImageData(TEX_W, TEX_H);

  // 2. Fibrous papier-mache flong matrix (mirror-image debossed cream paper relief)
  flongTex = document.createElement('canvas');
  flongTex.width = TEX_W;
  flongTex.height = TEX_H;
  const fCtx = flongTex.getContext('2d');
  const fImg = fCtx.createImageData(TEX_W, TEX_H);

  // 3. Cooled burnished lead-tin-antimony stereotype face (mirror-image raised silver dots!)
  metalTex = document.createElement('canvas');
  metalTex.width = TEX_W;
  metalTex.height = TEX_H;
  const mCtx = metalTex.getContext('2d');
  const mImg = mCtx.createImageData(TEX_W, TEX_H);

  // 4. Hot molten-to-cooling stereotype face inside casting box
  hotMetalTex = document.createElement('canvas');
  hotMetalTex.width = TEX_W;
  hotMetalTex.height = TEX_H;
  const hCtx = hotMetalTex.getContext('2d');
  const hImg = hCtx.createImageData(TEX_W, TEX_H);

  for (let y = 0; y < TEX_H; y++) {
    for (let x = 0; x < TEX_W; x++) {
      const idx = (y * TEX_W + x) * 4;
      const mx = TEX_W - 1 - x; // horizontally mirrored for mold & cast printing face!
      const mIdx = (y * TEX_W + mx) * 4;

      // Height signal from abstract-04 (bright orange dots -> high relief = 1, black wells = 0)
      const lum = (srcData[idx] * 0.55 + srcData[idx + 1] * 0.35 + srcData[idx + 2] * 0.1) / 255;
      const lumM = (srcData[mIdx] * 0.55 + srcData[mIdx + 1] * 0.35 + srcData[mIdx + 2] * 0.1) / 255;
      const grain = nData ? (nData[idx] / 255 - 0.5) * 0.14 : 0;

      // Slope estimate for crisp bevel relief lighting
      const rx = Math.min(TEX_W - 1, mx + 2);
      const ry = Math.min(TEX_H - 1, y + 2);
      const rIdx = (ry * TEX_W + rx) * 4;
      const lumR = (srcData[rIdx] * 0.55 + srcData[rIdx + 1] * 0.35 + srcData[rIdx + 2] * 0.1) / 255;
      const bevel = clamp((lumM - lumR) * 2.4, -0.5, 0.5);

      // Original composing chase plate (dark cast iron bed + copper halftone dots)
      const hO = clamp(lum * 1.15, 0, 1);
      oImg.data[idx] = clamp(Math.round(lerp(28, 224, hO) + grain * 45), 0, 255);
      oImg.data[idx + 1] = clamp(Math.round(lerp(26, 128, hO) + grain * 36), 0, 255);
      oImg.data[idx + 2] = clamp(Math.round(lerp(29, 72, hO) + grain * 26), 0, 255);
      oImg.data[idx + 3] = 255;

      // Flong paper mold: debossed mirror-image (dots press INTO warm fibrous cream pulp)
      const fBase = clamp(0.86 - lumM * 0.42 - bevel * 0.32 + grain * 0.48, 0.2, 1.0);
      fImg.data[idx] = clamp(Math.round(234 * fBase), 0, 255);
      fImg.data[idx + 1] = clamp(Math.round(220 * fBase), 0, 255);
      fImg.data[idx + 2] = clamp(Math.round(196 * fBase), 0, 255);
      fImg.data[idx + 3] = 255;

      // Burnished lead stereotype: mirror-image silver-pewter crests over deep charcoal wells
      const mVal = clamp(0.16 + lumM * 0.72 + bevel * 0.45 + grain * 0.18, 0.06, 1.0);
      mImg.data[idx] = clamp(Math.round(mVal * 214), 0, 255);
      mImg.data[idx + 1] = clamp(Math.round(mVal * 222), 0, 255);
      mImg.data[idx + 2] = clamp(Math.round(mVal * 234), 0, 255);
      mImg.data[idx + 3] = 255;

      // Hot molten-to-cooling stereotype face: dark cast-iron crests with incandescent glowing crevices
      const glow = clamp(1 - lumM * 0.92, 0, 1);
      hImg.data[idx] = clamp(Math.round(lerp(56, 255, Math.pow(glow, 0.9)) + bevel * 78), 0, 255);
      hImg.data[idx + 1] = clamp(Math.round(lerp(36, 128, Math.pow(glow, 1.15)) + Math.pow(glow, 2.8) * 90 + bevel * 44), 0, 255);
      hImg.data[idx + 2] = clamp(Math.round(lerp(30, 18, glow) + Math.pow(glow, 3.6) * 60), 0, 255);
      hImg.data[idx + 3] = 255;
    }
  }

  oCtx.putImageData(oImg, 0, 0);
  fCtx.putImageData(fImg, 0, 0);
  mCtx.putImageData(mImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  texturesReady = true;
}

// Helper: draw cylindrical curved mapping of a texture onto a vertical half-cylinder arc
function drawCurvedCylinderFace(tex, cx, cy, cylW, cylH, curvature, glossShift, warmGlow, mirrorBorder) {
  const strips = 72;
  const halfH = cylH * 0.5;
  const sinScale = Math.sin(Math.PI * 0.44 * curvature) || 1;

  // Build exact curved barrel silhouette path for clean clipping & seamless shading
  const buildBarrelPath = (pad = 0) => {
    const path = new Path2D();
    const wTop = (cylW * 0.92 + pad * 2) * 0.5;
    const wMid = (cylW + pad * 2) * 0.5;
    const h = halfH + pad;
    path.moveTo(cx - wTop, cy - h);
    path.lineTo(cx + wTop, cy - h);
    path.quadraticCurveTo(cx + wMid * 1.045, cy, cx + wTop, cy + h);
    path.lineTo(cx - wTop, cy + h);
    path.quadraticCurveTo(cx - wMid * 1.045, cy, cx - wTop, cy - h);
    path.closePath();
    return path;
  };

  ctx.save();
  // Solid curved plate thickness bevel casing
  ctx.fillStyle = warmGlow > 0.2 ? '#422518' : '#353c48';
  ctx.fill(buildBarrelPath(5));

  // Clip mapped texture strips inside smooth barrel contour
  const facePath = buildBarrelPath(0);
  ctx.save();
  ctx.clip(facePath);

  for (let i = 0; i < strips; i++) {
    const v0 = i / strips;
    const v1 = (i + 1) / strips;
    const ang0 = lerp(-Math.PI * 0.44 * curvature, Math.PI * 0.44 * curvature, v0);
    const ang1 = lerp(-Math.PI * 0.44 * curvature, Math.PI * 0.44 * curvature, v1);
    const y0 = cy + Math.sin(ang0) * (halfH / sinScale);
    const y1 = cy + Math.sin(ang1) * (halfH / sinScale);
    const sh = Math.max(1.5, y1 - y0 + 1.0);
    const ny = Math.cos((ang0 + ang1) * 0.5);
    const wScale = lerp(0.92, 1.0, Math.pow(ny, 0.7));
    const sw = cylW * wScale + 12;
    const sx = cx - sw * 0.5;
    const srcY = Math.floor(v0 * TEX_H);
    const srcH = Math.max(1, Math.ceil((v1 - v0) * TEX_H));
    if (tex) {
      ctx.drawImage(tex, 0, srcY, TEX_W, srcH, sx, y0 - 0.3, sw, sh);
    }
  }

  // Seamless cylindrical shading gradient drawn ONCE (zero horizontal strip seams!)
  const cylShade = ctx.createLinearGradient(0, cy - halfH, 0, cy + halfH);
  if (warmGlow > 0.25) {
    cylShade.addColorStop(0, 'rgba(26, 8, 2, 0.72)');
    cylShade.addColorStop(0.22, 'rgba(28, 10, 4, 0.16)');
    cylShade.addColorStop(clamp(glossShift - 0.12, 0.05, 0.9), 'rgba(255, 198, 122, 0.0)');
    cylShade.addColorStop(clamp(glossShift, 0.08, 0.92), 'rgba(255, 224, 158, 0.24)');
    cylShade.addColorStop(clamp(glossShift + 0.12, 0.1, 0.95), 'rgba(255, 148, 52, 0.0)');
    cylShade.addColorStop(0.84, 'rgba(24, 8, 2, 0.18)');
    cylShade.addColorStop(1, 'rgba(18, 6, 2, 0.68)');
  } else {
    cylShade.addColorStop(0, 'rgba(6, 10, 18, 0.78)');
    cylShade.addColorStop(0.16, 'rgba(10, 14, 22, 0.28)');
    cylShade.addColorStop(clamp(glossShift - 0.12, 0.05, 0.88), 'rgba(220, 232, 250, 0.0)');
    cylShade.addColorStop(clamp(glossShift, 0.08, 0.92), 'rgba(232, 240, 255, 0.34)');
    cylShade.addColorStop(clamp(glossShift + 0.11, 0.1, 0.95), 'rgba(220, 232, 250, 0.0)');
    cylShade.addColorStop(0.82, 'rgba(10, 14, 22, 0.28)');
    cylShade.addColorStop(1, 'rgba(5, 8, 14, 0.82)');
  }
  ctx.fillStyle = cylShade;
  ctx.fillRect(cx - cylW * 0.6, cy - halfH, cylW * 1.2, cylH);
  ctx.restore();

  // Crisp chamfered alloy rim hugging the exact curved barrel edge!
  if (mirrorBorder) {
    ctx.strokeStyle = warmGlow > 0.2 ? 'rgba(255, 198, 134, 0.56)' : 'rgba(218, 228, 242, 0.52)';
    ctx.lineWidth = 2;
    ctx.stroke(facePath);
  }
  ctx.restore();
}

function drawStageFlongPeel(alpha, localP, cx, cy, pw, ph) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  const px = cx - pw * 0.5;
  const py = cy - ph * 0.5;

  // Heavy cast-iron composing chase frame holding the flat copper halftone plate
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.62)';
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 22;
  ctx.fillStyle = '#1b1d22';
  ctx.beginPath();
  ctx.roundRect(px - 26, py - 26, pw + 52, ph + 52, 8);
  ctx.fill();
  ctx.restore();

  // Brass corner quoin lockup wedges inside chase frame
  ctx.fillStyle = '#a88446';
  ctx.fillRect(px - 18, py - 18, 36, 10);
  ctx.fillRect(px + pw - 18, py - 18, 36, 10);
  ctx.fillRect(px - 18, py + ph + 8, 36, 10);
  ctx.fillRect(px + pw - 18, py + ph + 8, 36, 10);
  ctx.strokeStyle = 'rgba(255, 224, 168, 0.22)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(px - 25.5, py - 25.5, pw + 51, ph + 51);

  // Original right-reading copper halftone plate beneath the peeling flong
  if (plateOrigTex) {
    ctx.drawImage(plateOrigTex, px, py, pw, ph);
  }

  // Peel progress: starts partially lifted so p=0 immediately reads as a dramatic paper mold peel!
  const peel = lerp(0.56, 0.88, localP);
  const peelEdgeX = px + pw * (1 - peel);

  // Soft cast shadow underneath the curling flong lip on the copper plate
  const peelShad = ctx.createLinearGradient(peelEdgeX - 36, 0, peelEdgeX + 42, 0);
  peelShad.addColorStop(0, 'rgba(0, 0, 0, 0.0)');
  peelShad.addColorStop(0.55, 'rgba(0, 0, 0, 0.56)');
  peelShad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = peelShad;
  ctx.fillRect(peelEdgeX - 36, py - 8, 86, ph + 16);

  // Flat bonded left portion of the flong matrix
  ctx.save();
  ctx.beginPath();
  ctx.rect(px, py, Math.max(0, peelEdgeX - px + 4), ph);
  ctx.clip();
  if (flongTex) ctx.drawImage(flongTex, px, py, pw, ph);
  ctx.restore();

  // Dramatic curling lifted right portion of papier-mache flong showing reversed debossed face!
  const curlW = pw * peel * 0.86;
  const liftY = 58 + localP * 38;
  ctx.save();
  const cPath = new Path2D();
  cPath.moveTo(peelEdgeX, py);
  cPath.bezierCurveTo(
    peelEdgeX + curlW * 0.42,
    py - liftY * 0.55,
    peelEdgeX + curlW * 0.78,
    py - liftY,
    peelEdgeX + curlW,
    py - liftY * 0.65
  );
  cPath.lineTo(peelEdgeX + curlW * 1.04, py + ph - liftY * 0.72);
  cPath.bezierCurveTo(
    peelEdgeX + curlW * 0.76,
    py + ph - liftY * 0.96,
    peelEdgeX + curlW * 0.36,
    py + ph - liftY * 0.35,
    peelEdgeX,
    py + ph
  );
  cPath.closePath();

  // Drop shadow under curling paper wing
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetX = 14;
  ctx.shadowOffsetY = 24;
  ctx.fillStyle = '#ddd0b9';
  ctx.fill(cPath);
  ctx.restore();

  // Map reversed flong texture inside curled sheet silhouette
  ctx.clip(cPath);
  ctx.save();
  ctx.translate(peelEdgeX, py - liftY * 0.52);
  ctx.transform(0.88, -0.14, -0.02, 0.98, 0, 0);
  if (flongTex) ctx.drawImage(flongTex, -pw * (1 - peel), 0, pw, ph);
  ctx.restore();

  // Realistic fibrous bend highlight & inner fold crease shading
  const foldShade = ctx.createLinearGradient(peelEdgeX, 0, peelEdgeX + curlW, 0);
  foldShade.addColorStop(0, 'rgba(62, 48, 34, 0.46)');
  foldShade.addColorStop(0.18, 'rgba(255, 248, 234, 0.22)');
  foldShade.addColorStop(0.55, 'rgba(255, 250, 238, 0.08)');
  foldShade.addColorStop(0.92, 'rgba(92, 74, 54, 0.25)');
  foldShade.addColorStop(1, 'rgba(248, 240, 224, 0.42)');
  ctx.fillStyle = foldShade;
  ctx.fill(cPath);
  ctx.restore();

  // Crisp torn deckle edge highlight on the lifting flong border
  ctx.strokeStyle = 'rgba(250, 242, 226, 0.85)';
  ctx.lineWidth = 2.4;
  ctx.stroke(cPath);

  // Subtle warm steam wisps rising off the damp molded flong
  ctx.save();
  for (let i = 0; i < steamPuffs.length; i++) {
    const s = steamPuffs[i];
    const sx = px + pw * (0.18 + s.x * 0.72);
    const sy = py + ph * (0.15 + ((s.y - localP * 0.4 + 1) % 1) * 0.75) - 24;
    ctx.globalAlpha = alpha * s.alpha * 0.52;
    ctx.drawImage(steamSprite, sx - s.sz * 0.5, sy - s.sz * 0.5, s.sz, s.sz);
  }
  ctx.restore();

  // Quiet bottom caption label below chase
  ctx.font = '600 10.5px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(232, 220, 198, 0.74)';
  ctx.fillText('FLONG MATRIX · MIRROR-IMAGE PAPER MOLD', cx, py + ph + 54);

  ctx.restore();
}

function drawStageLeadPour(alpha, heat, p, cx, cy, pw, ph) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  const boxW = pw * 0.96;
  const boxH = ph * 0.92;
  const bx = cx - boxW * 0.5;
  const by = cy - boxH * 0.4;

  // Radiant incandescent molten ambient aura behind casting box
  const aura = ctx.createRadialGradient(cx, cy - 10, 30, cx, cy, boxW * 0.88);
  aura.addColorStop(0, `rgba(255, 162, 52, ${0.46 * heat})`);
  aura.addColorStop(0.45, `rgba(218, 68, 12, ${0.28 * heat})`);
  aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(cx - boxW, cy - boxH, boxW * 2, boxH * 2);

  // Heavy ribbed cast-iron semi-cylindrical casting box housing
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = 46;
  ctx.shadowOffsetY = 24;
  ctx.fillStyle = '#181a1f';
  ctx.beginPath();
  ctx.roundRect(bx - 30, by - 22, boxW + 60, boxH + 44, 22);
  ctx.fill();
  ctx.restore();

  // Horizontal foundry cooling ribs painted onto iron sides
  ctx.fillStyle = '#252830';
  for (let i = 0; i < 6; i++) {
    const ry = by + 18 + i * ((boxH - 36) / 5);
    ctx.fillRect(bx - 28, ry, 24, 9);
    ctx.fillRect(bx + boxW + 4, ry, 24, 9);
  }
  ctx.strokeStyle = `rgba(255, 152, 62, ${0.38 * heat})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(bx - 29, by - 21, boxW + 58, boxH + 42, 22);
  ctx.stroke();

  // Curved inner casting cavity lined with glowing hot lead stereotype face
  drawCurvedCylinderFace(
    hotMetalTex,
    cx,
    cy + boxH * 0.1,
    boxW * 0.94,
    boxH * 0.84,
    0.85,
    lerp(0.28, 0.65, p),
    1.0,
    true
  );

  // Concentrated molten lead meniscus pooling cleanly along lower curved lip (keeps halftone face crisp!)
  const poolY = by + boxH * 0.87;
  const poolGrad = ctx.createLinearGradient(0, poolY - boxH * 0.14, 0, poolY + boxH * 0.1);
  poolGrad.addColorStop(0, 'rgba(255, 148, 36, 0.0)');
  poolGrad.addColorStop(0.55, 'rgba(255, 122, 24, 0.52)');
  poolGrad.addColorStop(0.82, 'rgba(255, 212, 108, 0.84)');
  poolGrad.addColorStop(1, 'rgba(255, 92, 18, 0.62)');
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = poolGrad;
  ctx.beginPath();
  ctx.ellipse(cx, poolY, boxW * 0.44, boxH * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Overhead tilted cast-iron foundry ladle pouring blazing molten ribbon!
  const ladleX = cx + boxW * 0.16;
  const ladleY = by - 96;
  const pourEndX = cx + boxW * 0.04;
  const pourEndY = by + boxH * 0.42;

  // Blazing molten metal stream ribbon from ladle spout down into casting cavity
  ctx.save();
  const streamGrad = ctx.createLinearGradient(ladleX - 42, ladleY + 34, pourEndX, pourEndY);
  streamGrad.addColorStop(0, '#fff7c8');
  streamGrad.addColorStop(0.35, '#ffbe44');
  streamGrad.addColorStop(0.75, '#ff6e14');
  streamGrad.addColorStop(1, '#ffd97a');

  // Soft outer thermal bloom around molten stream
  ctx.strokeStyle = `rgba(255, 108, 22, ${0.42 * heat})`;
  ctx.lineWidth = 44;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ladleX - 48, ladleY + 38);
  ctx.quadraticCurveTo(pourEndX + 18, (ladleY + pourEndY) * 0.5, pourEndX, pourEndY);
  ctx.stroke();

  // Core incandescent lead stream
  ctx.strokeStyle = streamGrad;
  ctx.lineWidth = 17;
  ctx.beginPath();
  ctx.moveTo(ladleX - 48, ladleY + 38);
  ctx.quadraticCurveTo(pourEndX + 18, (ladleY + pourEndY) * 0.5, pourEndX, pourEndY);
  ctx.stroke();

  // Razor-bright white-gold center highlight filament
  ctx.strokeStyle = 'rgba(255, 252, 232, 0.92)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(ladleX - 48, ladleY + 38);
  ctx.quadraticCurveTo(pourEndX + 18, (ladleY + pourEndY) * 0.5, pourEndX, pourEndY);
  ctx.stroke();

  // Bright splash flare where molten lead hits the curved matrix
  const splash = ctx.createRadialGradient(pourEndX, pourEndY, 4, pourEndX, pourEndY, 82);
  splash.addColorStop(0, 'rgba(255, 252, 214, 0.96)');
  splash.addColorStop(0.35, 'rgba(255, 148, 36, 0.72)');
  splash.addColorStop(1, 'rgba(255, 80, 12, 0)');
  ctx.fillStyle = splash;
  ctx.beginPath();
  ctx.arc(pourEndX, pourEndY, 82, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Draw iron pouring ladle silhouette & handle
  ctx.save();
  ctx.translate(ladleX, ladleY);
  ctx.rotate(-0.46);
  // Long wrought-iron ladle handle angled off upper-right
  ctx.strokeStyle = '#383d46';
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(50, -24);
  ctx.lineTo(205, -72);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 184, 112, 0.32)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(54, -28);
  ctx.lineTo(196, -72);
  ctx.stroke();

  // Crucible bowl body
  const bowlGrad = ctx.createLinearGradient(-64, -36, 62, 46);
  bowlGrad.addColorStop(0, '#444852');
  bowlGrad.addColorStop(0.55, '#24272e');
  bowlGrad.addColorStop(1, '#121318');
  ctx.fillStyle = bowlGrad;
  ctx.beginPath();
  ctx.moveTo(-66, -12);
  ctx.lineTo(-42, 44);
  ctx.quadraticCurveTo(8, 62, 56, 36);
  ctx.lineTo(66, -24);
  ctx.closePath();
  ctx.fill();

  // Molten metal surface glowing inside tilted ladle mouth
  ctx.fillStyle = '#ffd56a';
  ctx.beginPath();
  ctx.ellipse(0, -18, 60, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff5cf';
  ctx.beginPath();
  ctx.ellipse(-28, -14, 24, 6, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Rising incandescent foundry sparks around splash point
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < sparks.length; i++) {
    const s = sparks[i];
    const t = (s.phase + p * 2.8) % 1;
    const sx = pourEndX + s.vx * t * 145;
    const sy = pourEndY - s.vy * t * 155 + t * t * 72;
    const fade = Math.sin(t * Math.PI);
    ctx.globalAlpha = alpha * s.alpha * fade * heat;
    ctx.drawImage(sparkSprite, sx - s.size * 0.5, sy - s.size * 0.5, s.size, s.size);
  }
  ctx.restore();

  ctx.font = '600 10.5px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255, 224, 178, 0.86)';
  ctx.fillText('TYPE METAL POUR · 340°C MOLTEN ALLOY', cx, by + boxH + 46);

  ctx.restore();
}

function drawStagePressPlate(alpha, localP, cx, cy, pw, ph) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  const cylW = pw * 0.98;
  const cylH = ph * 0.96;
  const left = cx - cylW * 0.5;
  const top = cy - cylH * 0.5;

  // Cool silver-blue overhead pressroom spotlight with faint warm ember memory
  const spot = ctx.createRadialGradient(cx, cy - cylH * 0.12, 30, cx, cy, cylW * 0.88);
  spot.addColorStop(0, 'rgba(202, 218, 242, 0.2)');
  spot.addColorStop(0.56, 'rgba(66, 80, 108, 0.1)');
  spot.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, W, H);

  // Steel rotary press core axle & brass journal bearings extending left/right
  const axleGrad = ctx.createLinearGradient(0, cy - 34, 0, cy + 34);
  axleGrad.addColorStop(0, '#444b56');
  axleGrad.addColorStop(0.35, '#9ea8b8');
  axleGrad.addColorStop(0.7, '#22262e');
  axleGrad.addColorStop(1, '#121418');
  ctx.fillStyle = axleGrad;
  ctx.fillRect(left - 78, cy - 28, cylW + 156, 56);

  // Brass bearing collars flanking the curved stereotype plate
  const drawBearing = (bx) => {
    const bGrad = ctx.createLinearGradient(0, cy - 64, 0, cy + 64);
    bGrad.addColorStop(0, '#8d6e35');
    bGrad.addColorStop(0.38, '#e3c07a');
    bGrad.addColorStop(0.72, '#694e22');
    bGrad.addColorStop(1, '#3b2b12');
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.roundRect(bx, cy - 60, 26, 120, 4);
    ctx.fill();
  };
  drawBearing(left - 44);
  drawBearing(left + cylW + 18);

  // Dark steel underlying rotary press cylinder shell behind the stereotype plate
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
  ctx.shadowBlur = 46;
  ctx.shadowOffsetY = 26;
  ctx.fillStyle = '#181b21';
  ctx.beginPath();
  ctx.roundRect(left - 18, top - 16, cylW + 36, cylH + 32, 18);
  ctx.fill();
  ctx.restore();

  // Monumental curved mirror-image lead stereotype plate mounted on press cylinder!
  const liftOffset = lerp(-18, 0, localP);
  const glossSweep = lerp(0.18, 0.42, localP);
  drawCurvedCylinderFace(
    metalTex,
    cx,
    cy + liftOffset,
    cylW * 0.96,
    cylH * 0.94,
    0.94,
    glossSweep,
    0.05,
    true
  );

  // Steel beveled lockup clamps & bolts along cylinder left/right rims
  const drawClamp = (clx, cly) => {
    ctx.fillStyle = '#707884';
    ctx.fillRect(clx, cly, 18, 22);
    ctx.fillStyle = '#d2dae6';
    ctx.beginPath();
    ctx.arc(clx + 9, cly + 11, 4.5, 0, Math.PI * 2);
    ctx.fill();
  };
  drawClamp(left - 12, cy - cylH * 0.34 + liftOffset);
  drawClamp(left - 12, cy + cylH * 0.34 - 22 + liftOffset);
  drawClamp(left + cylW - 6, cy - cylH * 0.34 + liftOffset);
  drawClamp(left + cylW - 6, cy + cylH * 0.34 - 22 + liftOffset);

  // Sleek upper inking roller hovering just above cylinder crown catching cool sheen
  const rollY = top - 42;
  const rollGrad = ctx.createLinearGradient(0, rollY - 16, 0, rollY + 16);
  rollGrad.addColorStop(0, '#1e2128');
  rollGrad.addColorStop(0.38, '#5c6674');
  rollGrad.addColorStop(0.65, '#1b1e24');
  rollGrad.addColorStop(1, '#090a0d');
  ctx.fillStyle = rollGrad;
  ctx.beginPath();
  ctx.roundRect(left + 12, rollY - 15, cylW - 24, 30, 15);
  ctx.fill();

  // Registration notch chip at bottom-right of press cylinder
  ctx.font = '600 10.5px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(212, 224, 240, 0.8)';
  ctx.fillText('CURVED STEREOTYPE · MIRROR-IMAGE PRINTING FACE', cx, top + cylH + 46);

  ctx.restore();
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  render(proxy.p);
}

function render(p) {
  p = clamp(p, 0, 1);

  // 3 distinct dramatic phases overlapping cleanly so 0%, 50%, 100% are completely unmistakable
  const flongAlpha = 1 - smoothstep(0.22, 0.42, p);
  const pourAlpha = smoothstep(0.22, 0.4, p) * (1 - smoothstep(0.62, 0.8, p));
  const pressAlpha = smoothstep(0.62, 0.82, p);
  const pourHeat = Math.pow(clamp(1 - Math.abs(p - 0.5) / 0.28, 0, 1), 1.15);

  let tempC;
  if (p < 0.5) tempC = Math.round(lerp(95, POUR_TEMP_C, smoothstep(0.15, 0.48, p)));
  else tempC = Math.round(lerp(POUR_TEMP_C, 38, smoothstep(0.52, 0.96, p)));

  const arcDeg = Math.round(lerp(0, 180, smoothstep(0.18, 0.84, p)));

  tempVal.textContent = `${tempC}°C`;
  tempFill.style.width = `${Math.max(8, Math.round((tempC / POUR_TEMP_C) * 100))}%`;
  arcVal.textContent = arcDeg === 0 ? '00° Flat' : `${arcDeg}° Arc`;

  const stepIdx = p < 0.3 ? 0 : p < 0.7 ? 1 : 2;
  stepEls.forEach((el, i) => el.classList.toggle('active', i === stepIdx));
  statePill.classList.toggle('pour', stepIdx === 1);
  statePill.classList.toggle('press', stepIdx === 2);

  if (stepIdx === 0) {
    statePill.textContent = 'Flong Peel';
    faceVal.textContent = 'Debossed';
    footLabel.textContent = 'Damp matrix lifting · Relief reversed';
  } else if (stepIdx === 1) {
    statePill.textContent = 'Lead Pour';
    faceVal.textContent = 'Molten';
    footLabel.textContent = 'Antimony alloy filling curved mold';
  } else {
    statePill.textContent = 'On Press';
    faceVal.textContent = 'Mirrored';
    footLabel.textContent = 'Locked on cylinder · Ready for ink';
  }

  // Background foundry lighting shifts from warm slate -> blazing amber foundry -> cool press steel
  const bg = ctx.createRadialGradient(W * 0.64, H * 0.48, 30, W * 0.64, H * 0.52, Math.max(W, H) * 0.8);
  if (pourHeat > 0.05) {
    bg.addColorStop(0, `rgb(${Math.round(lerp(36, 94, pourHeat))}, ${Math.round(lerp(34, 42, pourHeat))}, ${Math.round(lerp(34, 24, pourHeat))})`);
    bg.addColorStop(0.55, '#191412');
    bg.addColorStop(1, '#090a0d');
  } else {
    bg.addColorStop(0, stepIdx === 2 ? '#1f2530' : '#24201c');
    bg.addColorStop(0.6, '#121317');
    bg.addColorStop(1, '#08090c');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle architectural workbench / pressroom ruling ticks right of rail
  const railW = W > 820 ? 344 : 0;
  ctx.save();
  ctx.strokeStyle = 'rgba(232, 224, 208, 0.05)';
  ctx.lineWidth = 1;
  for (let x = railW; x < W; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, H);
    ctx.stroke();
  }
  for (let y = 0; y < H; y += 64) {
    ctx.beginPath();
    ctx.moveTo(railW, y + 0.5);
    ctx.lineTo(W, y + 0.5);
    ctx.stroke();
  }
  ctx.restore();

  // Compute stage geometry cleanly right of rail
  const availW = W - railW - 96;
  const availH = H - 150;
  const pw = Math.min(availW * 0.84, Math.max(400, availH * 1.48), 640);
  const ph = pw * 0.61;
  const cx = railW + (W - railW) * 0.5;
  const cy = H * 0.53;

  if (!texturesReady) buildTextures();

  drawStageFlongPeel(flongAlpha, clamp(p / 0.36, 0, 1), cx, cy, pw, ph);
  drawStageLeadPour(pourAlpha, pourHeat, p, cx, cy, pw, ph);
  drawStagePressPlate(pressAlpha, clamp((p - 0.64) / 0.36, 0, 1), cx, cy, pw, ph);
}

const proxy = { p: 0 };

function onAsset() {
  buildTextures();
  render(proxy.p);
}

srcImg = new Image();
srcImg.onload = onAsset;
srcImg.src = '/assets/abstract-04.jpg';

noiseImg = new Image();
noiseImg.onload = onAsset;
noiseImg.src = '/assets/noise.png';

resize();
window.addEventListener('resize', resize);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reduced) {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub,
    },
    onUpdate: () => render(proxy.p),
  });
} else {
  ScrollTrigger.create({
    trigger: '#track',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => {
      proxy.p = self.progress;
      render(proxy.p);
    },
  });
  render(0);
}
