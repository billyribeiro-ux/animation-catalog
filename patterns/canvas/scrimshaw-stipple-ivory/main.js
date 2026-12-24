import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const CONFIG = {
  scrub: 0.65,
  seed: 1848,
  stippleCap: 3400,
};

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d', { alpha: false });

const phaseDot = document.getElementById('phaseDot');
const phaseLabel = document.getElementById('phaseLabel');
const dotsVal = document.getElementById('dotsVal');
const inkVal = document.getElementById('inkVal');
const depthVal = document.getElementById('depthVal');
const scrollHint = document.getElementById('scrollHint');
const stepEls = [
  document.getElementById('step0'),
  document.getElementById('step1'),
  document.getElementById('step2'),
];
const fillEls = [
  document.getElementById('fill0'),
  document.getElementById('fill1'),
  document.getElementById('fill2'),
];

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

let width = 1280;
let height = 720;
let dpr = 1;
let art = { cx: 800, cy: 360, scale: 1 };

const deskCanvas = document.createElement('canvas');
const toothCanvas = document.createElement('canvas');

function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

// Local normalized tooth coordinates: centered around (0, 0), height ~460, max width ~290
// Broad curved sperm-whale tooth silhouette giving generous flat enamel canvas for the bark!
function traceToothPath(c) {
  c.beginPath();
  c.moveTo(-4, -228); // gently curved crown apex
  c.bezierCurveTo(64, -206, 126, -124, 152, 8);
  c.bezierCurveTo(166, 86, 158, 174, 122, 224);
  c.bezierCurveTo(84, 240, -76, 242, -118, 218);
  c.bezierCurveTo(-148, 154, -142, 46, -118, -46);
  c.bezierCurveTo(-96, -132, -56, -214, -4, -228);
  c.closePath();
}

// Build deterministic stipple field + engraved fine lines for a 19th-c. three-masted whaling bark
// Every dot has (x, y, size, shade, order) inside the tooth's broad enamel window
const dots = [];
const strokes = [];

