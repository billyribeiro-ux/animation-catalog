import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const stageLabel = document.getElementById('stage-label');
const depthReadout = document.getElementById('depth-readout');
const barFill = document.getElementById('bar-fill');

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const V_W = 1280;
const V_H = 720;

const KNOBS = {
  scrub: 0.6,
  sawdustCount: 440,
  strokeCycles: 6,
};

let width = V_W;
let height = V_H;
let backdropCanvas;
let barkPatternCanvas;
let barkPattern;
let dustGlowCanvas;
let sawdust = [];
let motes = [];

// 3/4 front-quarter bucking log geometry in virtual 1280x720 coordinates
// The saw moves horizontally LEFT-TO-RIGHT across the round cross-section face!
const GROUND_Y = 632;
const CUT_CX = 592;
const CUT_CY = 418;
const LOG_RX = 88;
const LOG_RY = 94;

function clamp(v, a, b) {
  return v < a ? a : v > b ? b : v;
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
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildAssets() {
  // 1. Forest clearing atmospheric backdrop (1280x720)
  backdropCanvas = document.createElement('canvas');
  backdropCanvas.width = V_W;
  backdropCanvas.height = V_H;
  const bc = backdropCanvas.getContext('2d');
  const rng = mulberry32(3101);

  const sky = bc.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, '#111615');
  sky.addColorStop(0.36, '#1e2723');
  sky.addColorStop(0.75, '#323a30');
  sky.addColorStop(1, '#242920');
  bc.fillStyle = sky;
  bc.fillRect(0, 0, V_W, GROUND_Y);

  // Soft warm morning sun glow coming from upper left-center behind pines
  const sunGlow = bc.createRadialGradient(340, 190, 20, 420, 260, 580);
  sunGlow.addColorStop(0, 'rgba(238, 194, 126, 0.3)');
  sunGlow.addColorStop(0.45, 'rgba(182, 152, 102, 0.12)');
  sunGlow.addColorStop(1, 'rgba(0,0,0,0)');
  bc.fillStyle = sunGlow;
  bc.fillRect(0, 0, V_W, GROUND_Y);

  // Distant misty conifer ridge silhouettes
  const layers = [
    { col: '#1c2420', base: 472, count: 28, hMin: 120, hMax: 240 },
    { col: '#151b17', base: 528, count: 22, hMin: 150, hMax: 280 },
  ];
  for (const l of layers) {
    bc.fillStyle = l.col;
    for (let i = 0; i < l.count; i++) {
      const tx = (i / l.count) * (V_W + 80) - 40 + (rng() - 0.5) * 32;
      const th = l.hMin + rng() * (l.hMax - l.hMin);
      const tw = 24 + rng() * 34;
      bc.fillRect(tx - 3, l.base - 30, 6, GROUND_Y - l.base + 50);
      for (let b = 0; b < 5; b++) {
        const by = l.base - th * (0.28 + b * 0.16);
        const bw = tw * (1.25 - b * 0.18);
        bc.beginPath();
        bc.moveTo(tx, by - th * 0.24);
        bc.lineTo(tx - bw, by + 24);
        bc.lineTo(tx + bw, by + 24);
        bc.closePath();
        bc.fill();
      }
    }
    const haze = bc.createLinearGradient(0, l.base - 140, 0, GROUND_Y);
    haze.addColorStop(0, 'rgba(196, 184, 152, 0.04)');
    haze.addColorStop(1, 'rgba(28, 34, 28, 0.36)');
    bc.fillStyle = haze;
    bc.fillRect(0, l.base - 140, V_W, GROUND_Y - l.base + 140);
  }

  // Diagonal morning sun shafts
  bc.save();
  for (let i = 0; i < 4; i++) {
    const sx = 240 + i * 210;
    const g = bc.createLinearGradient(sx, 0, sx + 180, GROUND_Y);
    g.addColorStop(0, 'rgba(245, 206, 138, 0.08)');
    g.addColorStop(0.65, 'rgba(245, 206, 138, 0.03)');
    g.addColorStop(1, 'rgba(245, 206, 138, 0)');
    bc.fillStyle = g;
    bc.beginPath();
    bc.moveTo(sx, 0);
    bc.lineTo(sx + 100 + i * 18, 0);
    bc.lineTo(sx + 320 + i * 22, GROUND_Y);
    bc.lineTo(sx + 160 + i * 14, GROUND_Y);
    bc.closePath();
    bc.fill();
  }
  bc.restore();

  // Forest floor earth & pine needle duff
  const fg = bc.createLinearGradient(0, GROUND_Y - 12, 0, V_H);
  fg.addColorStop(0, '#2c251d');
  fg.addColorStop(0.25, '#201913');
  fg.addColorStop(1, '#110d0a');
  bc.fillStyle = fg;
  bc.fillRect(0, GROUND_Y - 10, V_W, V_H - GROUND_Y + 10);

  for (let i = 0; i < 420; i++) {
    const nx = rng() * V_W;
    const ny = GROUND_Y - 6 + rng() * (V_H - GROUND_Y + 4);
    bc.strokeStyle =
      rng() > 0.65 ? 'rgba(138, 98, 56, 0.34)' : rng() > 0.3 ? 'rgba(72, 82, 54, 0.25)' : 'rgba(12, 9, 6, 0.45)';
    bc.lineWidth = 0.8 + rng() * 1.4;
    const len = 4 + rng() * 14;
    const ang = (rng() - 0.5) * 0.45;
    bc.beginPath();
    bc.moveTo(nx, ny);
    bc.lineTo(nx + Math.cos(ang) * len, ny + Math.sin(ang) * len);
    bc.stroke();
  }

  // 2. Seamless furrowed Douglas-fir bark texture (256x164 with wrapped horizontal strokes)
  barkPatternCanvas = document.createElement('canvas');
  barkPatternCanvas.width = 256;
  barkPatternCanvas.height = 164;
  const bk = barkPatternCanvas.getContext('2d');
  const brng = mulberry32(7722);

  bk.fillStyle = '#472f21';
  bk.fillRect(0, 0, 256, 164);

  for (let y = 0; y < 164; y += 5) {
    const furrow = Math.sin(y * 0.14) * 0.5 + 0.5;
    const r = Math.round(54 + furrow * 34 + (brng() - 0.5) * 16);
    const g = Math.round(35 + furrow * 22 + (brng() - 0.5) * 11);
    const b = Math.round(24 + furrow * 14 + (brng() - 0.5) * 8);
    bk.fillStyle = `rgb(${r},${g},${b})`;
    bk.fillRect(0, y, 256, 5);
  }
  for (let i = 0; i < 160; i++) {
    const rx = brng() * 256;
    const ry = brng() * 164;
    const rw = 24 + brng() * 82;
    const rh = 3 + brng() * 7;
    const col = brng() > 0.45 ? 'rgba(20, 12, 8, 0.52)' : 'rgba(134, 86, 54, 0.34)';
    bk.fillStyle = col;
    bk.fillRect(rx, ry, rw, rh);
    if (rx + rw > 256) bk.fillRect(rx - 256, ry, rw, rh);
    if (brng() > 0.88) {
      bk.fillStyle = 'rgba(78, 96, 56, 0.3)';
      bk.fillRect(rx, ry, rw * 0.45, rh * 0.9);
      if (rx + rw * 0.45 > 256) bk.fillRect(rx - 256, ry, rw * 0.45, rh * 0.9);
    }
  }
  barkPattern = ctx.createPattern(barkPatternCanvas, 'repeat');

  // 3. Pre-rendered soft sawdust haze sprite
  dustGlowCanvas = document.createElement('canvas');
  dustGlowCanvas.width = 64;
  dustGlowCanvas.height = 64;
  const dg = dustGlowCanvas.getContext('2d');
  const rad = dg.createRadialGradient(32, 32, 2, 32, 32, 30);
  rad.addColorStop(0, 'rgba(246, 206, 128, 0.56)');
  rad.addColorStop(0.5, 'rgba(218, 168, 92, 0.2)');
  rad.addColorStop(1, 'rgba(218, 168, 92, 0)');
  dg.fillStyle = rad;
  dg.fillRect(0, 0, 64, 64);

  // 4. Deterministic sawdust shower pool
  const prng = mulberry32(5581);
  sawdust = [];
  for (let i = 0; i < KNOBS.sawdustCount; i++) {
    sawdust.push({
      birth: 0.1 + prng() * 0.72,
      xOff: (prng() - 0.5) * LOG_RX * 1.65,
      vx: (prng() - 0.5) * 210,
      vy: 45 + prng() * 175,
      gravity: 390 + prng() * 240,
      size: 1.5 + prng() * 3.6,
      stretch: 1 + prng() * 2.0,
      rot: prng() * Math.PI,
      spin: (prng() - 0.5) * 6,
      col: prng() > 0.55 ? '#f2cb7d' : prng() > 0.24 ? '#d99e4c' : '#a96e32',
    });
  }

  motes = [];
  for (let i = 0; i < 52; i++) {
    motes.push({
      x: 420 + prng() * 360,
      y: 260 + prng() * 340,
      r: 0.8 + prng() * 2.1,
      driftX: (prng() - 0.5) * 32,
      driftY: -12 - prng() * 28,
      alpha: 0.2 + prng() * 0.44,
    });
  }
}

