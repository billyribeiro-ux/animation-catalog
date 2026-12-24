import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const CYCLES_TOTAL = 16;
const SCRUB_TIME = 0.65;
const MAX_DPR = 1.5;

const REF_W = 1280;
const REF_H = 720;

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

const elState = document.getElementById('st-state');
const elCycles = document.getElementById('st-cycles');
const elAir = document.getElementById('st-air');
const elSwatch = document.getElementById('st-swatch');
const elBar = document.getElementById('st-bar');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

let viewW = 1280;
let viewH = 720;
let dpr = 1;

let tilePatternCanvas;
let sheenSprite;

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smooth(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function mixRgb(a, b, t) {
  const r = Math.round(lerp(a[0], b[0], t));
  const g = Math.round(lerp(a[1], b[1], t));
  const bl = Math.round(lerp(a[2], b[2], t));
  return [r, g, bl];
}

function rgbStr(c, a = 1) {
  return `rgba(${c[0]},${c[1]},${c[2]},${a})`;
}

// Color progression of molten sugar -> warm coral-peach pulled loops -> pale ivory-rose satin
function taffyPalette(p) {
  const amberDark = [128, 38, 12];
  const amberMid = [208, 92, 26];
  const amberHi = [255, 206, 132];

  const coralDark = [178, 86, 62];
  const coralMid = [234, 152, 122];
  const coralHi = [255, 228, 210];

  const satinDark = [214, 192, 194];
  const satinMid = [242, 232, 230];
  const satinHi = [255, 253, 250];

  if (p < 0.5) {
    const t = p * 2;
    return {
      dark: mixRgb(amberDark, coralDark, t),
      mid: mixRgb(amberMid, coralMid, t),
      hi: mixRgb(amberHi, coralHi, t),
    };
  }
  const t = (p - 0.5) * 2;
  return {
    dark: mixRgb(coralDark, satinDark, t),
    mid: mixRgb(coralMid, satinMid, t),
    hi: mixRgb(coralHi, satinHi, t),
  };
}

function buildAssets() {
  // Subtle cream ceramic wainscoting tile grid for confectionery studio wall
  tilePatternCanvas = document.createElement('canvas');
  tilePatternCanvas.width = 96;
  tilePatternCanvas.height = 48;
  const tc = tilePatternCanvas.getContext('2d');
  tc.fillStyle = '#241a20';
  tc.fillRect(0, 0, 96, 48);
  tc.strokeStyle = 'rgba(246,225,205,0.045)';
  tc.lineWidth = 1;
  tc.strokeRect(0.5, 0.5, 47, 23);
  tc.strokeRect(48.5, 0.5, 47, 23);
  tc.strokeRect(-23.5, 24.5, 47, 23);
  tc.strokeRect(24.5, 24.5, 47, 23);
  tc.strokeRect(72.5, 24.5, 47, 23);

  // Soft warm spotlight sprite
  sheenSprite = document.createElement('canvas');
  sheenSprite.width = 64;
  sheenSprite.height = 64;
  const sc = sheenSprite.getContext('2d');
  const g = sc.createRadialGradient(32, 32, 1, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,244,225,0.85)');
  g.addColorStop(0.45, 'rgba(255,220,185,0.28)');
  g.addColorStop(1, 'rgba(255,220,185,0)');
  sc.fillStyle = g;
  sc.fillRect(0, 0, 64, 64);
}

// Precomputed ambient heat wisps & sugar sparkles
const sparkles = [];
function buildSparkles() {
  let s = 5150;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 42; i++) {
    sparkles.push({
      x: 560 + rnd() * 480,
      y: 170 + rnd() * 340,
      r: 1.5 + rnd() * 3.5,
      ph: rnd(),
    });
  }
}

function resize() {
  dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
}