function buildEngravingGeometry() {
  const rand = mulberry32(CONFIG.seed);

  function addDot(x, y, s, w, orderBias) {
    // Keep strictly inside tooth silhouette
    const tx = x;
    const ty = y;
    const halfW = ty < -40 ? 92 + (ty + 220) * 0.25 : 136 - (ty - 40) * 0.08;
    if (Math.abs(tx) > halfW * 0.88 || ty < -178 || ty > 192) return;
    dots.push({
      x: tx,
      y: ty,
      s,
      w,
      order: clamp01(orderBias + (rand() - 0.5) * 0.12),
    });
  }

  function addLine(x0, y0, x1, y1, width, orderBias, alpha = 0.9) {
    strokes.push({
      x0,
      y0,
      x1,
      y1,
      width,
      order: clamp01(orderBias),
      alpha,
    });
  }

  function addCurvePoints(pts, width, orderBias, alpha = 0.9) {
    for (let i = 0; i < pts.length - 1; i++) {
      addLine(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], width, orderBias, alpha);
    }
  }

  // 1. Hull silhouette (broadside bark heading slightly left)
  const hullTop = [];
  const hullBot = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    const x = -86 + t * 172;
    const sheerY = 44 - Math.sin(t * Math.PI) * -4 + Math.pow((t - 0.5) * 2, 2) * -8;
    const keelY = 82 + Math.sin(t * Math.PI) * 14 - Math.pow((t - 0.5) * 2, 2) * 10;
    hullTop.push([x, sheerY]);
    hullBot.push([x, keelY]);
  }
  addCurvePoints(hullTop, 1.5, 0.28, 0.95);
  addCurvePoints(hullBot, 1.4, 0.34, 0.9);
  addLine(-86, 36, -86, 72, 1.4, 0.3, 0.9);
  addLine(86, 36, 86, 72, 1.4, 0.32, 0.9);

  // White waist stripe with painted gunports
  const stripeY1 = 56;
  const stripeY2 = 66;
  addLine(-82, stripeY1, 82, stripeY1, 0.85, 0.36, 0.72);
  addLine(-80, stripeY2, 80, stripeY2, 0.85, 0.36, 0.72);
  for (let g = -66; g <= 66; g += 15) {
    addDot(g, 61, 3.0, 1.0, 0.4);
  }

  // Bowsprit + jibboom reaching left-upward
  addLine(-84, 38, -118, 22, 1.6, 0.38, 0.95);
  addLine(-84, 42, -114, 29, 0.9, 0.4, 0.75);
  // Stern gallery detail & rudder
  addLine(86, 40, 95, 44, 1.1, 0.35, 0.85);
  addLine(95, 44, 93, 62, 1.1, 0.36, 0.85);

  // Stipple shading along lower curved hull belly (dense toward keel!)
  for (let i = 0; i < 620; i++) {
    const t = rand();
    const x = -84 + t * 168;
    const topY = 44 + Math.pow((t - 0.5) * 2, 2) * -8;
    const botY = 82 + Math.sin(t * Math.PI) * 14 - Math.pow((t - 0.5) * 2, 2) * 10;
    const v = Math.pow(rand(), 0.72);
    const y = topY + (botY - topY) * v;
    if (y > 54 && y < 68 && Math.abs(x) < 76) continue; // preserve bright gunport stripe
    addDot(x, y, 1.5 + rand() * 1.15, 0.65 + v * 0.35, 0.25 + t * 0.28);
  }

  // 2. Three masts (fore, main, mizzen) + yards + crow's nests
  const masts = [
    { x: -42, top: -98, base: 42, w: 2.0, sailW: 26, rows: 3 },
    { x: 4, top: -124, base: 43, w: 2.4, sailW: 32, rows: 3 },
    { x: 48, top: -92, base: 42, w: 1.8, sailW: 22, rows: 2 },
  ];

  for (let m = 0; m < masts.length; m++) {
    const mast = masts[m];
    addLine(mast.x, mast.base, mast.x, mast.top, mast.w, 0.14 + m * 0.08, 0.96);

    // Billowing square sails shaded by fine stipple density!
    for (let r = 0; r < mast.rows; r++) {
      const yTop = mast.base - 14 - r * 36 - (m === 1 ? 6 : 0);
      const sH = 26 - r * 3;
      const yBot = yTop - sH;
      const sw = mast.sailW * (1 - r * 0.15);
      const billow = -6.5 - (2 - r) * 2; // wind filling all sails forward (left)

      // Upper yardarm & gracefully arched foot
      addLine(mast.x - sw, yBot, mast.x + sw, yBot, 1.35, 0.18 + r * 0.08, 0.94);
      const footPts = [
        [mast.x - sw + 1, yTop],
        [mast.x - sw * 0.3, yTop - 4.2],
        [mast.x + sw * 0.35, yTop - 4.0],
        [mast.x + sw + 1, yTop],
      ];
      addCurvePoints(footPts, 0.95, 0.24 + r * 0.08, 0.85);

      const sailL = [
        [mast.x - sw, yBot],
        [mast.x - sw + billow, (yBot + yTop) * 0.5],
        [mast.x - sw + 1, yTop],
      ];
      const sailR = [
        [mast.x + sw, yBot],
        [mast.x + sw + billow * 0.48, (yBot + yTop) * 0.52],
        [mast.x + sw + 1, yTop],
      ];
      addCurvePoints(sailL, 1.0, 0.22 + r * 0.08, 0.88);
      addCurvePoints(sailR, 1.0, 0.22 + r * 0.08, 0.88);

      // Stipple shading strictly inside curved billowing canvas belly
      const count = m === 1 ? 150 : 102;
      for (let k = 0; k < count; k++) {
        const u = rand();
        const v = rand();
        if (rand() > 0.18 + u * 0.55 + v * 0.35) continue;
        const leftX = mast.x - sw + Math.sin(v * Math.PI) * billow + v * 1;
        const rightX = mast.x + sw + Math.sin(v * Math.PI) * billow * 0.48 + v * 1;
        const sx = leftX + u * (rightX - leftX);
        const footArch = Math.sin(u * Math.PI) * -4.0 * v;
        const sy = yBot + v * (yTop - yBot) + footArch;
        addDot(sx, sy, 1.2 + rand() * 0.82, 0.52 + u * 0.35, 0.12 + m * 0.12 + (1 - v) * 0.12);
      }
    }

    // Masthead crow's nest / fighting top
    addLine(mast.x - 8, mast.base - 52, mast.x + 8, mast.base - 52, 1.4, 0.2, 0.88);
  }

  // Pennant fluttering from mainmast peak
  const pen = [
    [4, -124],
    [-12, -128],
    [-26, -122],
    [-40, -126],
  ];
  addCurvePoints(pen, 1.15, 0.16, 0.9);
  addLine(4, -120, -14, -123, 0.8, 0.17, 0.8);

  // Jib triangular sails flying off bowsprit
  addLine(-116, 23, -42, -92, 0.85, 0.42, 0.72);
  addLine(-102, 30, -42, -60, 0.85, 0.44, 0.72);
  addLine(-88, 36, -42, -26, 0.75, 0.46, 0.65);

  // Standing rigging, stays & ratlines
  addLine(-42, -92, 4, -118, 0.7, 0.48, 0.6);
  addLine(4, -118, 48, -88, 0.7, 0.5, 0.6);
  addLine(48, -88, 86, 38, 0.75, 0.52, 0.64);
  for (let m = 0; m < masts.length; m++) {
    const mx = masts[m].x;
    addLine(mx, masts[m].base - 50, mx - 14, 42, 0.65, 0.5, 0.55);
    addLine(mx, masts[m].base - 50, mx + 14, 42, 0.65, 0.5, 0.55);
  }

  // 3. Soft wispy maritime trade-wind clouds stretched horizontally above the sails
  for (let i = 0; i < 520; i++) {
    const band = i % 3;
    const cx = band === 0 ? -36 : band === 1 ? 38 : 0;
    const cy = band === 0 ? -136 : band === 1 ? -118 : -156;
    const rx = band === 2 ? 52 : 64;
    const ry = band === 2 ? 12 : 14;
    const a = rand() * Math.PI * 2;
    const rr = Math.pow(rand(), 0.7);
    const x = cx + Math.cos(a) * rx * rr;
    const y = cy + Math.sin(a) * ry * rr;
    if (y > -106) continue;
    addDot(x, y, 1.05 + rand() * 0.78, 0.36 + (1 - rr) * 0.28, 0.58 + (x + 100) / 360);
  }

  // Fine horizontal engraved sky sunbeams near crown
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI * 0.85 + (i / 6) * Math.PI * 0.7;
    addLine(
      6 + Math.cos(a) * 18,
      -52 + Math.sin(a) * 18,
      6 + Math.cos(a) * 112,
      -52 + Math.sin(a) * 95,
      0.55,
      0.66 + i * 0.02,
      0.28
    );
  }

  // 4. Rolling carved ocean swells & foam stipple beneath the keel
  for (let row = 0; row < 5; row++) {
    const baseY = 82 + row * 18;
    const pts = [];
    for (let i = 0; i <= 28; i++) {
      const t = i / 28;
      const x = -118 + t * 246;
      const wy = baseY + Math.sin(t * Math.PI * 4.5 + row * 1.1) * (4.5 - row * 0.4);
      pts.push([x, wy]);
    }
    addCurvePoints(pts, 1.15 - row * 0.08, 0.62 + row * 0.05, 0.86 - row * 0.09);

    // Stippled troughs between wave crests
    const wDots = 175 - row * 14;
    for (let d = 0; d < wDots; d++) {
      const t = rand();
      const x = -112 + t * 234;
      const wy =
        baseY +
        Math.sin(t * Math.PI * 4.5 + row * 1.1) * 4 +
        rand() * 11;
      addDot(x, wy, 1.25 + rand() * 0.9, 0.55 + (1 - row / 5) * 0.3, 0.64 + row * 0.05);
    }
  }

  // Distant spouting whale fluke silhouette breaching at lower-right swell
  addCurvePoints(
    [
      [68, 134],
      [78, 120],
      [94, 114],
      [88, 128],
      [98, 134],
    ],
    1.3,
    0.84,
    0.92
  );
  for (let i = 0; i < 60; i++) {
    addDot(
      76 + (rand() - 0.5) * 26,
      125 + (rand() - 0.5) * 14,
      1.3 + rand() * 0.9,
      0.85,
      0.85
    );
  }
  // Tiny spout plume
  for (let i = 0; i < 36; i++) {
    const t = rand();
    addDot(
      62 + (rand() - 0.5) * (6 + t * 14),
      118 - t * 18,
      1.1 + rand() * 0.6,
      0.55,
      0.88
    );
  }

  // 5. Traditional elliptical rope cartouche frame & 1848 scroll ticks at base
  const frameSegs = 68;
  for (let i = 0; i < frameSegs; i++) {
    const a0 = (i / frameSegs) * Math.PI * 2;
    const a1 = ((i + 0.72) / frameSegs) * Math.PI * 2;
    const x0 = 4 + Math.cos(a0) * 114;
    const y0 = 166 + Math.sin(a0) * 16;
    const x1 = 4 + Math.cos(a1) * 114;
    const y1 = 166 + Math.sin(a1) * 16;
    if (y0 > 152 && y0 < 184 && Math.abs(x0 - 4) < 108) {
      if (i % 2 === 0) addLine(x0, y0, x1, y1, 0.9, 0.86, 0.55);
    }
  }
  // Decorative bottom wave ribbon beneath hull
  for (let i = 0; i < 42; i++) {
    const t = i / 41;
    const rx = -88 + t * 182;
    const ry = 172 + Math.sin(t * Math.PI) * 8;
    addDot(rx, ry, 1.5, 0.72, 0.88 + t * 0.08);
    if (i % 2 === 0) addDot(rx, ry + 5, 1.2, 0.58, 0.9 + t * 0.06);
  }

  // Sort dots strictly by reveal order for clean dot-by-dot progression & scribe tracking
  dots.sort((a, b) => a.order - b.order);
  if (dots.length > CONFIG.stippleCap) {
    dots.length = CONFIG.stippleCap;
  }
  strokes.sort((a, b) => a.order - b.order);
}

