import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const WORD = 'WOVEN';
const DEW_DENSITY = 1.0;

const canvas = document.getElementById('web-canvas');
const ctx = canvas.getContext('2d');

const phaseEl = document.getElementById('phase-val');
const silkEl = document.getElementById('silk-val');
const dewEl = document.getElementById('dew-val');
const captionEl = document.getElementById('caption-copy');
const clockEl = document.getElementById('dawn-clock');
const fillEl = document.getElementById('progress-fill');

// Pre-render one reusable crystal dew glow sprite offscreen (fast compositing)
const glowCanvas = document.createElement('canvas');
glowCanvas.width = 64;
glowCanvas.height = 64;
const gctx = glowCanvas.getContext('2d');
const grad = gctx.createRadialGradient(32, 32, 1, 32, 32, 30);
grad.addColorStop(0.0, 'rgba(255, 250, 232, 0.96)');
grad.addColorStop(0.24, 'rgba(255, 232, 185, 0.56)');
grad.addColorStop(0.55, 'rgba(244, 196, 138, 0.16)');
grad.addColorStop(1.0, 'rgba(244, 196, 138, 0)');
gctx.fillStyle = grad;
gctx.fillRect(0, 0, 64, 64);

// Cool pearl dew glow sprite
const coolGlowCanvas = document.createElement('canvas');
coolGlowCanvas.width = 64;
coolGlowCanvas.height = 64;
const cctx = coolGlowCanvas.getContext('2d');
const cgrad = cctx.createRadialGradient(32, 32, 1, 32, 32, 30);
cgrad.addColorStop(0.0, 'rgba(240, 248, 255, 0.92)');
cgrad.addColorStop(0.25, 'rgba(198, 224, 244, 0.48)');
cgrad.addColorStop(0.55, 'rgba(148, 188, 222, 0.14)');
cgrad.addColorStop(1.0, 'rgba(148, 188, 222, 0)');
cctx.fillStyle = cgrad;
cctx.fillRect(0, 0, 64, 64);

function buildEllipseStroke(cx, cy, rx, ry, steps = 28) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const a = -Math.PI / 2 + (i / steps) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
}

