import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const LOG_COUNT = 12;
const SCRUB_TIME = 0.65;
const MAX_DPR = 1.5;

const REF_W = 1280;
const REF_H = 720;

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

const elPhase = document.getElementById('st-phase');
const elFlow = document.getElementById('st-flow');
const elLogs = document.getElementById('st-logs');
const elNote = document.getElementById('st-note');
const elBar = document.getElementById('st-bar');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

let viewW = 1280;
let viewH = 720;
let dpr = 1;

// Pre-generated procedural textures (no allocations in render loop)
let woodPatternCanvas;
let mistSprite;
let grainCanvas;

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildAssets() {
  // Cedar wood plank texture
  woodPatternCanvas = document.createElement('canvas');
  woodPatternCanvas.width = 256;
  woodPatternCanvas.height = 64;
  const wc = woodPatternCanvas.getContext('2d');
  wc.fillStyle = '#9c6e44';
  wc.fillRect(0, 0, 256, 64);
  const rng = makeRng(4207);
  for (let i = 0; i < 140; i++) {
    const y = rng() * 64;
    const h = 0.5 + rng() * 1.8;
    const shade = rng() > 0.5 ? 'rgba(255,224,185,0.12)' : 'rgba(42,24,10,0.16)';
    wc.fillStyle = shade;
    wc.fillRect(0, y, 256, h);
  }
  wc.strokeStyle = 'rgba(40,22,10,0.22)';
  wc.lineWidth = 1;
  for (let y = 16; y < 64; y += 16) {
    wc.beginPath();
    wc.moveTo(0, y);
    wc.lineTo(256, y);
    wc.stroke();
  }

  // Soft white mist/spray puff sprite (avoids per-particle radial gradients)
  mistSprite = document.createElement('canvas');
  mistSprite.width = 64;
  mistSprite.height = 64;
  const mc = mistSprite.getContext('2d');
  const g = mc.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.45, 'rgba(225,246,246,0.42)');
  g.addColorStop(1, 'rgba(225,246,246,0)');
  mc.fillStyle = g;
  mc.fillRect(0, 0, 64, 64);

  // Subtle paper/mist film grain
  grainCanvas = document.createElement('canvas');
  grainCanvas.width = 180;
  grainCanvas.height = 180;
  const gc = grainCanvas.getContext('2d');
  const grng = makeRng(881);
  for (let i = 0; i < 1600; i++) {
    const x = Math.floor(grng() * 180);
    const y = Math.floor(grng() * 180);
    const a = grng() * 0.045;
    gc.fillStyle = grng() > 0.5 ? `rgba(255,250,240,${a})` : `rgba(18,28,24,${a})`;
    gc.fillRect(x, y, 1, 1);
  }
}

// Smooth cubic-spline polyline representing the elevated box timber flume
const FLUME_CTRL = [
  { x: 1185, y: 174, w: 30 },
  { x: 1015, y: 186, w: 32 },
  { x: 760, y: 204, w: 34 },
  { x: 485, y: 222, w: 36 },
  { x: 245, y: 244, w: 40 },
  { x: 138, y: 312, w: 44 }, // Bend 1 apex
  { x: 240, y: 386, w: 46 },
  { x: 520, y: 404, w: 48 },
  { x: 790, y: 416, w: 50 },
  { x: 960, y: 454, w: 52 }, // Bend 2 apex
  { x: 912, y: 518, w: 54 },
  { x: 816, y: 552, w: 58 }, // Spillway drop into pond
];