// Pre-allocated dust shavings around active scribe tip
const shavings = [];
const randS = mulberry32(4455);
for (let i = 0; i < 56; i++) {
  shavings.push({
    dx: (randS() - 0.5) * 44,
    dy: (randS() - 0.5) * 30,
    len: 2 + randS() * 5,
    ang: randS() * Math.PI,
    alpha: 0.45 + randS() * 0.5,
  });
}

function computeLayout() {
  const narrow = width <= 780;
  if (narrow) {
    art.cx = width * 0.5;
    art.cy = height * 0.72;
    art.scale = Math.min(width / 380, (height * 0.56) / 480);
  } else {
    const leftReserve = Math.min(width * 0.36, 460);
    const availW = width - leftReserve - 64;
    const availH = height - 76;
    art.cx = leftReserve + availW * 0.5;
    art.cy = height * 0.5;
    art.scale = Math.min(availW / 440, availH / 500);
  }
}

function buildDeskLayer() {
  deskCanvas.width = Math.round(width * dpr);
  deskCanvas.height = Math.round(height * dpr);
  const d = deskCanvas.getContext('2d');
  d.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Warm dark walnut captain's desk illuminated by oil-lamp glow from upper-right
  const base = d.createRadialGradient(
    art.cx - 40,
    art.cy - 90,
    30,
    width * 0.56,
    height * 0.5,
    Math.max(width, height) * 0.92
  );
  base.addColorStop(0, '#3a2b1e');
  base.addColorStop(0.45, '#221810');
  base.addColorStop(1, '#0f0b08');
  d.fillStyle = base;
  d.fillRect(0, 0, width, height);

  // Plank seams & subtle wood grain fibers
  const r = mulberry32(707);
  const plankH = 148;
  for (let py = 0; py < height; py += plankH) {
    d.strokeStyle = 'rgba(0,0,0,0.34)';
    d.lineWidth = 1.5;
    d.beginPath();
    d.moveTo(0, py);
    d.lineTo(width, py);
    d.stroke();
    d.strokeStyle = 'rgba(218,176,124,0.04)';
    d.beginPath();
    d.moveTo(0, py + 2);
    d.lineTo(width, py + 2);
    d.stroke();
  }

  for (let i = 0; i < 240; i++) {
    const yy = r() * height;
    const amp = 2 + r() * 7;
    d.strokeStyle = i % 3 === 0 ? 'rgba(18,12,8,0.22)' : 'rgba(212,164,110,0.032)';
    d.lineWidth = 0.8 + r() * 1.4;
    d.beginPath();
    d.moveTo(0, yy);
    d.bezierCurveTo(
      width * 0.3,
      yy + amp,
      width * 0.65,
      yy - amp * 0.8,
      width,
      yy + (r() - 0.5) * 6
    );
    d.stroke();
  }

  // Subtle brass nautical compass rose rule faintly engraved on the lower-right desk edge
  d.save();
  d.translate(art.cx + art.scale * 172, art.cy - art.scale * 140);
  d.strokeStyle = 'rgba(212, 166, 94, 0.08)';
  d.lineWidth = 1;
  d.beginPath();
  d.arc(0, 0, 56, 0, Math.PI * 2);
  d.stroke();
  d.beginPath();
  d.arc(0, 0, 44, 0, Math.PI * 2);
  d.stroke();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    d.beginPath();
    d.moveTo(Math.cos(a) * 44, Math.sin(a) * 44);
    d.lineTo(Math.cos(a) * (i % 4 === 0 ? 64 : 52), Math.sin(a) * (i % 4 === 0 ? 64 : 52));
    d.stroke();
  }
  d.restore();
}