// Single-line architectural glyph stroke definitions in unit box [0..1, 0..1]
const GLYPHS = {
  W: {
    w: 1.18,
    strokes: [
      [
        [0.02, 0.02],
        [0.24, 0.98],
        [0.50, 0.34],
        [0.76, 0.98],
        [0.98, 0.02],
      ],
    ],
  },
  O: {
    w: 0.96,
    strokes: [buildEllipseStroke(0.50, 0.50, 0.44, 0.48, 30)],
  },
  V: {
    w: 0.96,
    strokes: [
      [
        [0.04, 0.02],
        [0.50, 0.98],
        [0.96, 0.02],
      ],
    ],
  },
  E: {
    w: 0.84,
    strokes: [
      [
        [0.90, 0.02],
        [0.12, 0.02],
        [0.12, 0.98],
        [0.92, 0.98],
      ],
      [
        [0.12, 0.50],
        [0.76, 0.50],
      ],
    ],
  },
  N: {
    w: 0.92,
    strokes: [
      [
        [0.10, 0.98],
        [0.10, 0.02],
        [0.90, 0.98],
        [0.90, 0.02],
      ],
    ],
  },
};

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smooth(t) {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpColor(rgbA, rgbB, t) {
  const r = Math.round(lerp(rgbA[0], rgbB[0], t));
  const g = Math.round(lerp(rgbA[1], rgbB[1], t));
  const b = Math.round(lerp(rgbA[2], rgbB[2], t));
  return `rgb(${r},${g},${b})`;
}

// Deterministic pseudo-random helper
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

let width = 1280;
let height = 720;
let dpr = 1;
let wordStrokes = []; // [{ pts: [{x,y,d}], len, startD, endD, glyphIdx }]
let totalSilkLen = 1;
let dewBeads = []; // pre-computed along letterforms + bridge lines
let anchorLines = []; // guy lines from word corners to branches
let branchTips = { left: [], right: [] };

function buildGeometry() {
  const compact = width < 720;
  const wordH = compact ? height * 0.30 : Math.min(height * 0.35, 250);
  const gapFrac = 0.24;
  const totalUnitW = WORD.split('').reduce((sum, ch, i) => sum + GLYPHS[ch].w + (i > 0 ? gapFrac : 0), 0);
  const maxSpanW = compact ? width * 0.72 : width * 0.68;
  const unitScale = Math.min(wordH, maxSpanW / totalUnitW);
  const actualW = totalUnitW * unitScale;
  const startX = (width - actualW) / 2;
  const startY = (height - unitScale) / 2 + (compact ? 6 : 8);

  wordStrokes = [];
  let cursorX = startX;
  let runningLen = 0;

  // Branch anchor nodes along left & right edges (outside the letter zone)
  branchTips = {
    left: [
      { x: width * 0.085, y: height * 0.16 },
      { x: width * 0.115, y: height * 0.34 },
      { x: width * 0.095, y: height * 0.56 },
      { x: width * 0.075, y: height * 0.78 },
    ],
    right: [
      { x: width * 0.915, y: height * 0.15 },
      { x: width * 0.885, y: height * 0.35 },
      { x: width * 0.905, y: height * 0.57 },
      { x: width * 0.925, y: height * 0.79 },
    ],
  };

  WORD.split('').forEach((ch, gi) => {
    const def = GLYPHS[ch];
    def.strokes.forEach((raw) => {
      const pts = [];
      let len = 0;
      for (let i = 0; i < raw.length; i++) {
        const px = cursorX + raw[i][0] * def.w * unitScale;
        const py = startY + raw[i][1] * unitScale;
        if (i > 0) {
          const dx = px - pts[i - 1].x;
          const dy = py - pts[i - 1].y;
          len += Math.hypot(dx, dy);
        }
        pts.push({ x: px, y: py, d: len });
      }
      wordStrokes.push({
        pts,
        len,
        startD: runningLen,
        endD: runningLen + len,
        glyphIdx: gi,
      });
      runningLen += len;
    });
    cursorX += (def.w + gapFrac) * unitScale;
  });
  totalSilkLen = Math.max(1, runningLen);

  // Evaluate exact point along quadratic Bezier bridge thread at parameter t
  function evalQuad(a, b, c, t) {
    const omt = 1 - t;
    return {
      x: omt * omt * a.x + 2 * omt * t * b.x + t * t * c.x,
      y: omt * omt * a.y + 2 * omt * t * b.y + t * t * c.y,
    };
  }

  // Approximate bridge curve y for a given screen x (binary search on monotonic x)
  function bridgePointAtX(a, b, c, targetX) {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) * 0.5;
      if (evalQuad(a, b, c, mid).x < targetX) lo = mid;
      else hi = mid;
    }
    return evalQuad(a, b, c, (lo + hi) * 0.5);
  }

  // Structural anchor guy-lines connecting word vertices precisely to curved bridge threads & branches
  const topY = startY;
  const botY = startY + unitScale;
  const midX = width * 0.5;
  const upBridge = { a: branchTips.left[0], b: { x: midX, y: topY - 46 }, c: branchTips.right[0], bridge: true };
  const loBridge = { a: branchTips.left[3], b: { x: midX, y: botY + 46 }, c: branchTips.right[3], bridge: true };

  // Compute exact vertex anchors for each letter
  const vW_L = wordStrokes[0].pts[0];
  const vW_BL = wordStrokes[0].pts[1];
  const vW_BR = wordStrokes[0].pts[3];
  const vW_R = wordStrokes[0].pts[4];
  const vO_top = wordStrokes[1].pts[0];
  const vO_bot = wordStrokes[1].pts[Math.floor(wordStrokes[1].pts.length / 2)];
  const vV_L = wordStrokes[2].pts[0];
  const vV_B = wordStrokes[2].pts[1];
  const vV_R = wordStrokes[2].pts[2];
  const vE_TR = wordStrokes[3].pts[0];
  const vE_TL = wordStrokes[3].pts[1];
  const vE_BL = wordStrokes[3].pts[2];
  const vE_BR = wordStrokes[3].pts[3];
  const vN_BL = wordStrokes[5].pts[0];
  const vN_TL = wordStrokes[5].pts[1];
  const vN_BR = wordStrokes[5].pts[2];
  const vN_TR = wordStrokes[5].pts[3];

  anchorLines = [
    // Primary upper & lower bridge threads spanning between left and right branches
    upBridge,
    loBridge,
    // Left flank guy-lines anchored directly to W
    { a: branchTips.left[0], b: vW_L, bridge: false },
    { a: branchTips.left[1], b: { x: (vW_L.x + vW_BL.x) * 0.5, y: (vW_L.y + vW_BL.y) * 0.5 }, bridge: false },
    { a: branchTips.left[2], b: vW_BL, bridge: false },
    { a: branchTips.left[3], b: vW_BR, bridge: false },
    // Right flank guy-lines anchored directly to N
    { a: branchTips.right[0], b: vN_TR, bridge: false },
    { a: branchTips.right[1], b: { x: (vN_TR.x + vN_BR.x) * 0.5, y: (vN_TR.y + vN_BR.y) * 0.45 }, bridge: false },
    { a: branchTips.right[2], b: vN_BR, bridge: false },
    { a: branchTips.right[3], b: vN_BR, bridge: false },
    // Vertical suspension guys EXACTLY joining upper bridge curve to letter top vertices
    { a: vW_R, b: bridgePointAtX(upBridge.a, upBridge.b, upBridge.c, vW_R.x), bridge: false },
    { a: vO_top, b: bridgePointAtX(upBridge.a, upBridge.b, upBridge.c, vO_top.x), bridge: false },
    { a: vV_L, b: bridgePointAtX(upBridge.a, upBridge.b, upBridge.c, vV_L.x), bridge: false },
    { a: vV_R, b: bridgePointAtX(upBridge.a, upBridge.b, upBridge.c, vV_R.x), bridge: false },
    { a: vE_TL, b: bridgePointAtX(upBridge.a, upBridge.b, upBridge.c, vE_TL.x), bridge: false },
    { a: vE_TR, b: bridgePointAtX(upBridge.a, upBridge.b, upBridge.c, vE_TR.x), bridge: false },
    { a: vN_TL, b: bridgePointAtX(upBridge.a, upBridge.b, upBridge.c, vN_TL.x), bridge: false },
    // Vertical suspension guys EXACTLY joining lower bridge curve to letter bottom vertices
    { a: vW_BR, b: bridgePointAtX(loBridge.a, loBridge.b, loBridge.c, vW_BR.x), bridge: false },
    { a: vO_bot, b: bridgePointAtX(loBridge.a, loBridge.b, loBridge.c, vO_bot.x), bridge: false },
    { a: vV_B, b: bridgePointAtX(loBridge.a, loBridge.b, loBridge.c, vV_B.x), bridge: false },
    { a: vE_BL, b: bridgePointAtX(loBridge.a, loBridge.b, loBridge.c, vE_BL.x), bridge: false },
    { a: vE_BR, b: bridgePointAtX(loBridge.a, loBridge.b, loBridge.c, vE_BR.x), bridge: false },
    { a: vN_BL, b: bridgePointAtX(loBridge.a, loBridge.b, loBridge.c, vN_BL.x), bridge: false },
  ];

  // Pre-compute deterministic glittering dew beads along EVERY letter stroke + anchor guys
  dewBeads = [];
  const baseSpacing = (compact ? 11 : 13.5) / DEW_DENSITY;
  let beadIdx = 0;

  wordStrokes.forEach((stroke) => {
    const count = Math.max(4, Math.floor(stroke.len / baseSpacing));
    for (let i = 0; i <= count; i++) {
      const dist = (i / count) * stroke.len;
      const pos = sampleStroke(stroke, dist);
      const rHash = hash(beadIdx * 3.17 + 1.3);
      const isHero = rHash > 0.84;
      const radius = isHero ? 3.8 + hash(beadIdx * 7.1) * 1.6 : 1.35 + rHash * 2.1;
      dewBeads.push({
        x: pos.x + (hash(beadIdx * 2.3) - 0.5) * 1.6,
        y: pos.y + (hash(beadIdx * 5.9) - 0.5) * 1.8,
        r: radius,
        hero: isHero,
        warm: hash(beadIdx * 11.7) > 0.38,
        delay: hash(beadIdx * 4.9) * 0.65,
        kind: 'word',
        strokeDistFrac: (stroke.startD + dist) / totalSilkLen,
      });
      beadIdx++;
    }
  });

  // Also sprinkle smaller dew droplets along the upper/lower bridge threads & guy-lines
  anchorLines.forEach((line, li) => {
    const segs = line.bridge ? 16 : 6;
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      let px, py;
      if (line.c) {
        const omt = 1 - t;
        px = omt * omt * line.a.x + 2 * omt * t * line.b.x + t * t * line.c.x;
        py = omt * omt * line.a.y + 2 * omt * t * line.b.y + t * t * line.c.y;
      } else {
        px = lerp(line.a.x, line.b.x, t);
        py = lerp(line.a.y, line.b.y, t);
      }
      const rHash = hash(beadIdx * 9.3 + li);
      dewBeads.push({
        x: px,
        y: py,
        r: rHash > 0.82 ? 2.9 : 1.2 + rHash * 1.2,
        hero: rHash > 0.90,
        warm: rHash > 0.4,
        delay: hash(beadIdx * 6.1) * 0.72,
        kind: 'anchor',
        strokeDistFrac: 0,
      });
      beadIdx++;
    }
  });
}