function drawBackdrop(p) {
  // Rich espresso-plum workshop backdrop with warm overhead tungsten glow
  const bg = ctx.createRadialGradient(805, 295, 60, 740, 360, 780);
  bg.addColorStop(0, '#3a272f');
  bg.addColorStop(0.45, '#23181e');
  bg.addColorStop(1, '#120d11');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, REF_W, REF_H);

  // Subtle tile wall texture
  const tp = ctx.createPattern(tilePatternCanvas, 'repeat');
  if (tp) {
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = tp;
    ctx.fillRect(0, 0, REF_W, REF_H);
    ctx.globalAlpha = 1;
  }

  // Warm tungsten spotlight cone illuminating the brass puller
  const cone = ctx.createRadialGradient(802, 345, 30, 802, 345, 390);
  cone.addColorStop(0, p > 0.7 ? 'rgba(255,244,236,0.22)' : 'rgba(255,205,148,0.2)');
  cone.addColorStop(0.65, 'rgba(255,188,125,0.06)');
  cone.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = cone;
  ctx.fillRect(360, 0, 920, REF_H);

  // Dark walnut countertop slab across the lower horizon
  const desk = ctx.createLinearGradient(0, 616, 0, REF_H);
  desk.addColorStop(0, '#2b1c17');
  desk.addColorStop(0.2, '#1d120f');
  desk.addColorStop(1, '#110a08');
  ctx.fillStyle = desk;
  ctx.fillRect(0, 616, REF_W, REF_H - 616);

  ctx.strokeStyle = 'rgba(232,188,132,0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 616.5);
  ctx.lineTo(REF_W, 616.5);
  ctx.stroke();
}