function buildToothLayer() {
  toothCanvas.width = Math.round(width * dpr);
  toothCanvas.height = Math.round(height * dpr);
  const t = toothCanvas.getContext('2d');
  t.setTransform(dpr, 0, 0, dpr, 0, 0);

  t.save();
  t.translate(art.cx, art.cy);
  t.scale(art.scale, art.scale);

  // Soft cast drop shadow on walnut desk
  t.save();
  t.translate(18, 22);
  traceToothPath(t);
  t.fillStyle = 'rgba(0,0,0,0.62)';
  t.fill();
  t.restore();

  t.save();
  t.translate(6, 9);
  traceToothPath(t);
  t.fillStyle = 'rgba(0,0,0,0.34)';
  t.fill();
  t.restore();

  // Main sculptural whale ivory body gradient (warm cream crown -> honey amber root)
  traceToothPath(t);
  const ivoryGrad = t.createLinearGradient(-132, -160, 148, 210);
  ivoryGrad.addColorStop(0, '#f3e8cf');
  ivoryGrad.addColorStop(0.28, '#eee0c1');
  ivoryGrad.addColorStop(0.58, '#e1cba0');
  ivoryGrad.addColorStop(0.84, '#c7ab7c');
  ivoryGrad.addColorStop(1, '#9c7f54');
  t.fillStyle = ivoryGrad;
  t.fill();

  t.save();
  traceToothPath(t);
  t.clip();

  // 3D cylindrical volume shading across curved enamel face
  const cyl = t.createLinearGradient(-146, 0, 160, 0);
  cyl.addColorStop(0, 'rgba(66, 46, 24, 0.34)');
  cyl.addColorStop(0.22, 'rgba(255, 248, 232, 0.28)');
  cyl.addColorStop(0.42, 'rgba(255, 250, 238, 0.36)');
  cyl.addColorStop(0.75, 'rgba(134, 102, 62, 0.14)');
  cyl.addColorStop(1, 'rgba(54, 38, 18, 0.44)');
  t.fillStyle = cyl;
  t.fillRect(-170, -245, 340, 500);

  // Subtle natural dentin growth rings & organic ivory tone striations (softened for photorealism)
  const r = mulberry32(991);
  for (let i = 0; i < 42; i++) {
    const xOff = -126 + i * 6.2 + (r() - 0.5) * 4.5;
    t.strokeStyle = i % 2 === 0 ? 'rgba(128, 96, 56, 0.032)' : 'rgba(255, 250, 236, 0.06)';
    t.lineWidth = 1.4 + r() * 1.8;
    t.beginPath();
    t.moveTo(xOff * 0.22 - 4, -226);
    t.quadraticCurveTo(xOff * 0.96 + (r() - 0.5) * 10, 8, xOff * 0.88, 234);
    t.stroke();
  }

  // Aged cementum root collar texture along lower base edge
  const rootG = t.createLinearGradient(0, 165, 0, 240);
  rootG.addColorStop(0, 'rgba(120, 88, 48, 0)');
  rootG.addColorStop(0.65, 'rgba(108, 76, 38, 0.22)');
  rootG.addColorStop(1, 'rgba(68, 44, 20, 0.56)');
  t.fillStyle = rootG;
  t.fillRect(-160, 165, 330, 80);

  // Subtle enamel highlight gleam along upper-left crown ridge
  const gleam = t.createRadialGradient(-42, -96, 10, -32, -62, 165);
  gleam.addColorStop(0, 'rgba(255, 252, 244, 0.42)');
  gleam.addColorStop(0.45, 'rgba(255, 250, 236, 0.12)');
  gleam.addColorStop(1, 'rgba(255, 250, 236, 0)');
  t.fillStyle = gleam;
  t.fillRect(-160, -240, 320, 480);

  // Faint age micro-fissures near hollow base
  t.strokeStyle = 'rgba(84, 58, 28, 0.26)';
  t.lineWidth = 0.8;
  for (let k = 0; k < 5; k++) {
    const fx = -74 + k * 38 + (r() - 0.5) * 14;
    t.beginPath();
    t.moveTo(fx, 234);
    t.quadraticCurveTo(fx + (r() - 0.5) * 8, 212, fx + (r() - 0.5) * 6, 196 + r() * 14);
    t.stroke();
  }

  t.restore();

  // Crisp subtle ivory silhouette rim
  traceToothPath(t);
  t.strokeStyle = 'rgba(255, 246, 224, 0.24)';
  t.lineWidth = 1.2;
  t.stroke();

  t.restore();
}