const FLUME_SAMPLES = 220;
const flumePts = [];
const flumeDist = [0];
let totalFlumeLen = 0;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function buildFlume() {
  const n = FLUME_CTRL.length;
  for (let i = 0; i <= FLUME_SAMPLES; i++) {
    const u = (i / FLUME_SAMPLES) * (n - 1);
    const idx = Math.min(n - 2, Math.floor(u));
    const lt = u - idx;
    const c0 = FLUME_CTRL[Math.max(0, idx - 1)];
    const c1 = FLUME_CTRL[idx];
    const c2 = FLUME_CTRL[idx + 1];
    const c3 = FLUME_CTRL[Math.min(n - 1, idx + 2)];
    const x = catmull(c0.x, c1.x, c2.x, c3.x, lt);
    const y = catmull(c0.y, c1.y, c2.y, c3.y, lt);
    const w = catmull(c0.w, c1.w, c2.w, c3.w, lt);
    flumePts.push({ x, y, w, nx: 0, ny: 1, tx: -1, ty: 0, s: 0 });
  }
  for (let i = 0; i < flumePts.length; i++) {
    if (i > 0) {
      totalFlumeLen += Math.hypot(
        flumePts[i].x - flumePts[i - 1].x,
        flumePts[i].y - flumePts[i - 1].y,
      );
      flumeDist.push(totalFlumeLen);
    }
    const prev = flumePts[Math.max(0, i - 1)];
    const next = flumePts[Math.min(flumePts.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    flumePts[i].tx = dx / len;
    flumePts[i].ty = dy / len;
    flumePts[i].nx = -dy / len;
    flumePts[i].ny = dx / len;
    flumePts[i].s = flumeDist[i] / (totalFlumeLen || 1);
  }
  for (let i = 0; i < flumePts.length; i++) {
    flumePts[i].s = flumeDist[i] / totalFlumeLen;
  }
}

function sampleFlume(s) {
  const clamped = Math.max(0, Math.min(1, s));
  const target = clamped * totalFlumeLen;
  let lo = 0;
  let hi = flumeDist.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (flumeDist[mid] <= target) lo = mid;
    else hi = mid;
  }
  const span = flumeDist[hi] - flumeDist[lo] || 1;
  const f = (target - flumeDist[lo]) / span;
  const a = flumePts[lo];
  const b = flumePts[hi];
  return {
    x: a.x + (b.x - a.x) * f,
    y: a.y + (b.y - a.y) * f,
    w: a.w + (b.w - a.w) * f,
    tx: a.tx + (b.tx - a.tx) * f,
    ty: a.ty + (b.ty - a.ty) * f,
    nx: a.nx + (b.nx - a.nx) * f,
    ny: a.ny + (b.ny - a.ny) * f,
  };
}

// Resting jam positions in the lower log pond (natural chaotic fanned pile against boom)
const POND_JAM = [
  { x: 968, y: 604, ang: -0.32, len: 92, rad: 11.5 },
  { x: 896, y: 632, ang: 0.44, len: 86, rad: 11 },
  { x: 805, y: 618, ang: -0.58, len: 88, rad: 11.5 },
  { x: 730, y: 642, ang: 0.14, len: 96, rad: 12 },
  { x: 648, y: 610, ang: -0.22, len: 90, rad: 11 },
  { x: 562, y: 636, ang: 0.28, len: 84, rad: 11 },
  { x: 998, y: 648, ang: 0.18, len: 88, rad: 11 },
  { x: 696, y: 582, ang: 0.36, len: 82, rad: 10.5 },
  { x: 842, y: 576, ang: -0.18, len: 84, rad: 11 },
];

// Deterministic mountain ridge trees
const treeLineBack = [];
const treeLineMid = [];
function buildTrees() {
  const rng = makeRng(1313);
  for (let x = -20; x <= REF_W + 40; x += 26) {
    treeLineBack.push({
      x: x + (rng() - 0.5) * 14,
      h: 48 + rng() * 58,
      w: 16 + rng() * 14,
      yBase: 265 + Math.sin(x * 0.004) * 38 + Math.cos(x * 0.009) * 18,
    });
  }
  for (let x = -20; x <= REF_W + 40; x += 34) {
    treeLineMid.push({
      x: x + (rng() - 0.5) * 18,
      h: 72 + rng() * 76,
      w: 22 + rng() * 18,
      yBase: 410 + Math.sin(x * 0.005 + 1.2) * 32 + Math.cos(x * 0.012) * 16,
    });
  }
}

// Precomputed bark chips & splash droplet offsets
const splashSeeds = [];
function buildSplashSeeds() {
  const rng = makeRng(9901);
  for (let i = 0; i < 160; i++) {
    splashSeeds.push({
      u: rng(),
      ang: -Math.PI * (0.15 + rng() * 0.7),
      spd: 0.45 + rng() * 1.15,
      size: 1.5 + rng() * 4.2,
      mist: rng() > 0.62,
      phase: rng(),
    });
  }
}

// Spray nozzle positions along the flume rim
const NOZZLE_S = [0.08, 0.22, 0.36, 0.49, 0.64, 0.78, 0.9];

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smooth(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function resize() {
  dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
}

function drawPine(x, yBase, w, h, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, yBase - h);
  ctx.lineTo(x + w * 0.42, yBase - h * 0.56);
  ctx.lineTo(x + w * 0.22, yBase - h * 0.56);
  ctx.lineTo(x + w * 0.58, yBase - h * 0.26);
  ctx.lineTo(x + w * 0.34, yBase - h * 0.26);
  ctx.lineTo(x + w * 0.68, yBase);
  ctx.lineTo(x - w * 0.68, yBase);
  ctx.lineTo(x - w * 0.34, yBase - h * 0.26);
  ctx.lineTo(x - w * 0.58, yBase - h * 0.26);
  ctx.lineTo(x - w * 0.22, yBase - h * 0.56);
  ctx.lineTo(x - w * 0.42, yBase - h * 0.56);
  ctx.closePath();
  ctx.fill();
}

function drawBackdrop(p) {
  // Warm alpine mist sky gradient transitioning to cool deep cedar valley
  const sky = ctx.createLinearGradient(0, 0, 0, REF_H * 0.72);
  sky.addColorStop(0, p > 0.7 ? '#d0dbd8' : '#e6e2d6');
  sky.addColorStop(0.32, p > 0.7 ? '#b7cbc7' : '#cfdad2');
  sky.addColorStop(0.68, '#8fa69d');
  sky.addColorStop(1, '#587166');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, REF_W, REF_H);

  // Subtle sunlit canyon haze in upper-left/center sky
  const haze = ctx.createRadialGradient(340, 120, 40, 340, 120, 460);
  haze.addColorStop(0, 'rgba(255,250,238,0.45)');
  haze.addColorStop(1, 'rgba(255,250,238,0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, REF_W, 420);

  // Distant mountain ridge
  ctx.fillStyle = '#90a39b';
  ctx.beginPath();
  ctx.moveTo(0, 290);
  ctx.lineTo(180, 225);
  ctx.lineTo(395, 250);
  ctx.lineTo(640, 178);
  ctx.lineTo(890, 212);
  ctx.lineTo(1140, 154);
  ctx.lineTo(REF_W, 182);
  ctx.lineTo(REF_W, REF_H);
  ctx.lineTo(0, REF_H);
  ctx.closePath();
  ctx.fill();

  // Mid ridge conifers
  for (let i = 0; i < treeLineBack.length; i++) {
    const t = treeLineBack[i];
    drawPine(t.x, t.yBase, t.w, t.h, '#5d7569');
  }

  // Valley mist veil between forest layers
  const mistBand = ctx.createLinearGradient(0, 220, 0, 395);
  mistBand.addColorStop(0, 'rgba(232,235,227,0.42)');
  mistBand.addColorStop(0.55, 'rgba(218,227,220,0.22)');
  mistBand.addColorStop(1, 'rgba(218,227,220,0)');
  ctx.fillStyle = mistBand;
  ctx.fillRect(0, 220, REF_W, 175);

  // Closer hillside slope behind trestles
  const slope = ctx.createLinearGradient(0, 340, 0, REF_H);
  slope.addColorStop(0, '#445d50');
  slope.addColorStop(0.55, '#2e453b');
  slope.addColorStop(1, '#1e3029');
  ctx.fillStyle = slope;
  ctx.beginPath();
  ctx.moveTo(0, 340);
  ctx.quadraticCurveTo(360, 378, 720, 355);
  ctx.quadraticCurveTo(1050, 336, REF_W, 388);
  ctx.lineTo(REF_W, REF_H);
  ctx.lineTo(0, REF_H);
  ctx.closePath();
  ctx.fill();

  for (let i = 0; i < treeLineMid.length; i++) {
    const t = treeLineMid[i];
    drawPine(t.x, t.yBase, t.w, t.h, '#283e34');
  }

  // Foreground right rocky bank & pond shoreline
  ctx.fillStyle = '#2b3930';
  ctx.beginPath();
  ctx.moveTo(0, 520);
  ctx.quadraticCurveTo(220, 485, 420, 522);
  ctx.lineTo(420, REF_H);
  ctx.lineTo(0, REF_H);
  ctx.closePath();
  ctx.fill();
}

function drawMillShed() {
  // Cedar sawmill shed perched at far-right shore of the log pond
  ctx.save();
  ctx.translate(1075, 428);

  // Pilings beneath shed
  ctx.fillStyle = '#362619';
  for (let px = 14; px <= 160; px += 36) {
    ctx.fillRect(px, 84, 10, 60);
  }

  // Main cedar wall
  ctx.fillStyle = '#6c4932';
  ctx.fillRect(8, 28, 168, 62);
  ctx.fillStyle = '#533725';
  ctx.fillRect(118, 28, 58, 62);

  // Plank siding vertical lines
  ctx.strokeStyle = 'rgba(28,16,9,0.28)';
  ctx.lineWidth = 1;
  for (let x = 18; x < 170; x += 12) {
    ctx.beginPath();
    ctx.moveTo(x, 28);
    ctx.lineTo(x, 90);
    ctx.stroke();
  }

  // Open conveyor chute doorway facing the pond
  ctx.fillStyle = '#1b1410';
  ctx.fillRect(24, 54, 42, 36);
  ctx.fillStyle = '#e7b15e';
  ctx.fillRect(82, 46, 20, 18);
  ctx.strokeStyle = '#3b2416';
  ctx.lineWidth = 2;
  ctx.strokeRect(82, 46, 20, 18);

  // Slanted corrugated iron gable roof
  ctx.fillStyle = '#3a4647';
  ctx.beginPath();
  ctx.moveTo(-6, 30);
  ctx.lineTo(74, -4);
  ctx.lineTo(186, 30);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#506061';
  ctx.beginPath();
  ctx.moveTo(-6, 30);
  ctx.lineTo(74, -4);
  ctx.lineTo(116, 30);
  ctx.closePath();
  ctx.fill();

  // Tall iron smokestack
  ctx.fillStyle = '#2d3234';
  ctx.fillRect(138, -56, 15, 76);
  ctx.fillStyle = '#475053';
  ctx.fillRect(140, -56, 5, 76);
  ctx.fillStyle = '#222628';
  ctx.fillRect(135, -59, 21, 5);

  // Subtle wood ramp into pond
  ctx.fillStyle = '#7e5538';
  ctx.beginPath();
  ctx.moveTo(26, 86);
  ctx.lineTo(64, 86);
  ctx.lineTo(28, 128);
  ctx.lineTo(-10, 128);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawPondBase(p) {
  const churn = smooth(0.42, 1.0, p);
  const wet = smooth(0.08, 0.35, p);

  // Wide lower-center to right log pond basin
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(310, 560);
  ctx.bezierCurveTo(385, 502, 650, 504, 880, 514);
  ctx.bezierCurveTo(1040, 520, 1210, 516, REF_W + 10, 535);
  ctx.lineTo(REF_W + 10, REF_H + 10);
  ctx.lineTo(250, REF_H + 10);
  ctx.bezierCurveTo(250, 650, 275, 595, 310, 560);
  ctx.closePath();
  ctx.clip();

  const wg = ctx.createLinearGradient(0, 510, 0, REF_H);
  wg.addColorStop(0, churn > 0.2 ? '#296c71' : '#35595e');
  wg.addColorStop(0.45, churn > 0.2 ? '#1e545d' : '#26444b');
  wg.addColorStop(1, '#12292f');
  ctx.fillStyle = wg;
  ctx.fillRect(240, 500, REF_W, REF_H);

  // Subtle calm reflections when dry
  const refAlpha = 1 - churn * 0.65;
  ctx.fillStyle = `rgba(210,224,218,${0.14 * refAlpha})`;
  ctx.fillRect(420, 540, 680, 14);
  ctx.fillStyle = `rgba(190,214,209,${0.09 * refAlpha})`;
  ctx.fillRect(520, 588, 520, 10);
  ctx.fillStyle = `rgba(24,38,34,${0.25})`;
  ctx.fillRect(1080, 515, 190, 55);

  // Current streaks & churn foam entering from spillway
  if (wet > 0.01) {
    const ringAlpha = 0.08 + 0.3 * churn;
    ctx.strokeStyle = `rgba(210,242,240,${ringAlpha})`;
    ctx.lineWidth = 1.4 + churn * 1.1;
    const maxRings = churn > 0.2 ? 15 : 8;
    for (let i = 0; i < maxRings; i++) {
      const r = 24 + i * 27 + ((p * 210) % 24);
      ctx.beginPath();
      ctx.ellipse(814, 562, r * 1.42, r * 0.4, 0.04, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Pond shore stone lip highlight
  ctx.strokeStyle = 'rgba(216,230,224,0.22)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(310, 560);
  ctx.bezierCurveTo(385, 502, 650, 504, 880, 514);
  ctx.bezierCurveTo(1040, 520, 1210, 516, REF_W + 10, 535);
  ctx.stroke();

  // Floating timber boom encircling the jam zone
  ctx.strokeStyle = '#5c3c22';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(475, 692);
  ctx.quadraticCurveTo(645, 690, 1038, 672);
  ctx.stroke();
  ctx.strokeStyle = '#9c6e46';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Boom iron chains connecting boom logs
  ctx.strokeStyle = '#252626';
  ctx.lineWidth = 2.5;
  for (let bx = 540; bx <= 1000; bx += 78) {
    const by = 688 - Math.pow((bx - 645) / 520, 2) * 14;
    ctx.beginPath();
    ctx.moveTo(bx - 6, by);
    ctx.lineTo(bx + 6, by);
    ctx.stroke();
  }

  ctx.restore();

  // Wooden bank border rocks at left pond edge
  ctx.fillStyle = '#47524b';
  const rocks = [
    [306, 565, 22, 11],
    [340, 542, 17, 9],
    [286, 594, 26, 13],
    [270, 628, 30, 14],
    [438, 684, 24, 10],
  ];
  for (let i = 0; i < rocks.length; i++) {
    const [rx, ry, rw, rh] = rocks[i];
    ctx.beginPath();
    ctx.ellipse(rx, ry, rw, rh, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#657268';
    ctx.beginPath();
    ctx.ellipse(rx - 3, ry - 3, rw * 0.55, rh * 0.45, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#47524b';
  }
}

function drawTrestles() {
  // Timber bent trestles supporting elevated flume over the valley
  const bentIndices = [16, 34, 52, 72, 92, 114, 136, 158, 180, 200];
  for (let b = 0; b < bentIndices.length; b++) {
    const pt = flumePts[bentIndices[b]];
    const h = pt.s < 0.48 ? 148 : pt.s < 0.8 ? 112 : 68;
    const baseY = Math.min(pt.y + h, pt.s > 0.72 ? 565 : REF_H);
    const spanTop = pt.w * 0.46;
    const spanBot = spanTop + (baseY - pt.y) * 0.14;

    ctx.strokeStyle = '#382518';
    ctx.lineWidth = 6.5;
    // Left and right battered legs
    ctx.beginPath();
    ctx.moveTo(pt.x - spanTop, pt.y + 12);
    ctx.lineTo(pt.x - spanBot, baseY);
    ctx.moveTo(pt.x + spanTop, pt.y + 12);
    ctx.lineTo(pt.x + spanBot, baseY);
    ctx.stroke();

    // Sunlit bevel edge
    ctx.strokeStyle = '#6e4d33';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pt.x - spanTop - 1, pt.y + 12);
    ctx.lineTo(pt.x - spanBot - 1, baseY);
    ctx.stroke();

    // Horizontal cross-cap beam & X-bracing
    const midY = (pt.y + 16 + baseY) * 0.5;
    ctx.strokeStyle = '#4a3220';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(pt.x - spanTop - 8, pt.y + 15);
    ctx.lineTo(pt.x + spanTop + 8, pt.y + 15);
    ctx.stroke();

    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#3f2b1c';
    ctx.beginPath();
    ctx.moveTo(pt.x - (spanTop + spanBot) * 0.5, midY);
    ctx.lineTo(pt.x + (spanTop + spanBot) * 0.5, midY);
    ctx.moveTo(pt.x - spanTop, pt.y + 18);
    ctx.lineTo(pt.x + (spanTop + spanBot) * 0.5, midY);
    ctx.moveTo(pt.x + spanTop, pt.y + 18);
    ctx.lineTo(pt.x - (spanTop + spanBot) * 0.5, midY);
    ctx.stroke();
  }
}

function drawRollwayDeck(p) {
  // Upper-right log loading landing deck & sluice gate house
  ctx.save();
  ctx.translate(1182, 168);

  // Timber deck platform extending cleanly off right viewport edge
  ctx.fillStyle = '#5f412a';
  ctx.fillRect(-34, -22, 160, 44);
  ctx.strokeStyle = '#382416';
  ctx.lineWidth = 2;
  ctx.strokeRect(-34, -22, 160, 44);

  // Stacked waiting logs (fewer remain as logs launch)
  const launched = Math.min(LOG_COUNT, Math.floor(smooth(0.14, 0.86, p) * LOG_COUNT));
  const remaining = Math.max(0, LOG_COUNT - launched);
  const shown = Math.min(6, Math.ceil(remaining / 2));
  for (let i = 0; i < shown; i++) {
    const row = Math.floor(i / 3);
    const col = i % 3;
    const lx = 6 + col * 19 + row * 9;
    const ly = -24 - row * 12;
    ctx.fillStyle = '#593b25';
    ctx.beginPath();
    ctx.ellipse(lx, ly, 10, 7, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dfb583';
    ctx.beginPath();
    ctx.ellipse(lx - 2, ly, 7.5, 5.2, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a67446';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(lx - 2, ly, 4, 2.7, 0.1, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Sluice gate frame
  ctx.fillStyle = '#3a2719';
  ctx.fillRect(-38, -42, 7, 68);
  ctx.fillRect(-10, -42, 7, 68);
  ctx.fillRect(-41, -44, 41, 7);

  // Rising wooden sluice gate leaf
  const gateLift = smooth(0.05, 0.25, p) * 28;
  ctx.fillStyle = '#b45a28';
  ctx.fillRect(-31, -18 - gateLift, 21, 34);
  ctx.strokeStyle = '#5e2b11';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-31, -18 - gateLift, 21, 34);

  ctx.restore();
}

function drawFlumeTrough(p) {
  const waterFill = smooth(0.06, 0.42, p);
  const rush = smooth(0.18, 1.0, p);

  // Outer drop shadow wall (extruded cedar side)
  ctx.beginPath();
  for (let i = 0; i < flumePts.length; i++) {
    const pt = flumePts[i];
    const x = pt.x + pt.nx * pt.w * 0.56;
    const y = pt.y + pt.ny * pt.w * 0.56 + 15;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = flumePts.length - 1; i >= 0; i--) {
    const pt = flumePts[i];
    const x = pt.x - pt.nx * pt.w * 0.56;
    const y = pt.y - pt.ny * pt.w * 0.56 + 15;
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = '#4c321f';
  ctx.fill();

  // Main wooden box floor with procedural cedar grain
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < flumePts.length; i++) {
    const pt = flumePts[i];
    const x = pt.x + pt.nx * pt.w * 0.5;
    const y = pt.y + pt.ny * pt.w * 0.5;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = flumePts.length - 1; i >= 0; i--) {
    const pt = flumePts[i];
    const x = pt.x - pt.nx * pt.w * 0.5;
    const y = pt.y - pt.ny * pt.w * 0.5;
    ctx.lineTo(x, y);
  }
  ctx.closePath();

  const pat = ctx.createPattern(woodPatternCanvas, 'repeat');
  ctx.fillStyle = pat || '#9e6f45';
  ctx.fill();

  // Subtle darkening glaze as sprays wet the dry cedar planks
  if (waterFill > 0.01) {
    ctx.fillStyle = `rgba(38,26,16,${0.32 * waterFill})`;
    ctx.fill();
  }

  // Flowing emerald-turquoise current inside the trough
  if (waterFill > 0.02) {
    ctx.clip();
    const maxWaterS = clamp(waterFill * 1.18, 0, 1);
    const maxIdx = Math.max(2, Math.floor(maxWaterS * (flumePts.length - 1)));
    ctx.beginPath();
    for (let i = 0; i <= maxIdx; i++) {
      const pt = flumePts[i];
      const hw = pt.w * 0.43;
      const x = pt.x + pt.nx * hw;
      const y = pt.y + pt.ny * hw;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let i = maxIdx; i >= 0; i--) {
      const pt = flumePts[i];
      const hw = pt.w * 0.43;
      const x = pt.x - pt.nx * hw;
      const y = pt.y - pt.ny * hw;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    const wg = ctx.createLinearGradient(1160, 160, 820, 560);
    wg.addColorStop(0, `rgba(60,152,154,${0.86 * waterFill})`);
    wg.addColorStop(0.5, `rgba(42,126,134,${0.92 * waterFill})`);
    wg.addColorStop(1, `rgba(92,190,192,${0.95 * waterFill})`);
    ctx.fillStyle = wg;
    ctx.fill();

    // Animated rushing foam streaks along the water centerline
    ctx.strokeStyle = `rgba(232,250,250,${0.48 + 0.34 * rush})`;
    ctx.lineCap = 'round';
    const streakCount = 46;
    for (let k = 0; k < streakCount; k++) {
      const lane = ((k % 3) - 1) * 0.23;
      const s0 = ((k / streakCount) + p * (2.6 + (k % 2) * 0.5)) % 1;
      if (s0 > maxWaterS - 0.02) continue;
      const s1 = Math.min(maxWaterS, s0 + 0.032 + rush * 0.026);
      const a = sampleFlume(s0);
      const b = sampleFlume(s1);
      ctx.lineWidth = 1.6 + (k % 3) * 0.9;
      ctx.beginPath();
      ctx.moveTo(a.x + a.nx * a.w * lane, a.y + a.ny * a.w * lane);
      ctx.lineTo(b.x + b.nx * b.w * lane, b.y + b.ny * b.w * lane);
      ctx.stroke();
    }
  } else {
    // Dry timber cross-battens visible inside the empty trough
    ctx.clip();
    ctx.strokeStyle = 'rgba(58,36,19,0.45)';
    ctx.lineWidth = 2;
    for (let i = 4; i < flumePts.length; i += 6) {
      const pt = flumePts[i];
      ctx.beginPath();
      ctx.moveTo(pt.x - pt.nx * pt.w * 0.48, pt.y - pt.ny * pt.w * 0.48);
      ctx.lineTo(pt.x + pt.nx * pt.w * 0.48, pt.y + pt.ny * pt.w * 0.48);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Crisp sunlit cedar side rail edges + outer iron hoop straps
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = waterFill > 0.2 ? '#7c5332' : '#bd8a5c';
  ctx.beginPath();
  for (let i = 0; i < flumePts.length; i++) {
    const pt = flumePts[i];
    const x = pt.x - pt.nx * pt.w * 0.5;
    const y = pt.y - pt.ny * pt.w * 0.5;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.strokeStyle = waterFill > 0.2 ? '#593921' : '#855c39';
  ctx.beginPath();
  for (let i = 0; i < flumePts.length; i++) {
    const pt = flumePts[i];
    const x = pt.x + pt.nx * pt.w * 0.5;
    const y = pt.y + pt.ny * pt.w * 0.5;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Iron bracket ribs every 14 samples
  ctx.strokeStyle = '#2c2f31';
  ctx.lineWidth = 2.6;
  for (let i = 8; i < flumePts.length - 6; i += 14) {
    const pt = flumePts[i];
    ctx.beginPath();
    ctx.moveTo(pt.x - pt.nx * (pt.w * 0.54), pt.y - pt.ny * (pt.w * 0.54));
    ctx.lineTo(pt.x - pt.nx * (pt.w * 0.54), pt.y - pt.ny * (pt.w * 0.54) + 12);
    ctx.moveTo(pt.x + pt.nx * (pt.w * 0.54), pt.y + pt.ny * (pt.w * 0.54));
    ctx.lineTo(pt.x + pt.nx * (pt.w * 0.54), pt.y + pt.ny * (pt.w * 0.54) + 14);
    ctx.stroke();
  }
}

function drawSprayNozzles(p) {
  const active = smooth(0.08, 0.34, p);
  const intensity = smooth(0.2, 0.95, p);

  for (let i = 0; i < NOZZLE_S.length; i++) {
    const s = NOZZLE_S[i];
    const pt = sampleFlume(s);
    const side = i % 2 === 0 ? -1 : 1;
    const bx = pt.x + pt.nx * side * (pt.w * 0.58);
    const by = pt.y + pt.ny * side * (pt.w * 0.58) - 4;

    // Brass valve pipe
    ctx.fillStyle = '#383024';
    ctx.fillRect(bx - 3, by - 12, 6, 16);
    ctx.fillStyle = '#c89b49';
    ctx.beginPath();
    ctx.arc(bx, by - 12, 4.2, 0, Math.PI * 2);
    ctx.fill();

    // Fine white mist fan wetting the trough
    if (active > 0.02) {
      ctx.save();
      ctx.globalAlpha = (0.34 + 0.42 * intensity) * active;
      for (let m = 0; m < 4; m++) {
        const k = m / 3;
        const px = lerp(bx, pt.x, k * 0.9 + 0.15) + (m - 1.5) * 4;
        const py = lerp(by - 12, pt.y, k * 0.9 + 0.15) - 4 * Math.sin(k * Math.PI);
        const sz = 18 + k * 24 + intensity * 10;
        ctx.drawImage(mistSprite, px - sz * 0.5, py - sz * 0.5, sz, sz);
      }
      ctx.restore();

      ctx.strokeStyle = `rgba(240,252,252,${0.55 * active})`;
      ctx.lineWidth = 1.1;
      for (let j = -2; j <= 2; j++) {
        ctx.beginPath();
        ctx.moveTo(bx, by - 12);
        ctx.quadraticCurveTo(
          (bx + pt.x) * 0.5 + j * 4,
          (by + pt.y) * 0.5 - 16,
          pt.x + j * 6,
          pt.y,
        );
        ctx.stroke();
      }
    }
  }
}

function drawCutLog(x, y, ang, len, rad, wakeAlpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);

  // Subtle foaming wake under wet moving log
  if (wakeAlpha > 0.01) {
    ctx.strokeStyle = `rgba(235,252,252,${wakeAlpha * 0.72})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-len * 0.48, -rad - 2);
    ctx.lineTo(len * 0.52, -rad * 0.8);
    ctx.moveTo(-len * 0.48, rad + 2);
    ctx.lineTo(len * 0.52, rad * 0.8);
    ctx.stroke();
  }

  // Contact shadow
  ctx.fillStyle = 'rgba(12,20,18,0.34)';
  ctx.beginPath();
  ctx.roundRect(-len * 0.5 + 3, -rad + 5, len, rad * 2, rad * 0.5);
  ctx.fill();

  // Douglas-fir bark body
  const bg = ctx.createLinearGradient(0, -rad, 0, rad);
  bg.addColorStop(0, '#9a623c');
  bg.addColorStop(0.32, '#7c4928');
  bg.addColorStop(0.75, '#4e2c17');
  bg.addColorStop(1, '#311b0e');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(-len * 0.5, -rad, len, rad * 2, rad * 0.4);
  ctx.fill();

  // Bark fissure striations
  ctx.strokeStyle = 'rgba(30,14,6,0.36)';
  ctx.lineWidth = 1.2;
  for (let row = -rad * 0.55; row <= rad * 0.65; row += rad * 0.42) {
    ctx.beginPath();
    ctx.moveTo(-len * 0.42, row);
    ctx.lineTo(len * 0.36, row + (row > 0 ? 1 : -1));
    ctx.stroke();
  }

  // Freshly sawn cream-amber end grain with concentric growth rings
  ctx.fillStyle = '#e7bf8c';
  ctx.beginPath();
  ctx.ellipse(len * 0.47, 0, rad * 0.42, rad * 0.94, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9e683b';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(len * 0.47, 0, rad * 0.25, rad * 0.56, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(len * 0.47, 0, rad * 0.1, rad * 0.24, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function drawSplashPlume(x, y, strength, scale = 1) {
  if (strength <= 0.02) return;
  ctx.save();
  for (let i = 0; i < splashSeeds.length; i++) {
    const sp = splashSeeds[i];
    const dist = (14 + sp.spd * 74 * strength) * scale;
    const dx = Math.cos(sp.ang) * dist * 1.15;
    const dy = Math.sin(sp.ang) * dist + dist * 0.18;
    const px = x + dx;
    const py = y + dy;
    if (sp.mist) {
      const sz = (18 + sp.size * 7) * strength * scale;
      ctx.globalAlpha = 0.28 * strength;
      ctx.drawImage(mistSprite, px - sz * 0.5, py - sz * 0.5, sz, sz);
    } else {
      ctx.globalAlpha = (0.65 + 0.3 * sp.phase) * strength;
      ctx.fillStyle = '#f2fbfb';
      ctx.beginPath();
      ctx.arc(px, py, sp.size * strength * scale * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawLogsAndSplashes(p) {
  // Calculate each log's position along the flume or into the pond jam
  let inPond = 0;
  let inFlume = 0;

  // At p=0.5, log #0 rides boldly around Bend 1 (~s=0.46) and log #1 enters upper run (~s=0.14)
  // At p=1.0, logs #0..#8 are jammed in the pond and logs #9..#11 rush down Bend 2 & spillway
  for (let i = 0; i < LOG_COUNT; i++) {
    const startP = i === 0 ? 0.16 : i === 1 ? 0.38 : 0.44 + (i - 2) * 0.042;
    const endP = i < 9 ? 0.72 + i * 0.025 : 1.0 + (i - 9) * 0.14;
    const localT = (p - startP) / (endP - startP);
    if (localT < 0) continue;

    if (localT <= 1) {
      inFlume++;
      const s = clamp(localT, 0, 1);
      const pt = sampleFlume(s);
      const ang = Math.atan2(pt.ty, pt.tx);
      const len = lerp(52, 74, s);
      const rad = lerp(7.5, 11, s);
      drawCutLog(pt.x, pt.y - 3, ang, len, rad, 0.9);

      // Dynamic bow splash when a log hits Bend 1 or Bend 2
      if (s > 0.36 && s < 0.56) {
        drawSplashPlume(pt.x - pt.nx * 14, pt.y - pt.ny * 10, 0.65, 0.62);
      } else if (s > 0.76 && s < 0.94) {
        drawSplashPlume(pt.x + pt.nx * 12, pt.y - 10, 0.72, 0.68);
      }
    } else if (i < POND_JAM.length) {
      inPond++;
      const jam = POND_JAM[i];
      const settleT = smooth(0, 0.18, p - endP);
      const entry = sampleFlume(1);
      const lx = lerp(entry.x, jam.x, settleT);
      const ly = lerp(entry.y + 8, jam.y, settleT);
      const ang = lerp(Math.atan2(entry.ty, entry.tx), jam.ang, settleT);
      drawCutLog(lx, ly, ang, jam.len, jam.rad, 0.55);
    }
  }

  // Soft watercolor-style foam aprons & water ripples hugging jammed logs (no oval blobs)
  const cascade = smooth(0.54, 1.0, p);
  if (cascade > 0.02) {
    const spout = sampleFlume(1);
    const cg = ctx.createLinearGradient(spout.x, spout.y - 6, spout.x - 10, spout.y + 62);
    cg.addColorStop(0, `rgba(224,250,250,${0.94 * cascade})`);
    cg.addColorStop(0.55, `rgba(92,192,196,${0.86 * cascade})`);
    cg.addColorStop(1, 'rgba(240,254,254,0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(spout.x - 24, spout.y - 8);
    ctx.lineTo(spout.x + 24, spout.y + 8);
    ctx.lineTo(spout.x + 48 * cascade, spout.y + 64);
    ctx.lineTo(spout.x - 62 * cascade, spout.y + 62);
    ctx.closePath();
    ctx.fill();

    // Jagged whitewater cascade crest lines inside spout
    ctx.strokeStyle = `rgba(246,254,254,${0.82 * cascade})`;
    ctx.lineWidth = 2;
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath();
      ctx.moveTo(spout.x + k * 9, spout.y - 2);
      ctx.quadraticCurveTo(spout.x + k * 14, spout.y + 28, spout.x + k * 18, spout.y + 52);
      ctx.stroke();
    }

    // Layered spray plumes at spillway drop and jammed log splash points
    drawSplashPlume(spout.x - 12, spout.y + 30, cascade * 1.15, 1.05);
    drawSplashPlume(895, 598, smooth(0.75, 1.0, p) * 0.72, 0.72);
    drawSplashPlume(728, 608, smooth(0.82, 1.0, p) * 0.68, 0.65);

    // Subtle waterline foam collars hugging jammed logs
    for (let i = 0; i < POND_JAM.length; i++) {
      const jam = POND_JAM[i];
      ctx.save();
      ctx.translate(jam.x, jam.y);
      ctx.rotate(jam.ang);
      ctx.strokeStyle = `rgba(236,252,252,${0.5 * cascade})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-jam.len * 0.48, jam.rad + 2.5);
      ctx.quadraticCurveTo(-jam.len * 0.12, jam.rad + 6, jam.len * 0.46, jam.rad + 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(220,248,248,${0.32 * cascade})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-jam.len * 0.4, -jam.rad - 2.5);
      ctx.quadraticCurveTo(0, -jam.rad - 5, jam.len * 0.38, -jam.rad - 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Update readout chip
  const flow = (smooth(0.05, 0.96, p) * 9.4).toFixed(1);
  const totalRunning = Math.min(LOG_COUNT, inPond + inFlume);
  elFlow.textContent = `${flow} m³/s`;
  elLogs.textContent = `${totalRunning} / ${LOG_COUNT}`;
  elBar.style.width = `${Math.round(p * 100)}%`;

  if (p < 0.2) {
    elPhase.textContent = 'DRY FLUME';
    elNote.textContent = 'Sluice closed';
  } else if (p < 0.72) {
    elPhase.textContent = 'FIRST RUN';
    elNote.textContent = 'Logs riding current';
  } else {
    elPhase.textContent = 'POND JAM';
    elNote.textContent = 'Boom filling fast';
  }
}

function drawVignetteAndGrain() {
  // Subtle archival mist grain overlay
  const gpat = ctx.createPattern(grainCanvas, 'repeat');
  if (gpat) {
    ctx.fillStyle = gpat;
    ctx.fillRect(0, 0, REF_W, REF_H);
  }
  // Light top scrim behind left headline only when needed for razor legibility
  const topScrim = ctx.createRadialGradient(190, 90, 40, 190, 90, 390);
  topScrim.addColorStop(0, 'rgba(235,232,222,0.52)');
  topScrim.addColorStop(1, 'rgba(235,232,222,0)');
  ctx.fillStyle = topScrim;
  ctx.fillRect(0, 0, 560, 260);
}

function render(p) {
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Fill letterbox margins smoothly
  ctx.fillStyle = '#1e3029';
  ctx.fillRect(0, 0, viewW, viewH);

  // Uniform cover-friendly transform preserving composition cleanly on 1280x720 and small cards
  const sx = viewW / REF_W;
  const sy = viewH / REF_H;
  const scale = Math.max(sx, sy);
  const ox = (viewW - REF_W * scale) * 0.5;
  const oy = (viewH - REF_H * scale) * 0.5;
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  drawBackdrop(p);
  drawPondBase(p);
  drawMillShed();
  drawTrestles();
  drawFlumeTrough(p);
  drawRollwayDeck(p);
  drawLogsAndSplashes(p);
  drawSprayNozzles(p);
  drawVignetteAndGrain();

  ctx.restore();
}

async function init() {
  await Promise.all([
    document.fonts.load('600 48px "Lora Var"'),
    document.fonts.load('700 14px "Mona Sans Var"'),
    document.fonts.load('500 13px "Inter Var"'),
  ]);
  buildAssets();
  buildFlume();
  buildTrees();
  buildSplashSeeds();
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