// Draw heavy weathered timber sawhorse cradling the rear diagonal log section
function drawSawhorseBack() {
  ctx.save();
  ctx.strokeStyle = '#332419';
  ctx.lineWidth = 22;
  ctx.lineCap = 'butt';
  const legs = [
    [352, 434, 286, GROUND_Y + 4],
    [352, 434, 418, GROUND_Y + 4],
    [486, 464, 434, GROUND_Y + 4],
    [486, 464, 544, GROUND_Y + 4],
  ];
  for (const [x1, y1, x2, y2] of legs) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSawhorseFront() {
  ctx.save();
  const beams = [
    [340, 428, 272, GROUND_Y + 10],
    [474, 456, 536, GROUND_Y + 10],
  ];
  for (const [x1, y1, x2, y2] of beams) {
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.moveTo(x1 + 4, y1 + 4);
    ctx.lineTo(x2 + 4, y2 + 4);
    ctx.stroke();

    const grad = ctx.createLinearGradient(x1, y1, x2, y2);
    grad.addColorStop(0, '#725138');
    grad.addColorStop(0.5, '#553a26');
    grad.addColorStop(1, '#3b281a');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 21;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Front cross brace
  const sg = ctx.createLinearGradient(294, 538, 524, 558);
  sg.addColorStop(0, '#725138');
  sg.addColorStop(1, '#432d1e');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.moveTo(298, 526);
  ctx.lineTo(520, 548);
  ctx.lineTo(518, 569);
  ctx.lineTo(296, 547);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(18,10,5,0.6)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Iron bolts
  ctx.fillStyle = '#1b1d20';
  for (const [bx, by] of [
    [318, 538],
    [498, 556],
  ]) {
    ctx.beginPath();
    ctx.arc(bx, by, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Draw cylindrical bark segment connecting (x0, y0) to (x1, y1) in 3/4 view
function drawObliqueCylinder(x0, y0, x1, y1, rx, ry) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);

  ctx.save();
  // Outer silhouette polygon connecting rear ellipse to front ellipse
  ctx.beginPath();
  ctx.ellipse(x0, y0, rx, ry, 0, Math.PI * 0.5, Math.PI * 1.5);
  ctx.lineTo(x1, y1 - ry);
  ctx.ellipse(x1, y1, rx, ry, 0, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.lineTo(x0, y0 + ry);
  ctx.closePath();

  ctx.save();
  ctx.clip();
  // Rotate bark texture to run cleanly along the log axis!
  ctx.translate(x0, y0);
  ctx.rotate(ang);
  ctx.fillStyle = barkPattern;
  ctx.fillRect(-rx * 1.5, -ry * 1.4, len + rx * 3, ry * 2.8);

  // Cylindrical sunlight wrap across top/bottom bark
  const shade = ctx.createLinearGradient(0, -ry, 0, ry);
  shade.addColorStop(0, 'rgba(248, 214, 158, 0.28)');
  shade.addColorStop(0.24, 'rgba(195, 134, 82, 0.08)');
  shade.addColorStop(0.58, 'rgba(0, 0, 0, 0.14)');
  shade.addColorStop(0.86, 'rgba(10, 6, 4, 0.58)');
  shade.addColorStop(1, 'rgba(6, 4, 2, 0.8)');
  ctx.fillStyle = shade;
  ctx.fillRect(-rx * 1.5, -ry * 1.4, len + rx * 3, ry * 2.8);
  ctx.restore();

  ctx.strokeStyle = 'rgba(22, 13, 8, 0.72)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();
}

function drawEndGrain(cx, cy, rx, ry, brighten = 1, showScoring = false) {
  ctx.save();
  ctx.translate(cx, cy);

  // Thick rough bark collar rim
  ctx.beginPath();
  ctx.ellipse(0, 0, rx + 7, ry + 7, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#3b2418';
  ctx.fill();
  ctx.strokeStyle = '#20130c';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Golden sapwood base
  const wood = ctx.createRadialGradient(-rx * 0.2, -ry * 0.2, 8, 0, 0, ry);
  wood.addColorStop(0, brighten > 0.8 ? '#c77f3c' : '#9c602c');
  wood.addColorStop(0.55, brighten > 0.8 ? '#e6b46b' : '#b8884d');
  wood.addColorStop(0.92, brighten > 0.8 ? '#f4cf89' : '#c69b61');
  wood.addColorStop(1, '#8c5d32');
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = wood;
  ctx.fill();

  // Concentric annual growth rings
  for (let i = 1; i <= 12; i++) {
    const f = i / 13;
    ctx.beginPath();
    ctx.ellipse(
      Math.sin(i * 1.4) * 1.6,
      Math.cos(i * 1.1) * 1.6,
      rx * f,
      ry * f,
      0,
      0,
      Math.PI * 2
    );
    ctx.strokeStyle =
      i % 2 === 0 ? 'rgba(112, 64, 28, 0.38)' : 'rgba(255, 226, 170, 0.24)';
    ctx.lineWidth = i < 4 ? 1.8 : 1.15;
    ctx.stroke();
  }

  // Heartwood center pith & radial drying check
  ctx.fillStyle = '#6c3e1d';
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.08, ry * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(66, 36, 16, 0.52)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(rx * 0.62, ry * 0.22);
  ctx.moveTo(0, 0);
  ctx.lineTo(-rx * 0.42, -ry * 0.36);
  ctx.stroke();

  if (showScoring) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = 'rgba(92, 52, 22, 0.14)';
    ctx.lineWidth = 1.3;
    for (let y = -ry; y <= ry; y += 10) {
      ctx.beginPath();
      ctx.moveTo(-rx, y + 6);
      ctx.lineTo(rx, y - 6);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

// Draw 6-ft curved-back lance-tooth crosscut saw
function drawCrosscutSaw(centerX, teethY, angle, strokeSpeed = 0) {
  const halfLen = 392;
  const bladeH = 68;

  ctx.save();
  ctx.translate(centerX, teethY);
  ctx.rotate(angle);

  if (strokeSpeed > 0.08) {
    ctx.save();
    ctx.globalAlpha = strokeSpeed * 0.36;
    for (let i = 0; i < 6; i++) {
      const sy = -10 - i * 9;
      ctx.strokeStyle = 'rgba(232, 238, 244, 0.78)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-halfLen + 36, sy);
      ctx.lineTo(halfLen - 36, sy);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Curved steel blade body
  ctx.beginPath();
  ctx.moveTo(-halfLen, 0);
  ctx.lineTo(-halfLen, -bladeH * 0.72);
  ctx.quadraticCurveTo(0, -bladeH * 1.18, halfLen, -bladeH * 0.72);
  ctx.lineTo(halfLen, 0);

  const toothPitch = 16;
  for (let x = halfLen; x >= -halfLen; x -= toothPitch) {
    const idx = Math.floor((x + halfLen) / toothPitch);
    const isRaker = idx % 5 === 0;
    const drop = isRaker ? 9 : 13;
    ctx.lineTo(x - toothPitch * 0.35, isRaker ? drop * 0.6 : drop);
    ctx.lineTo(x - toothPitch * 0.72, 1);
    ctx.lineTo(x - toothPitch, 0);
  }
  ctx.closePath();

  const steel = ctx.createLinearGradient(0, -bladeH, 0, 14);
  steel.addColorStop(0, '#5f6770');
  steel.addColorStop(0.28, '#c9d2db');
  steel.addColorStop(0.55, '#eef3f7');
  steel.addColorStop(0.76, '#87919b');
  steel.addColorStop(1, '#d9dfe6');
  ctx.fillStyle = steel;
  ctx.fill();
  ctx.strokeStyle = 'rgba(24, 28, 34, 0.86)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Turned hickory end handles + brass ferrules
  for (const side of [-1, 1]) {
    const hx = side * (halfLen - 2);
    ctx.fillStyle = '#c99b4a';
    ctx.fillRect(hx - (side < 0 ? 18 : 2), -bladeH * 0.76, 20, bladeH * 0.66);
    ctx.strokeStyle = '#4c3412';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(hx - (side < 0 ? 18 : 2), -bladeH * 0.76, 20, bladeH * 0.66);

    const gx = hx + side * 8;
    ctx.beginPath();
    ctx.moveTo(gx - 9, -bladeH * 0.36);
    ctx.bezierCurveTo(gx - 12, -bladeH - 22, gx - 10, -bladeH - 68, gx - 7, -bladeH - 86);
    ctx.quadraticCurveTo(gx, -bladeH - 96, gx + 7, -bladeH - 86);
    ctx.bezierCurveTo(gx + 10, -bladeH - 68, gx + 12, -bladeH - 22, gx + 9, -bladeH * 0.36);
    ctx.closePath();

    const hg = ctx.createLinearGradient(gx - 11, 0, gx + 11, 0);
    hg.addColorStop(0, '#6c4221');
    hg.addColorStop(0.45, '#be844d');
    hg.addColorStop(1, '#4c2b14');
    ctx.fillStyle = hg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(26,14,6,0.75)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#d3a655';
    ctx.fillRect(gx - 9.5, -bladeH * 0.56, 19, 10);
  }
  ctx.restore();
}

function drawSawdustMound(amount) {
  if (amount <= 0.01) return;
  const baseW = 78 + amount * 144;
  const peakH = 12 + amount * 74;
  const cx = CUT_CX + 6;

  ctx.save();
  ctx.fillStyle = 'rgba(6,4,2,0.52)';
  ctx.beginPath();
  ctx.ellipse(cx, GROUND_Y + 6, baseW * 1.14, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Organic curved sawdust pile (no hard triangular apex)
  ctx.beginPath();
  ctx.moveTo(cx - baseW, GROUND_Y + 6);
  ctx.bezierCurveTo(
    cx - baseW * 0.45,
    GROUND_Y - peakH * 0.15,
    cx - baseW * 0.25,
    GROUND_Y - peakH,
    cx,
    GROUND_Y - peakH
  );
  ctx.bezierCurveTo(
    cx + baseW * 0.26,
    GROUND_Y - peakH,
    cx + baseW * 0.46,
    GROUND_Y - peakH * 0.18,
    cx + baseW,
    GROUND_Y + 6
  );
  ctx.closePath();

  const mg = ctx.createLinearGradient(cx - baseW * 0.55, GROUND_Y - peakH, cx + baseW * 0.55, GROUND_Y + 6);
  mg.addColorStop(0, '#f4cf82');
  mg.addColorStop(0.48, '#d9a04e');
  mg.addColorStop(1, '#8c5a26');
  ctx.fillStyle = mg;
  ctx.fill();

  // Warm sunlit dust rim
  ctx.strokeStyle = 'rgba(255, 232, 178, 0.34)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - baseW * 0.72, GROUND_Y - 2);
  ctx.quadraticCurveTo(cx - baseW * 0.2, GROUND_Y - peakH * 0.96, cx + 6, GROUND_Y - peakH + 2);
  ctx.stroke();
  ctx.restore();
}

function drawSawdustShower(p, cutDepth) {
  const active = smoothstep(0.08, 0.24, p) * (1 - smoothstep(0.84, 0.99, p));
  const kerfY = CUT_CY - LOG_RY + LOG_RY * 2 * cutDepth;

  if (active > 0.02) {
    ctx.save();
    ctx.globalAlpha = active * 0.62;
    ctx.drawImage(dustGlowCanvas, CUT_CX - 110, kerfY - 28, 220, 180);
    ctx.drawImage(dustGlowCanvas, CUT_CX - 150, kerfY + 50, 300, 190);
    ctx.restore();
  }

  ctx.save();
  for (const s of sawdust) {
    const age = p - s.birth;
    if (age < 0 || age > 0.28) continue;
    const t = age * 4.2;
    const spawnDepth = clamp(lerp(0.08, 1.0, (s.birth - 0.1) / 0.72), 0.08, 1.0);
    const sx = CUT_CX + s.xOff + s.vx * 0.34 * t;
    const sy =
      CUT_CY - LOG_RY + LOG_RY * 2 * spawnDepth + s.vy * 0.5 * t + 0.5 * s.gravity * 0.14 * t * t;
    if (sy > GROUND_Y + 4) continue;

    const fade = 1 - age / 0.28;
    ctx.globalAlpha = fade * (0.45 + 0.55 * active);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(s.rot + s.spin * t);
    ctx.fillStyle = s.col;
    ctx.fillRect(-s.size * 0.5 * s.stretch, -s.size * 0.5, s.size * s.stretch, s.size);
    ctx.restore();
  }
  ctx.restore();

  ctx.save();
  for (const m of motes) {
    const mx = m.x + m.driftX * p;
    const my = m.y + m.driftY * p;
    ctx.globalAlpha = m.alpha * (0.3 + 0.7 * smoothstep(0.15, 0.75, p));
    ctx.fillStyle = '#f6d899';
    ctx.beginPath();
    ctx.arc(mx, my, m.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function updateReadout(p, cutDepth) {
  const pct = Math.round(cutDepth * 100);
  depthReadout.textContent = `KERF ${String(pct).padStart(2, '0')}%`;
  barFill.style.width = `${Math.max(4, pct)}%`;
  if (p < 0.2) stageLabel.textContent = '01 · Taut Saw';
  else if (p < 0.8) stageLabel.textContent = '02 · Deep Kerf';
  else stageLabel.textContent = '03 · Parted Halves';
}

function render(progress) {
  const p = clamp(progress, 0, 1);

  const cutDepth = lerp(0.08, 1.0, smoothstep(0.06, 0.82, p));
  const dropT = smoothstep(0.8, 1.0, p);
  const sawLiftT = smoothstep(0.82, 0.98, p);
  const moundT = smoothstep(0.12, 0.96, p);
  const kerfY = CUT_CY - LOG_RY + LOG_RY * 2 * Math.min(cutDepth, 0.99);

  updateReadout(p, cutDepth);

  ctx.save();
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Cover-fit forest backdrop
  const cover = Math.max(width / V_W, height / V_H);
  const ox = (width - V_W * cover) * 0.5;
  const oy = (height - V_H * cover) * 0.5;
  ctx.drawImage(backdropCanvas, ox, oy, V_W * cover, V_H * cover);

  // Fit scene artwork cleanly inside viewport
  const scale = Math.min(width / V_W, height / V_H);
  const fx = (width - V_W * scale) * 0.5;
  const fy = (height - V_H * scale) * 0.5;
  ctx.translate(fx, fy);
  ctx.scale(scale, scale);

  // Ground shadow under log assembly
  ctx.fillStyle = 'rgba(0,0,0,0.46)';
  ctx.beginPath();
  ctx.ellipse(590, GROUND_Y + 8, 410, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  // Back legs of sawhorse
  drawSawhorseBack();

  // Growing golden sawdust mound beneath the cut plane
  drawSawdustMound(moundT);

  // 1. REAR LOG HALF (anchored firmly on the sawhorse, receding up-left)
  drawObliqueCylinder(300, 344, CUT_CX, CUT_CY, LOG_RX, LOG_RY);
  // Exposed freshly-sawn concentric end-grain face at the cut plane (visible as the front chunk parts away)
  drawEndGrain(CUT_CX, CUT_CY, LOG_RX, LOG_RY, 1.0, dropT > 0.05);

  // Front cradle legs holding the rear log solidly
  drawSawhorseFront();

  // DARK SPLIT KERF ABOVE THE SAW BLADE (physically accurate vertical slice!)
  if (dropT < 0.72) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(CUT_CX, CUT_CY, LOG_RX + 8, LOG_RY + 8, 0, 0, Math.PI * 2);
    ctx.clip();
    const splitOpen = lerp(4, 18, cutDepth);
    ctx.fillStyle = 'rgba(12, 7, 4, 0.94)';
    ctx.fillRect(
      CUT_CX - LOG_RX - 10,
      CUT_CY - LOG_RY - 10,
      LOG_RX * 2 + 20,
      kerfY - (CUT_CY - LOG_RY) + splitOpen
    );
    ctx.fillStyle = 'rgba(232, 178, 102, 0.48)';
    ctx.fillRect(CUT_CX - LOG_RX - 6, kerfY - 5, LOG_RX * 2 + 12, 5);
    ctx.restore();
  }

  // FRONT LOG HALF (flush with the cut plane at p=0; splits slightly wider during cut; drops & tumbles right at end)
  const frontStartX = CUT_CX + lerp(0, 198, dropT) + smoothstep(0.08, 0.8, p) * 14;
  const frontStartY = CUT_CY + lerp(0, 110, dropT) + smoothstep(0.08, 0.8, p) * 6;
  const sagRot = smoothstep(0.42, 0.8, p) * 0.025;
  const frontRot = sagRot + dropT * 0.2;

  const isBucking = p > 0.08 && p < 0.82;
  const strokeOsc = isBucking ? Math.sin(p * Math.PI * 2 * KNOBS.strokeCycles) * 86 : 0;
  const strokeSpeed = isBucking ? Math.abs(Math.cos(p * Math.PI * 2 * KNOBS.strokeCycles)) : 0;
  const sawX = lerp(CUT_CX + strokeOsc, 458, sawLiftT);
  const sawY = lerp(kerfY, 316, sawLiftT);
  const sawAng = lerp(strokeOsc * -0.0005, -0.07, sawLiftT);

  // Draw the front log half's BACK side & uncut cylinder BEFORE the saw ONLY when lifted free,
  // or clip its bark cylinder so the saw blade visibly cuts straight down through the wood!
  ctx.save();
  ctx.translate(frontStartX, frontStartY);
  ctx.rotate(frontRot);
  drawObliqueCylinder(0, 0, 186, 52, LOG_RX, LOG_RY);
  drawEndGrain(186, 52, LOG_RX, LOG_RY, 0.84, false);
  // Only reveal the freshly-sawn left end face once the half has dropped free!
  if (dropT > 0.14) {
    drawEndGrain(0, 0, LOG_RX, LOG_RY, 1.0, true);
  }
  ctx.restore();

  // Crisp dark vertical kerf slice carved cleanly through the log bark while sawing
  if (dropT < 0.14 && p > 0.04) {
    const kerfBottom = Math.min(CUT_CY + LOG_RY, kerfY + 4);
    const halfGapTop = lerp(4, 15, cutDepth);
    ctx.save();
    ctx.fillStyle = '#0c0704';
    ctx.beginPath();
    ctx.moveTo(CUT_CX - halfGapTop, CUT_CY - LOG_RY - 2);
    ctx.lineTo(CUT_CX + halfGapTop, CUT_CY - LOG_RY - 2);
    ctx.lineTo(CUT_CX + 3, kerfBottom);
    ctx.lineTo(CUT_CX - 3, kerfBottom);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(236, 184, 106, 0.72)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // CROSSCUT SAW BLADE (drawn ONCE so it reads razor-clean, biting straight into the dark kerf line!)
  if (dropT > 0.05) {
    // At end stop: rested solidly across top of rear log section
    drawCrosscutSaw(sawX, sawY, sawAng, 0);
  } else {
    // While bucking: draw the upper saw body & handles clearly above/inside the kerf line,
    // softly masking nothing at the teeth so the viewer unmistakably reads the saw cutting downward!
    drawCrosscutSaw(sawX, sawY, sawAng, strokeSpeed);
  }

  // Sawdust plume & lingering backlit sunbeam motes
  drawSawdustShower(p, cutDepth);

  // Subtle dark forest framing vignette
  const vig = ctx.createRadialGradient(V_W * 0.5, V_H * 0.52, 340, V_W * 0.5, V_H * 0.5, 860);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(8,10,8,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(-120, -120, V_W + 240, V_H + 240);

  ctx.restore();
}

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  render(proxy.p);
}

const proxy = { p: 0 };

buildAssets();
resize();
window.addEventListener('resize', resize);

document.fonts.load('700 48px "Mona Sans Var"').then(() => {
  render(proxy.p);
  ScrollTrigger.refresh();
});

gsap.to(proxy, {
  p: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: REDUCED ? true : KNOBS.scrub,
  },
  onUpdate: () => render(proxy.p),
});