function drawScribe(x, y, angle, lifted) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Cast shadow offset depends on whether scribe is pressing into ivory or resting on desk
  const shOff = lifted ? 8 : 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.46)';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(6 + shOff, shOff);
  ctx.lineTo(132 + shOff, shOff);
  ctx.stroke();

  // Tapered hardened steel sail-needle tip
  const tipG = ctx.createLinearGradient(0, -3, 0, 3);
  tipG.addColorStop(0, '#f0f3f5');
  tipG.addColorStop(0.5, '#9ea5ab');
  tipG.addColorStop(1, '#3d4247');
  ctx.fillStyle = tipG;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(44, -4.2);
  ctx.lineTo(44, 4.2);
  ctx.closePath();
  ctx.fill();

  // Turned brass ferrule collar
  const brG = ctx.createLinearGradient(44, -7, 44, 7);
  brG.addColorStop(0, '#f0d39a');
  brG.addColorStop(0.45, '#c19049');
  brG.addColorStop(1, '#6d4b1e');
  ctx.fillStyle = brG;
  ctx.fillRect(44, -6.5, 16, 13);

  // Boxwood turned handle
  const wdG = ctx.createLinearGradient(60, -9, 60, 9);
  wdG.addColorStop(0, '#b98856');
  wdG.addColorStop(0.45, '#7e512d');
  wdG.addColorStop(1, '#3a2210');
  ctx.fillStyle = wdG;
  ctx.beginPath();
  ctx.moveTo(60, -6.5);
  ctx.quadraticCurveTo(106, -10.5, 146, -6.5);
  ctx.arc(146, 0, 6.5, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.quadraticCurveTo(106, 10.5, 60, 6.5);
  ctx.closePath();
  ctx.fill();

  // Specular wood highlight ridge
  ctx.strokeStyle = 'rgba(255,228,186,0.28)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(66, -3.5);
  ctx.quadraticCurveTo(106, -6, 142, -3.5);
  ctx.stroke();

  ctx.restore();
}