function drawMachineChassis(cx, cy, armA, armB) {
  ctx.save();

  // Heavy cast-iron pedestal foot resting on countertop
  const baseGrad = ctx.createLinearGradient(cx - 210, 560, cx + 210, 632);
  baseGrad.addColorStop(0, '#1d1e21');
  baseGrad.addColorStop(0.5, '#3b3c40');
  baseGrad.addColorStop(1, '#17171a');
  ctx.fillStyle = baseGrad;
  ctx.beginPath();
  ctx.moveTo(cx - 196, 624);
  ctx.lineTo(cx - 154, 568);
  ctx.lineTo(cx + 154, 568);
  ctx.lineTo(cx + 196, 624);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#6e5939';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Cream-enamel cast-iron arched faceplate housing
  ctx.shadowColor = 'rgba(0,0,0,0.52)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 18;
  const plateGrad = ctx.createLinearGradient(cx - 260, cy - 235, cx + 260, cy + 235);
  plateGrad.addColorStop(0, '#f0e7d8');
  plateGrad.addColorStop(0.5, '#d9cbb6');
  plateGrad.addColorStop(1, '#ae9c84');
  ctx.fillStyle = plateGrad;
  ctx.beginPath();
  ctx.roundRect(cx - 282, cy - 216, 564, 434, 46);
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // Brass bezel outer trim
  ctx.strokeStyle = '#b98d45';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = '#4e391b';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(cx - 258, cy - 192, 516, 386);

  // Inner brushed slate mechanical recess
  const recess = ctx.createRadialGradient(cx, cy, 40, cx, cy, 265);
  recess.addColorStop(0, '#2c2529');
  recess.addColorStop(1, '#191417');
  ctx.fillStyle = recess;
  ctx.beginPath();
  ctx.roundRect(cx - 246, cy - 180, 492, 362, 28);
  ctx.fill();

  // Brass nameplate rivets along the enamel rim
  const rivets = [
    [-264, -198],
    [264, -198],
    [-264, 200],
    [264, 200],
    [0, -198],
    [0, 200],
  ];
  for (let i = 0; i < rivets.length; i++) {
    const [rx, ry] = rivets[i];
    ctx.fillStyle = '#c99b4f';
    ctx.beginPath();
    ctx.arc(cx + rx, cy + ry, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff0cc';
    ctx.beginPath();
    ctx.arc(cx + rx - 1.5, cy + ry - 1.5, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Inlaid brass planetary figure-8 orbital guide grooves on backplate
  ctx.strokeStyle = 'rgba(202,158,82,0.28)';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.ellipse(cx - 108, cy, 102, 108, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx + 108, cy, 102, 108, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Brass central anchor gear hub + idler pin
  ctx.fillStyle = '#735325';
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#dfba74';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Subtle brass gear teeth around center hub
  ctx.strokeStyle = '#9f7736';
  ctx.lineWidth = 4;
  for (let t = 0; t < 12; t++) {
    const a = (t / 12) * Math.PI * 2 + proxy.p * Math.PI * 6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 24, cy + Math.sin(a) * 24);
    ctx.lineTo(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30);
    ctx.stroke();
  }

  // Articulated reciprocating overhead/lower steel arm cranks so both arms stay clearly legible
  drawCrankArm(armA.hubX, armA.hubY, armA.x, armA.y);
  drawCrankArm(armB.hubX, armB.hubY, armB.x, armB.y);

  // Brass engraving plate at bottom frame rim
  ctx.fillStyle = '#a87d3c';
  ctx.fillRect(cx - 72, cy + 190, 144, 19);
  ctx.strokeStyle = '#f2d9a2';
  ctx.lineWidth = 1;
  ctx.strokeRect(cx - 72, cy + 190, 144, 19);
  ctx.fillStyle = '#20140a';
  ctx.font = '700 9.5px "Mona Sans Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NO. 4 PLANETARY PULLER', cx, cy + 199.5);

  ctx.restore();
}

function drawCrankArm(hx, hy, px, py) {
  // Machined brass hub disc
  ctx.fillStyle = '#b4873e';
  ctx.beginPath();
  ctx.arc(hx, hy, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4e391b';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#f2d699';
  ctx.beginPath();
  ctx.arc(hx, hy, 7, 0, Math.PI * 2);
  ctx.fill();

  // Connecting brushed steel arm bar
  const ang = Math.atan2(py - hy, px - hx);
  const len = Math.hypot(px - hx, py - hy);
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(ang);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.roundRect(-8, -9 + 7, len + 16, 18, 9);
  ctx.fill();

  const mg = ctx.createLinearGradient(0, -10, 0, 10);
  mg.addColorStop(0, '#eef0f2');
  mg.addColorStop(0.5, '#9ea4aa');
  mg.addColorStop(1, '#585d63');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.roundRect(-8, -9, len + 16, 18, 9);
  ctx.fill();
  ctx.strokeStyle = '#383b40';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

function drawHookPin(x, y, labelColor) {
  // Heavy polished chrome hook pin protruding toward the viewer
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.beginPath();
  ctx.arc(x + 4, y + 6, 17, 0, Math.PI * 2);
  ctx.fill();

  const cg = ctx.createRadialGradient(x - 5, y - 5, 2, x, y, 17);
  cg.addColorStop(0, '#ffffff');
  cg.addColorStop(0.45, '#d6dce0');
  cg.addColorStop(0.85, '#686f75');
  cg.addColorStop(1, '#2f3338');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(x, y, 16, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = labelColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 8.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawGlossyLump(cx, cy, armA, armB, pal, lumpWeight) {
  // Plump heavy molten amber mass sagging smoothly around the starting hooks
  ctx.save();
  ctx.globalAlpha = lumpWeight;

  const mx = (armA.x + armB.x) * 0.5;
  const my = (armA.y + armB.y) * 0.5;
  const spread = Math.hypot(armB.x - armA.x, armB.y - armA.y) * 0.5;

  // Ambient drop shadow on backplate
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.ellipse(mx + 6, my + 24, 96 + spread * 0.5, 92, 0.08, 0, Math.PI * 2);
  ctx.fill();

  // Heavy glossy molten blob path
  const lg = ctx.createRadialGradient(mx - 28, my - 34, 18, mx, my + 12, 140);
  lg.addColorStop(0, rgbStr(pal.hi, 1));
  lg.addColorStop(0.32, rgbStr(pal.mid, 1));
  lg.addColorStop(0.78, rgbStr(pal.dark, 1));
  lg.addColorStop(1, 'rgba(64,18,6,1)');

  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.moveTo(mx - 74 - spread * 0.35, my - 22);
  ctx.bezierCurveTo(mx - 90, my - 108, mx + 92, my - 110, mx + 78 + spread * 0.35, my - 18);
  ctx.bezierCurveTo(mx + 108, my + 58, mx + 52, my + 132, mx + 6, my + 124);
  ctx.bezierCurveTo(mx - 48, my + 136, mx - 106, my + 66, mx - 74 - spread * 0.35, my - 22);
  ctx.closePath();
  ctx.fill();

  // Thick glossy syrup drip lip at bottom
  ctx.fillStyle = rgbStr(pal.dark, 0.65);
  ctx.beginPath();
  ctx.ellipse(mx, my + 98, 34, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Razor-sharp wet caramel specular ribbons
  ctx.strokeStyle = 'rgba(255,244,218,0.88)';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(mx - 48, my - 46);
  ctx.quadraticCurveTo(mx - 16, my - 78, mx + 34, my - 56);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,250,235,0.72)';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(mx - 58, my + 6);
  ctx.quadraticCurveTo(mx - 36, my + 48, mx - 6, my + 68);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,246,220,0.55)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(mx + 38, my - 12, 18, -0.8, 0.6);
  ctx.stroke();

  // Soft rising heat shimmer wisps above molten sugar
  ctx.strokeStyle = 'rgba(255,222,175,0.22)';
  ctx.lineWidth = 2;
  for (let w = -1; w <= 1; w++) {
    const wx = mx + w * 42;
    ctx.beginPath();
    ctx.moveTo(wx, my - 102);
    ctx.bezierCurveTo(wx - 12, my - 130, wx + 12, my - 154, wx - 4, my - 182);
    ctx.stroke();
  }

  ctx.restore();
}

function drawTaffyRibbon(x1, y1, cx1, cy1, cx2, cy2, x2, y2, width, pal, silkLevel) {
  // Multi-layered volumetric sugar ribbon: shadow -> base -> core -> satin sheen
  ctx.lineCap = 'round';

  // Drop shadow on recess plate
  ctx.strokeStyle = 'rgba(0,0,0,0.34)';
  ctx.lineWidth = width + 4;
  ctx.beginPath();
  ctx.moveTo(x1 + 5, y1 + 9);
  ctx.bezierCurveTo(cx1 + 5, cy1 + 9, cx2 + 5, cy2 + 9, x2 + 5, y2 + 9);
  ctx.stroke();

  // Dark contour border
  ctx.strokeStyle = rgbStr(pal.dark, 0.96);
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.bezierCurveTo(cx1, cy1, cx2, cy2, x2, y2);
  ctx.stroke();

  // Main body tone
  ctx.strokeStyle = rgbStr(pal.mid, 0.98);
  ctx.lineWidth = width * 0.78;
  ctx.stroke();

  // Inner luminous highlight ribbon
  ctx.strokeStyle = rgbStr(pal.hi, 0.7 + silkLevel * 0.28);
  ctx.lineWidth = width * (0.28 + silkLevel * 0.14);
  ctx.beginPath();
  ctx.moveTo(x1, y1 - width * 0.1);
  ctx.bezierCurveTo(
    cx1,
    cy1 - width * 0.12,
    cx2,
    cy2 - width * 0.12,
    x2,
    y2 - width * 0.1,
  );
  ctx.stroke();

  // Fine silky longitudinal pearl striations appearing after repeated folding
  if (silkLevel > 0.18) {
    ctx.strokeStyle = `rgba(255,255,255,${0.22 + 0.42 * silkLevel})`;
    ctx.lineWidth = 1.15;
    for (let s = -2; s <= 2; s++) {
      const off = s * (width * 0.13);
      ctx.beginPath();
      ctx.moveTo(x1, y1 + off);
      ctx.bezierCurveTo(cx1, cy1 + off * 0.65, cx2, cy2 + off * 0.65, x2, y2 + off);
      ctx.stroke();
    }
  }
}

function drawStretchedTaffy(cx, cy, armA, armB, p, pal) {
  const stretchAmt = smooth(0.1, 0.52, p);
  const braidAmt = smooth(0.55, 1.0, p);
  const lumpWeight = 1 - smooth(0.12, 0.44, p);

  // Midpoint anchor pin where sugar folds over itself each cycle
  const pinX = cx;
  const pinY = cy;

  // Phase 1: Glossy lump fading out smoothly as arms pull apart
  if (lumpWeight > 0.01) {
    drawGlossyLump(cx, cy, armA, armB, pal, lumpWeight);
  }

  // Phase 2 & 3: Crossed stretched loops -> braided pale satin rope
  if (stretchAmt > 0.01) {
    ctx.save();
    ctx.globalAlpha = stretchAmt;

    // Crossed figure-8 outer loops connecting hook A -> central pin -> hook B
    const wMain = lerp(42, 34, braidAmt);
    const wSub = lerp(26, 22, braidAmt);

    // Lower sagging catenary fold loops
    drawTaffyRibbon(
      armA.x,
      armA.y,
      armA.x - 16,
      armA.y + 84 * (1 - braidAmt * 0.45),
      pinX - 38,
      pinY + 92 * (1 - braidAmt * 0.45),
      pinX,
      pinY,
      wSub,
      pal,
      braidAmt,
    );
    drawTaffyRibbon(
      armB.x,
      armB.y,
      armB.x + 16,
      armB.y + 84 * (1 - braidAmt * 0.45),
      pinX + 38,
      pinY + 92 * (1 - braidAmt * 0.45),
      pinX,
      pinY,
      wSub,
      pal,
      braidAmt,
    );

    // Diagonal crossed X-strands folding over the center pin
    drawTaffyRibbon(
      armA.x,
      armA.y - 8,
      lerp(armA.x, pinX, 0.45),
      armA.y - 68 * (1 - braidAmt * 0.35),
      lerp(pinX, armB.x, 0.45),
      armB.y + 52 * (1 - braidAmt * 0.4),
      armB.x,
      armB.y + 6,
      wMain,
      pal,
      braidAmt,
    );

    drawTaffyRibbon(
      armA.x,
      armA.y + 8,
      lerp(armA.x, pinX, 0.5),
      armA.y + 52 * (1 - braidAmt * 0.35),
      lerp(pinX, armB.x, 0.5),
      armB.y - 68 * (1 - braidAmt * 0.4),
      armB.x,
      armB.y - 6,
      wMain,
      pal,
      braidAmt,
    );

    // Smooth taut braided satin rope spanning cleanly between the two hook pins
    if (braidAmt > 0.05) {
      ctx.save();
      ctx.globalAlpha = braidAmt;

      // Soft ambient shadow directly underneath the finished satin rope
      ctx.strokeStyle = 'rgba(0,0,0,0.42)';
      ctx.lineWidth = 48;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(armA.x + 4, armA.y + 10);
      ctx.lineTo(armB.x + 4, armB.y + 10);
      ctx.stroke();

      // Draw continuous dual-strand sinusoidal satin braid (back strand then front strand)
      const segs = 48;
      for (let pass = 0; pass < 2; pass++) {
        const sign = pass === 0 ? -1 : 1;
        ctx.beginPath();
        for (let i = 0; i <= segs; i++) {
          const u = i / segs;
          const bx = lerp(armA.x, armB.x, u);
          const by = lerp(armA.y, armB.y, u);
          const dx = armB.x - armA.x;
          const dy = armB.y - armA.y;
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len;
          const ny = dx / len;
          const env = Math.sin(u * Math.PI);
          const wave = Math.sin(u * Math.PI * 5) * 18 * env * sign;
          const sx = bx + nx * wave;
          const sy = by + ny * wave;
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        // Subtle contour shadow
        ctx.strokeStyle = pass === 0 ? rgbStr(pal.dark, 0.94) : rgbStr(pal.dark, 0.72);
        ctx.lineWidth = 30;
        ctx.stroke();
        // Smooth pearlescent body
        ctx.strokeStyle = pass === 0 ? rgbStr(mixRgb(pal.dark, pal.mid, 0.65), 1) : rgbStr(pal.mid, 1);
        ctx.lineWidth = 24;
        ctx.stroke();
        // Satin anisotropic sheen ribbon
        ctx.strokeStyle = rgbStr(pal.hi, pass === 0 ? 0.65 : 0.95);
        ctx.lineWidth = 9;
        ctx.stroke();
        // Razor silk micro-line
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Delicate curled satin ribbon tails at both hook collars
      ctx.strokeStyle = rgbStr(pal.hi, 0.92);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(armA.x - 10, armA.y + 4, 24, 0.4, 3.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(armB.x + 10, armB.y - 4, 24, -2.8, 0.2);
      ctx.stroke();

      ctx.restore();
    }

    // Thick wrap collars looping snugly around both hook pins
    const collarPal = rgbStr(pal.mid, 1);
    ctx.strokeStyle = rgbStr(pal.dark, 0.85);
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.arc(armA.x, armA.y, 17, Math.PI * 0.45, Math.PI * 1.55);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(armB.x, armB.y, 17, -Math.PI * 0.55, Math.PI * 0.55);
    ctx.stroke();
    ctx.strokeStyle = collarPal;
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.arc(armA.x, armA.y, 17, Math.PI * 0.45, Math.PI * 1.55);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(armB.x, armB.y, 17, -Math.PI * 0.55, Math.PI * 0.55);
    ctx.stroke();

    // Iridescent micro-sparkle sheen along pulled satin rope
    const glintCount = Math.floor(8 + braidAmt * 18);
    for (let i = 0; i < glintCount; i++) {
      const sp = sparkles[i];
      const u = (i + 0.5) / glintCount;
      const gx = lerp(armA.x, armB.x, u) + Math.sin(i * 4.2 + p * 8) * 18;
      const gy = lerp(armA.y, armB.y, u) + Math.cos(i * 3.1) * 18;
      const sz = (12 + sp.r * 5) * (0.4 + braidAmt * 0.7);
      ctx.globalAlpha = 0.25 + 0.35 * braidAmt;
      ctx.drawImage(sheenSprite, gx - sz * 0.5, gy - sz * 0.5, sz, sz);
    }

    ctx.restore();
  }
}

function render(p) {
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  ctx.fillStyle = '#120d11';
  ctx.fillRect(0, 0, viewW, viewH);

  const scale = Math.max(viewW / REF_W, viewH / REF_H);
  const ox = (viewW - REF_W * scale) * 0.5;
  const oy = (viewH - REF_H * scale) * 0.5;
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  drawBackdrop(p);

  const cx = 805;
  const cy = 352;

  // Arm positions evolve clearly across the 3 key frames:
  // p=0 -> close central huddle around glossy lump
  // p=0.5 -> diagonal extended pull mid-orbit
  // p=1.0 -> full wide taut horizontal-diagonal stance holding pale satin braided rope
  const orbitAngle = p * Math.PI * 5;
  const spread = lerp(64, 186, smooth(0.0, 0.92, p));
  const tilt = p < 0.15 ? 0.12 : p < 0.72 ? -0.44 * Math.sin(p * Math.PI) : 0.16;

  // Subtle reciprocating planetary swing added on top of the clear progression spread
  const osc = Math.sin(orbitAngle) * (1 - smooth(0.85, 1.0, p)) * 18;
  const armA = {
    hubX: cx - 122,
    hubY: cy - 118,
    x: cx - Math.cos(tilt) * spread - osc,
    y: cy - Math.sin(tilt) * spread - Math.sin(orbitAngle) * 14 * (1 - p * 0.7),
  };
  const armB = {
    hubX: cx + 122,
    hubY: cy + 118,
    x: cx + Math.cos(tilt) * spread + osc,
    y: cy + Math.sin(tilt) * spread + Math.sin(orbitAngle) * 14 * (1 - p * 0.7),
  };

  const pal = taffyPalette(p);

  drawMachineChassis(cx, cy, armA, armB);
  drawStretchedTaffy(cx, cy, armA, armB, p, pal);

  // Foreground polished chrome hook pins + central pin cap
  drawHookPin(armA.x, armA.y, 'rgba(208,164,88,0.65)');
  drawHookPin(armB.x, armB.y, 'rgba(208,164,88,0.65)');
  drawHookPin(cx, cy, 'rgba(255,232,188,0.55)');

  // Update readout card
  const cycles = Math.round(p * CYCLES_TOTAL);
  const air = Math.round(lerp(2, 64, p));
  elCycles.textContent = `${cycles} / ${CYCLES_TOTAL}`;
  elAir.textContent = `${air}%`;
  elBar.style.width = `${Math.round(p * 100)}%`;
  elSwatch.style.background = rgbStr(pal.mid, 1);

  if (p < 0.22) {
    elState.textContent = 'GLOSSY LUMP';
  } else if (p < 0.72) {
    elState.textContent = 'STRETCHED LOOPS';
  } else {
    elState.textContent = 'PALE SATIN ROPE';
  }

  ctx.restore();
}

async function init() {
  await Promise.all([
    document.fonts.load('600 46px "Lora Var"'),
    document.fonts.load('700 14px "Mona Sans Var"'),
    document.fonts.load('500 13px "Inter Var"'),
  ]);
  buildAssets();
  buildSparkles();
  resize();
  window.addEventListener('resize', () => {
    resize();
    render(proxy.p);
  });

  render(0);

  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: reducedMotion ? 0 : SCRUB_TIME,
    },
    onUpdate: () => render(proxy.p),
  });
}

init();