function sampleStroke(stroke, dist) {
  const pts = stroke.pts;
  const clamped = Math.max(0, Math.min(stroke.len, dist));
  for (let i = 1; i < pts.length; i++) {
    if (clamped <= pts[i].d || i === pts.length - 1) {
      const p0 = pts[i - 1];
      const p1 = pts[i];
      const segLen = Math.max(0.0001, p1.d - p0.d);
      const t = (clamped - p0.d) / segLen;
      return {
        x: lerp(p0.x, p1.x, t),
        y: lerp(p0.y, p1.y, t),
        angle: Math.atan2(p1.y - p0.y, p1.x - p0.x),
      };
    }
  }
  return { x: pts[0].x, y: pts[0].y, angle: 0 };
}

function sampleGlobalSilk(globalDist) {
  const d = Math.max(0, Math.min(totalSilkLen, globalDist));
  for (let i = 0; i < wordStrokes.length; i++) {
    const s = wordStrokes[i];
    if (d <= s.endD || i === wordStrokes.length - 1) {
      return sampleStroke(s, d - s.startD);
    }
  }
  return { x: width * 0.5, y: height * 0.5, angle: 0 };
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  buildGeometry();
}

// Draw shifting pre-dawn -> rose twilight -> amber sunrise atmosphere
function drawDawnSky(p) {
  // Three rich color stops smoothly interpolated across p = 0 -> 0.5 -> 1.0
  const zenith0 = [11, 21, 32],   zenith1 = [24, 34, 52],   zenith2 = [34, 48, 68];
  const mid0    = [22, 39, 53],   mid1    = [49, 54, 72],   mid2    = [82, 78, 92];
  const horiz0  = [37, 56, 68],   horiz1  = [118, 76, 74],  horiz2  = [212, 134, 82];

  const t1 = smooth(p * 2);
  const t2 = smooth((p - 0.5) * 2);
  const cTop = p < 0.5 ? lerpColor(zenith0, zenith1, t1) : lerpColor(zenith1, zenith2, t2);
  const cMid = p < 0.5 ? lerpColor(mid0, mid1, t1) : lerpColor(mid1, mid2, t2);
  const cHor = p < 0.5 ? lerpColor(horiz0, horiz1, t1) : lerpColor(horiz1, horiz2, t2);

  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0.0, cTop);
  sky.addColorStop(0.56, cMid);
  sky.addColorStop(1.0, cHor);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // Subtle sun disc glow lifting low along the horizon behind the mist
  const sunStrength = smooth((p - 0.25) / 0.75);
  if (sunStrength > 0.01) {
    const sx = width * 0.62;
    const sy = height * lerp(0.96, 0.78, sunStrength);
    const sr = Math.max(width, height) * (0.28 + sunStrength * 0.24);
    const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, sr);
    sg.addColorStop(0.0, `rgba(255, 232, 182, ${0.42 * sunStrength})`);
    sg.addColorStop(0.32, `rgba(240, 152, 92, ${0.24 * sunStrength})`);
    sg.addColorStop(1.0, 'rgba(240, 152, 92, 0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, width, height);
  }

  // Soft distant morning ridge silhouettes grounding the scene
  ctx.save();
  ctx.fillStyle = lerpColor([14, 24, 34], [52, 42, 46], p);
  ctx.globalAlpha = 0.52;
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, height * 0.84);
  ctx.quadraticCurveTo(width * 0.22, height * 0.76, width * 0.45, height * 0.86);
  ctx.quadraticCurveTo(width * 0.72, height * 0.91, width, height * 0.79);
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = lerpColor([9, 17, 24], [32, 27, 30], p);
  ctx.globalAlpha = 0.68;
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, height * 0.90);
  ctx.quadraticCurveTo(width * 0.30, height * 0.84, width * 0.60, height * 0.92);
  ctx.quadraticCurveTo(width * 0.84, height * 0.95, width, height * 0.86);
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Soft dark vignette band directly behind the center word so bright silk always pops sharply
  ctx.save();
  const vig = ctx.createRadialGradient(width * 0.5, height * 0.49, width * 0.08, width * 0.5, height * 0.49, width * 0.52);
  vig.addColorStop(0.0, 'rgba(10, 16, 26, 0.38)');
  vig.addColorStop(1.0, 'rgba(10, 16, 26, 0)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  // Soft ambient dawn dust motes fading in with light
  if (p > 0.35) {
    const moteAlpha = smooth((p - 0.35) / 0.5);
    ctx.save();
    for (let i = 0; i < 24; i++) {
      const mx = hash(i * 19.3) * width;
      const my = hash(i * 7.7) * height * 0.88 - p * 18;
      const mr = 1.2 + hash(i * 3.9) * 2.2;
      ctx.fillStyle = `rgba(255, 232, 190, ${(0.08 + hash(i * 5.1) * 0.14) * moteAlpha})`;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

// Draw smooth organic cedar branch silhouettes framing left & right edges cleanly
function drawBranches(p) {
  const rimAlpha = 0.09 + p * 0.38;
  const rimColor = `rgba(248, 192, 128, ${rimAlpha})`;

  function drawTwigCluster(x, y, dir, angleBase, scale = 1) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let n = -4; n <= 4; n++) {
      const a = angleBase + n * 0.21;
      const len = (14 + Math.abs(Math.sin(n * 1.9 + 0.4)) * 16) * scale;
      ctx.strokeStyle = '#0c1116';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(
        x + Math.cos(a - 0.12) * len * 0.55 * dir,
        y + Math.sin(a - 0.12) * len * 0.55,
        x + Math.cos(a) * len * dir,
        y + Math.sin(a) * len
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  function strokeCurveBranch(x0, y0, cx1, cy1, cx2, cy2, x1, y1, w, rimSide) {
    ctx.save();
    ctx.strokeStyle = '#0b1015';
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(cx1, cy1, cx2, cy2, x1, y1);
    ctx.stroke();

    // Subtle warm bark rim facing dawn sky
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = Math.max(1.1, w * 0.18);
    ctx.beginPath();
    ctx.moveTo(x0 + rimSide, y0);
    ctx.bezierCurveTo(cx1 + rimSide, cy1, cx2 + rimSide, cy2, x1 + rimSide, y1);
    ctx.stroke();
    ctx.restore();
  }

  function strokeTwig(x0, y0, x1, y1, w, rimSide) {
    const mx = (x0 + x1) * 0.5;
    const my = (y0 + y1) * 0.5 - 6;
    ctx.save();
    ctx.strokeStyle = '#0b1015';
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(mx, my, x1, y1);
    ctx.stroke();

    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x0 + rimSide, y0 - 1.5);
    ctx.quadraticCurveTo(mx + rimSide, my - 1.5, x1, y1 - 1.2);
    ctx.stroke();
    ctx.restore();
  }

  // Left flowing organic cedar bough
  strokeCurveBranch(
    -24, height * 0.04,
    width * 0.055, height * 0.24,
    width * 0.088, height * 0.58,
    -18, height * 0.99,
    22, 4.5
  );
  // Left twigs seamlessly reaching anchor nodes
  strokeTwig(width * 0.025, height * 0.17, branchTips.left[0].x, branchTips.left[0].y, 6.2, 1.5);
  strokeTwig(width * 0.055, height * 0.36, branchTips.left[1].x, branchTips.left[1].y, 5.2, 1.5);
  strokeTwig(width * 0.058, height * 0.57, branchTips.left[2].x, branchTips.left[2].y, 5.2, 1.5);
  strokeTwig(width * 0.028, height * 0.79, branchTips.left[3].x, branchTips.left[3].y, 5.8, 1.5);

  drawTwigCluster(branchTips.left[0].x - 16, branchTips.left[0].y - 4, -1, -0.45, 1.15);
  drawTwigCluster(branchTips.left[1].x - 16, branchTips.left[1].y + 2, -1, 0.2, 1.0);
  drawTwigCluster(branchTips.left[2].x - 16, branchTips.left[2].y + 6, -1, 0.35, 1.0);
  drawTwigCluster(branchTips.left[3].x - 14, branchTips.left[3].y + 4, -1, -0.25, 1.1);

  // Right flowing organic cedar bough
  strokeCurveBranch(
    width + 24, height * 0.03,
    width * 0.945, height * 0.25,
    width * 0.912, height * 0.59,
    width + 18, height * 0.98,
    23, -4.5
  );
  // Right twigs seamlessly reaching anchor nodes
  strokeTwig(width * 0.975, height * 0.16, branchTips.right[0].x, branchTips.right[0].y, 6.2, -1.5);
  strokeTwig(width * 0.945, height * 0.36, branchTips.right[1].x, branchTips.right[1].y, 5.2, -1.5);
  strokeTwig(width * 0.942, height * 0.58, branchTips.right[2].x, branchTips.right[2].y, 5.2, -1.5);
  strokeTwig(width * 0.972, height * 0.80, branchTips.right[3].x, branchTips.right[3].y, 5.8, -1.5);

  drawTwigCluster(branchTips.right[0].x + 16, branchTips.right[0].y - 4, 1, -0.45, 1.15);
  drawTwigCluster(branchTips.right[1].x + 16, branchTips.right[1].y + 2, 1, 0.2, 1.0);
  drawTwigCluster(branchTips.right[2].x + 16, branchTips.right[2].y + 6, 1, 0.35, 1.0);
  drawTwigCluster(branchTips.right[3].x + 14, branchTips.right[3].y + 4, 1, -0.25, 1.1);
}

// Draw structural anchor bridge lines and guy-lines
function drawAnchorLines(p, dewLevel) {
  const guyAlpha = lerp(0.24, 0.56, smooth(p * 1.4)) + dewLevel * 0.22;
  ctx.save();
  ctx.lineCap = 'round';
  anchorLines.forEach((line) => {
    const isBridge = line.bridge;
    ctx.strokeStyle = dewLevel > 0.2
      ? `rgba(255, 240, 206, ${Math.min(0.88, isBridge ? guyAlpha * 1.15 : guyAlpha * 0.78)})`
      : `rgba(218, 232, 246, ${isBridge ? guyAlpha : guyAlpha * 0.62})`;
    ctx.lineWidth = isBridge ? 1.3 : 0.85;
    ctx.beginPath();
    ctx.moveTo(line.a.x, line.a.y);
    if (line.c) {
      ctx.quadraticCurveTo(line.b.x, line.b.y, line.c.x, line.c.y);
    } else {
      ctx.lineTo(line.b.x, line.b.y);
    }
    ctx.stroke();
  });

  // Subtle curved corner orb-web capture arcs once spinning begins
  const arcAlpha = smooth((p - 0.14) / 0.5) * 0.24;
  if (arcAlpha > 0.01) {
    ctx.strokeStyle = dewLevel > 0.3
      ? `rgba(255, 232, 186, ${arcAlpha * 1.35})`
      : `rgba(210, 228, 242, ${arcAlpha})`;
    ctx.lineWidth = 0.75;
    for (let ring = 0; ring < 3; ring++) {
      const rOff = 22 + ring * 20;
      ctx.beginPath();
      ctx.arc(branchTips.left[0].x, branchTips.left[0].y + 8, rOff, 0.15, 1.18);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(branchTips.right[0].x, branchTips.right[0].y + 8, rOff, Math.PI - 1.18, Math.PI - 0.15);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(branchTips.left[3].x, branchTips.left[3].y - 6, rOff, -1.18, -0.15);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(branchTips.right[3].x, branchTips.right[3].y - 6, rOff, Math.PI + 0.15, Math.PI + 1.18);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// Draw woven double-rail stabilimentum silk along the letterforms
function drawSilkWord(spinProgress, dewLevel) {
  const drawnDist = spinProgress * totalSilkLen;

  // Faint blueprint guide silk ahead of the spider (so the letterform tension feels planned)
  ctx.save();
  ctx.strokeStyle = 'rgba(202, 220, 236, 0.11)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 7]);
  wordStrokes.forEach((s) => {
    if (drawnDist < s.endD && spinProgress > 0.04) {
      ctx.beginPath();
      s.pts.forEach((pt, i) => {
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
    }
  });
  ctx.setLineDash([]);
  ctx.restore();

  if (spinProgress <= 0.005) return;

  const railOffset = width < 720 ? 3.2 : 4.8;

  wordStrokes.forEach((stroke) => {
    if (drawnDist <= stroke.startD) return;
    const localEnd = Math.min(stroke.len, drawnDist - stroke.startD);
    const step = width < 720 ? 7 : 9;
    const segCount = Math.max(2, Math.floor(localEnd / step));

    // Collect sampled centerline points + normals
    const samples = [];
    for (let i = 0; i <= segCount; i++) {
      const d = (i / segCount) * localEnd;
      const pt = sampleStroke(stroke, d);
      const nx = -Math.sin(pt.angle);
      const ny = Math.cos(pt.angle);
      samples.push({ x: pt.x, y: pt.y, nx, ny });
    }

    // Soft backlit atmospheric silk glow behind each woven letter
    ctx.save();
    ctx.strokeStyle = dewLevel > 0.25
      ? `rgba(255, 222, 166, ${0.14 + dewLevel * 0.18})`
      : 'rgba(218, 236, 250, 0.12)';
    ctx.lineWidth = railOffset * 3.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    samples.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    ctx.restore();

    // Fine zigzag stabilimentum truss silk lacing between the two parallel draglines
    ctx.save();
    ctx.strokeStyle = dewLevel > 0.2
      ? `rgba(255, 238, 206, ${0.42 + dewLevel * 0.25})`
      : 'rgba(226, 238, 248, 0.36)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    for (let i = 0; i < samples.length; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const px = samples[i].x + samples[i].nx * railOffset * side;
      const py = samples[i].y + samples[i].ny * railOffset * side;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();

    // Left & right taut silk rails
    ctx.save();
    ctx.strokeStyle = dewLevel > 0.25
      ? `rgba(255, 246, 228, ${0.78 + dewLevel * 0.2})`
      : 'rgba(240, 246, 252, 0.82)';
    ctx.lineWidth = 1.65;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    [-1, 1].forEach((side) => {
      ctx.beginPath();
      samples.forEach((p, i) => {
        const rx = p.x + p.nx * railOffset * side;
        const ry = p.y + p.ny * railOffset * side;
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      });
      ctx.stroke();
    });

    // Crisp bright core spine thread
    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = 0.55 + dewLevel * 0.35;
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    samples.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    ctx.restore();
  });
}

// Draw delicate 4-point optical sunbeam star glint
function drawStarGlint(x, y, size, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#fff9ea';
  ctx.lineWidth = 1.25;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-size, 0);
  ctx.lineTo(size, 0);
  ctx.moveTo(0, -size);
  ctx.lineTo(0, size);
  ctx.stroke();
  ctx.lineWidth = 0.8;
  const diag = size * 0.52;
  ctx.beginPath();
  ctx.moveTo(-diag, -diag);
  ctx.lineTo(diag, diag);
  ctx.moveTo(diag, -diag);
  ctx.lineTo(-diag, diag);
  ctx.stroke();
  ctx.restore();
}

// Draw glistening morning dew droplets with refraction & specular highlights
function drawDewBeads(dewLevel, spinProgress) {
  if (dewLevel <= 0.01) return;

  ctx.save();
  dewBeads.forEach((b) => {
    if (b.kind === 'word' && b.strokeDistFrac > spinProgress + 0.01) return;
    const appear = smooth((dewLevel - b.delay * 0.55) / 0.45);
    if (appear <= 0.01) return;

    const r = b.r * (0.35 + 0.65 * appear);
    const haloSize = r * (b.hero ? 7.8 : 4.8);
    const sprite = b.warm ? glowCanvas : coolGlowCanvas;

    ctx.globalAlpha = appear * (b.hero ? 0.92 : 0.66);
    ctx.drawImage(sprite, b.x - haloSize / 2, b.y - haloSize / 2, haloSize, haloSize);

    // Physical droplet sphere
    ctx.globalAlpha = appear;
    ctx.fillStyle = b.warm ? 'rgba(255, 244, 214, 0.86)' : 'rgba(222, 240, 255, 0.82)';
    ctx.beginPath();
    ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
    ctx.fill();

    // Warm golden bottom-rim caustic
    ctx.strokeStyle = b.warm ? 'rgba(255, 198, 112, 0.85)' : 'rgba(186, 224, 255, 0.72)';
    ctx.lineWidth = Math.max(0.7, r * 0.25);
    ctx.beginPath();
    ctx.arc(b.x, b.y, r * 0.82, 0.25, Math.PI - 0.25);
    ctx.stroke();

    // Crisp upper-left white specular highlight
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x - r * 0.30, b.y - r * 0.32, Math.max(0.7, r * 0.34), 0, Math.PI * 2);
    ctx.fill();

    if (b.hero && appear > 0.45) {
      drawStarGlint(b.x - r * 0.25, b.y - r * 0.28, r * 3.1, (appear - 0.3) * 0.95);
    }
  });
  ctx.restore();
}

// Draw graceful articulated orb weaver spider paying out silk
function drawSpider(x, y, angle, walkPhase, trailTo) {
  // Luminous fresh dragline connecting spinneret to active silk anchor
  if (trailTo) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 248, 228, 0.85)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(trailTo.x, trailTo.y);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle + Math.PI / 2);

  // Subtle rim aura so the dark spider reads clearly against twilight sky
  ctx.strokeStyle = 'rgba(255, 224, 176, 0.32)';
  ctx.lineWidth = 3.2;

  // 8 articulated legs (4 per side) with natural stepping oscillation
  const legPairs = [
    { baseY: -3, spread: 19, reach: -17, bend: -10 },
    { baseY: -1, spread: 21, reach: -6, bend: -2 },
    { baseY: 2,  spread: 18, reach: 9,  bend: 4 },
    { baseY: 4,  spread: 17, reach: 20, bend: 10 },
  ];

  legPairs.forEach((leg, li) => {
    [-1, 1].forEach((side) => {
      const stride = Math.sin(walkPhase + li * 1.4 + (side < 0 ? Math.PI : 0)) * 3.2;
      const kneeX = side * leg.spread * 0.68;
      const kneeY = leg.baseY + leg.bend + stride * 0.4;
      const footX = side * leg.spread;
      const footY = leg.baseY + leg.reach + stride;

      // Soft warm highlight outline
      ctx.strokeStyle = 'rgba(248, 208, 152, 0.35)';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(side * 2, leg.baseY);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(footX, footY);
      ctx.stroke();

      // Crisp dark leg silhouette
      ctx.strokeStyle = '#120e0b';
      ctx.lineWidth = 1.65;
      ctx.beginPath();
      ctx.moveTo(side * 2, leg.baseY);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(footX, footY);
      ctx.stroke();
    });
  });

  // Abdomen (teardrop with subtle amber dorsal cross marking)
  ctx.fillStyle = '#17110d';
  ctx.strokeStyle = 'rgba(245, 198, 136, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0, 7.5, 6.4, 8.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Warm garden-spider dorsal fleck
  ctx.fillStyle = '#d48d44';
  ctx.beginPath();
  ctx.ellipse(0, 7.0, 2.2, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cephalothorax
  ctx.fillStyle = '#120d0a';
  ctx.beginPath();
  ctx.ellipse(0, -3.5, 4.2, 4.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 224, 180, 0.48)';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  ctx.restore();
}

function render(progress) {
  const p = clamp01(progress);

  // Timeline choreography:
  // 0.00 -> 0.08: Empty blue-hour space between branches, faint bridge lines, spider perched on left twig
  // 0.08 -> 0.68: Orb weaver travels across spinning double-rail silk letterforms (W O V E N)
  // 0.62 -> 1.00: Sunrise breaks warm amber, dew beads sparkle across every strand & guy-line
  const spinP = smooth((p - 0.08) / 0.68);
  const dewP = smooth((p - 0.64) / 0.36);

  drawDawnSky(p);
  drawBranches(p);
  drawAnchorLines(p, dewP);
  drawSilkWord(spinP, dewP);
  drawDewBeads(dewP, spinP);

  // Position spider naturally along its journey
  if (p <= 0.08) {
    const idleX = branchTips.left[0].x + 22;
    const idleY = branchTips.left[0].y + 24;
    drawSpider(idleX, idleY, 0.5, 0, branchTips.left[0]);
  } else if (p < 0.78) {
    const tip = sampleGlobalSilk(spinP * totalSilkLen);
    drawSpider(tip.x, tip.y, tip.angle, p * 44, null);
  } else {
    // Spider retires gracefully toward upper-right branch perch as morning light catches the dew
    const retireT = smooth((p - 0.78) / 0.20);
    const lastTip = sampleGlobalSilk(totalSilkLen);
    const px = lerp(lastTip.x, branchTips.right[0].x - 24, retireT);
    const py = lerp(lastTip.y, branchTips.right[0].y + 26, retireT);
    drawSpider(px, py, lerp(lastTip.angle, -0.45, retireT), p * 20, lastTip);
  }

  // Editorial telemetry updates
  if (p < 0.10) {
    phaseEl.textContent = 'Bridge Lines';
    captionEl.textContent =
      'Two branches hold an empty span of blue-hour air. Anchor silk stretches across the gap before the first letter begins.';
  } else if (p < 0.64) {
    phaseEl.textContent = 'Spinning Silk';
    captionEl.textContent =
      'Moving stroke by stroke, the orb weaver laces double-rail draglines and cross-truss silk along the letterforms.';
  } else {
    phaseEl.textContent = 'Dew Beaded';
    captionEl.textContent =
      'Morning mist settles along every tensioned strand until the finished word hangs glittering in sunrise light.';
  }

  const silkMeters = 0.4 + spinP * 9.2;
  silkEl.textContent = `${silkMeters.toFixed(1)} m`;
  dewEl.textContent = `${Math.round(dewP * 100)}%`;

  const mins = Math.round(lerp(12, 49, p));
  const hourLabel = p < 0.28 ? 'BLUE HOUR' : p < 0.68 ? 'FIRST LIGHT' : 'SUNRISE';
  clockEl.textContent = `05:${String(mins).padStart(2, '0')} · ${hourLabel}`;
  fillEl.style.width = `${(p * 100).toFixed(2)}%`;
}

async function init() {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }
  resize();
  window.addEventListener('resize', () => {
    resize();
    render(proxy.p);
  });

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const proxy = { p: prefersReduced ? 1 : 0 };
  render(proxy.p);

  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: prefersReduced ? false : SCRUB,
    },
    onUpdate: () => render(proxy.p),
  });
}

init();