function drawSootRag(alpha) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(art.cx + art.scale * 176, art.cy + art.scale * 158);
  ctx.rotate(-0.22);

  // Soft smudged soot shadow on walnut desk
  ctx.fillStyle = 'rgba(0,0,0,0.52)';
  ctx.beginPath();
  ctx.ellipse(6, 10, 46, 30, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // Folded off-white linen rag heavily blackened on the rubbing fold with woven creases
  const ragG = ctx.createLinearGradient(-46, -24, 44, 28);
  ragG.addColorStop(0, '#191512');
  ragG.addColorStop(0.32, '#3d352d');
  ragG.addColorStop(0.66, '#9c8b75');
  ragG.addColorStop(1, '#c9b89e');
  ctx.fillStyle = ragG;
  ctx.beginPath();
  ctx.moveTo(-44, -10);
  ctx.bezierCurveTo(-34, -34, -2, -26, 20, -28);
  ctx.bezierCurveTo(46, -22, 48, 8, 36, 20);
  ctx.bezierCurveTo(18, 34, -12, 24, -30, 28);
  ctx.bezierCurveTo(-50, 20, -52, 2, -44, -10);
  ctx.closePath();
  ctx.fill();

  // Crumpled fold creases and soot edge highlight
  ctx.strokeStyle = 'rgba(18,14,10,0.52)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-30, -14);
  ctx.bezierCurveTo(-12, 4, 8, -4, 30, 8);
  ctx.moveTo(-24, 14);
  ctx.bezierCurveTo(-4, 8, 12, 20, 28, 16);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(242, 228, 202, 0.24)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-16, -20);
  ctx.quadraticCurveTo(14, -16, 36, -6);
  ctx.stroke();
  ctx.restore();
}

function updateUI(p, dotCount, inkAmt) {
  dotsVal.textContent = dotCount.toLocaleString();
  inkVal.textContent = `${Math.round(inkAmt * 100)}%`;
  depthVal.textContent = `${(smoothstep(0.05, 0.78, p) * 0.34).toFixed(2)} mm`;

  let active = 0;
  if (p < 0.2) {
    active = 0;
    phaseLabel.textContent = '01 / Blank Ivory';
    phaseDot.style.background = '#efe1c6';
  } else if (p < 0.72) {
    active = 1;
    phaseLabel.textContent = '02 / Stipple Engraving';
    phaseDot.style.background = '#c3a272';
  } else {
    active = 2;
    phaseLabel.textContent = '03 / Lampblack Rubbed';
    phaseDot.style.background = '#1b1713';
  }

  for (let i = 0; i < 3; i++) {
    stepEls[i].classList.toggle('active', i === active);
  }
  fillEls[0].style.width = `${clamp01(p / 0.33) * 100}%`;
  fillEls[1].style.width = `${clamp01((p - 0.33) / 0.34) * 100}%`;
  fillEls[2].style.width = `${clamp01((p - 0.66) / 0.34) * 100}%`;
  scrollHint.style.opacity = `${1 - smoothstep(0.02, 0.14, p)}`;
}

function render(progress) {
  const p = clamp01(progress);

  // Story progression tailored cleanly to preview-0 (0%), preview-1 (50%), preview-2 (100%):
  // 0.0 -> blank polished whale tooth
  // 0.5 -> ~60% stipple dots & fine scratches clearly visible as raw carved un-inked ivory pits + active scribe
  // 1.0 -> 100% engraved scene darkened to razor-crisp charcoal lampblack soot ink!
  const stippleProg = smoothstep(0.06, 0.76, p);
  const inkAmt = smoothstep(0.64, 0.96, p);
  const dotCount = Math.floor(stippleProg * dots.length);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.drawImage(deskCanvas, 0, 0, width, height);
  ctx.drawImage(toothCanvas, 0, 0, width, height);

  // Draw engraved lines & stipple pits strictly clipped to tooth silhouette
  ctx.save();
  ctx.translate(art.cx, art.cy);
  ctx.scale(art.scale, art.scale);
  traceToothPath(ctx);
  ctx.clip();

  // Interpolate color from raw pale carved ivory pit -> rich rubbed lampblack soot
  // Raw un-inked pits read clearly warm taupe-brown against cream ivory!
  const pitR = Math.round(146 - inkAmt * 124);
  const pitG = Math.round(122 - inkAmt * 104);
  const pitB = Math.round(88 - inkAmt * 74);
  const rimAlpha = (1 - inkAmt * 0.85) * 0.52;

  // 1. Engraved rigging, hull, mast, and wave strokes
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < strokes.length; i++) {
    const s = strokes[i];
    if (s.order > stippleProg) break;
    const localAlpha = clamp01((stippleProg - s.order) / 0.04) * s.alpha;
    const strokeAlpha = localAlpha * (0.48 + inkAmt * 0.52);
    ctx.strokeStyle = `rgba(${pitR}, ${pitG}, ${pitB}, ${strokeAlpha.toFixed(3)})`;
    ctx.lineWidth = s.width * (0.85 + inkAmt * 0.25);
    ctx.beginPath();
    ctx.moveTo(s.x0, s.y0);
    ctx.lineTo(s.x1, s.y1);
    ctx.stroke();
  }

  // 2. Stipple dots (fast fillRect batching for crisp software Canvas performance)
  // Draw subtle bright dust rim behind raw un-inked stipples so mid-frame looks authentically carved!
  if (rimAlpha > 0.04 && dotCount > 0) {
    ctx.fillStyle = `rgba(255, 250, 236, ${rimAlpha.toFixed(3)})`;
    for (let i = 0; i < dotCount; i++) {
      const pt = dots[i];
      ctx.fillRect(pt.x + 0.7, pt.y + 0.7, pt.s, pt.s);
    }
  }

  if (dotCount > 0) {
    const baseA = 0.62 + inkAmt * 0.36;
    ctx.fillStyle = `rgba(${pitR}, ${pitG}, ${pitB}, ${baseA.toFixed(3)})`;
    for (let i = 0; i < dotCount; i++) {
      const pt = dots[i];
      const sz = pt.s * (0.9 + inkAmt * 0.14);
      ctx.fillRect(pt.x - sz * 0.5, pt.y - sz * 0.5, sz, sz);
    }
  }

  // 3. Subtle diagonal soot-rub buff sheen sweeping across finished engraved ivory
  if (inkAmt > 0.15) {
    const sheenX = -150 + inkAmt * 210;
    const sg = ctx.createLinearGradient(sheenX - 60, -180, sheenX + 70, 180);
    sg.addColorStop(0, 'rgba(255, 246, 224, 0)');
    sg.addColorStop(0.5, `rgba(255, 248, 230, ${(0.22 * inkAmt).toFixed(3)})`);
    sg.addColorStop(1, 'rgba(255, 246, 224, 0)');
    ctx.fillStyle = sg;
    ctx.fillRect(-165, -240, 340, 490);
  }

  // 4. Tiny freshly carved pale ivory shavings near active scribe tip during engraving
  if (dotCount > 10 && inkAmt < 0.75) {
    const tip = dots[Math.min(dotCount - 1, dots.length - 1)];
    const shFade = 1 - smoothstep(0.62, 0.78, p);
    ctx.fillStyle = `rgba(255, 250, 236, ${(0.72 * shFade).toFixed(3)})`;
    for (let i = 0; i < shavings.length; i++) {
      const sh = shavings[i];
      ctx.save();
      ctx.translate(tip.x + sh.dx * 0.65, tip.y + sh.dy * 0.65);
      ctx.rotate(sh.ang);
      ctx.fillRect(-sh.len * 0.5, -0.5, sh.len, 1.1);
      ctx.restore();
    }
  }

  ctx.restore(); // end tooth clip

  // Draw resting soot-darkened linen rag in final stage
  drawSootRag(smoothstep(0.68, 0.94, p));

  // Position steel scribe: resting beside blank tooth -> actively stippling at dot tip -> pulled back cleanly
  let scribeX, scribeY, scribeAng, lifted;
  if (p < 0.08) {
    scribeX = art.cx + art.scale * 136;
    scribeY = art.cy + art.scale * 110;
    scribeAng = 0.52;
    lifted = true;
  } else if (p < 0.76 && dotCount > 0) {
    const activePt = dots[Math.min(dotCount - 1, dots.length - 1)];
    scribeX = art.cx + activePt.x * art.scale;
    scribeY = art.cy + activePt.y * art.scale;
    scribeAng = 0.42 + Math.sin(p * 32) * 0.04;
    lifted = false;
  } else {
    const settle = smoothstep(0.76, 0.92, p);
    const lastPt = dots[dots.length - 1];
    const fromX = art.cx + lastPt.x * art.scale;
    const fromY = art.cy + lastPt.y * art.scale;
    const toX = art.cx + art.scale * 144;
    const toY = art.cy + art.scale * 42;
    scribeX = fromX + (toX - fromX) * settle;
    scribeY = fromY + (toY - fromY) * settle;
    scribeAng = 0.42 + settle * 0.34;
    lifted = true;
  }

  drawScribe(scribeX, scribeY, scribeAng, lifted);
  updateUI(p, dotCount, inkAmt);
}

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  computeLayout();
  buildDeskLayer();
  buildToothLayer();
  render(proxy.p);
}

buildEngravingGeometry();
resize();

window.addEventListener('resize', resize);

gsap.to(proxy, {
  p: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reducedMotion ? true : CONFIG.scrub,
  },
  onUpdate: () => render(proxy.p),
});
