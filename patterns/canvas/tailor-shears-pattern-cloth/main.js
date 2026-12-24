import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const stageLabel = document.getElementById('stage-label');
const cutPct = document.getElementById('cut-pct');
const progressFill = document.getElementById('progress-fill');

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const V_W = 1280;
const V_H = 720;

const KNOBS = {
  scrub: 0.6,
  liftSpread: 1.0,
  lintCount: 110,
};

let width = V_W;
let height = V_H;
let woodCanvas;
let tweedCanvas;
let tweedPattern;
let lintParticles = [];
let chalkDust = [];

// Cloth bounding box in virtual 1280x720 table coordinates
const CLOTH = { x: 400, y: 66, w: 812, h: 564 };

// Three coat pattern pieces in virtual cloth coordinates (kept inside CLOTH with margins)
const PIECES = [
  {
    id: 'F-01',
    name: 'FRONT PANEL',
    grain: 'STRAIGHT GRAIN',
    cx: 562,
    cy: 344,
    // Sculptural bespoke coat front: notched lapel, shoulder slope, armhole scye, curved waist/hem
    pts: [
      [446, 566],
      [446, 260],
      [432, 214],
      [462, 186],
      [444, 152],
      [496, 114],
      [584, 128],
      [632, 174],
      [614, 240],
      [648, 302],
      [666, 396],
      [662, 548],
      [554, 578],
    ],
    // Cut separation target offset & rotation
    dx: -24,
    dy: -16,
    rot: -0.095,
    darts: [
      [
        [520, 310],
        [534, 412],
        [548, 310],
      ],
    ],
    grainLine: [
      [512, 176],
      [512, 520],
    ],
    notches: [
      [622, 206],
      [656, 344],
    ],
  },
  {
    id: 'SB-02',
    name: 'SIDE BODY',
    grain: 'BIAS 12°',
    cx: 794,
    cy: 368,
    pts: [
      [718, 566],
      [714, 386],
      [704, 250],
      [738, 172],
      [818, 154],
      [874, 224],
      [866, 348],
      [888, 536],
      [804, 574],
    ],
    dx: 4,
    dy: 26,
    rot: 0.045,
    darts: [
      [
        [752, 268],
        [762, 384],
        [774, 268],
      ],
    ],
    grainLine: [
      [740, 206],
      [740, 526],
    ],
    notches: [
      [709, 314],
      [870, 290],
    ],
  },
  {
    id: 'SL-03',
    name: 'SLEEVE CROWN',
    grain: 'WARP ALIGN',
    cx: 1038,
    cy: 326,
    pts: [
      [940, 534],
      [946, 326],
      [938, 224],
      [982, 138],
      [1044, 114],
      [1106, 154],
      [1138, 248],
      [1128, 376],
      [1136, 526],
      [1038, 548],
    ],
    dx: 42,
    dy: -24,
    rot: 0.115,
    darts: [],
    grainLine: [
      [978, 178],
      [978, 496],
    ],
    notches: [
      [964, 172],
      [1124, 198],
    ],
  },
];

// Utility math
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

// Seeded PRNG for deterministic procedural textures and particles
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

// Build smooth closed path from control points (subtle rounded tension)
function buildPiecePath(context, pts, offsetX = 0, offsetY = 0) {
  const n = pts.length;
  context.beginPath();
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const mx1 = (p0[0] + p1[0]) * 0.5 + offsetX;
    const my1 = (p0[1] + p1[1]) * 0.5 + offsetY;
    const mx2 = (p1[0] + p2[0]) * 0.5 + offsetX;
    const my2 = (p1[1] + p2[1]) * 0.5 + offsetY;
    if (i === 0) context.moveTo(mx1, my1);
    context.quadraticCurveTo(p1[0] + offsetX, p1[1] + offsetY, mx2, my2);
  }
  context.closePath();
}

// Flatten a closed curve into an arc-length sampled polyline for exact cutting & shears placement
function sampleClosedPolyline(pts, samplesPerSeg = 14) {
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const ax = (p0[0] + p1[0]) * 0.5;
    const ay = (p0[1] + p1[1]) * 0.5;
    const bx = p1[0];
    const by = p1[1];
    const cx = (p1[0] + p2[0]) * 0.5;
    const cy = (p1[1] + p2[1]) * 0.5;
    for (let s = 0; s < samplesPerSeg; s++) {
      const t = s / samplesPerSeg;
      const it = 1 - t;
      out.push([
        it * it * ax + 2 * it * t * bx + t * t * cx,
        it * it * ay + 2 * it * t * by + t * t * cy,
      ]);
    }
  }
  let total = 0;
  const cum = [0];
  for (let i = 1; i <= out.length; i++) {
    const a = out[i - 1];
    const b = out[i % out.length];
    total += Math.hypot(b[0] - a[0], b[1] - a[1]);
    cum.push(total);
  }
  return { pts: out, cum, total };
}

const sampledPieces = PIECES.map((p) => sampleClosedPolyline(p.pts, 12));

function getPointAtArc(sampled, frac) {
  const target = clamp(frac, 0, 0.9999) * sampled.total;
  const { pts, cum } = sampled;
  let lo = 0;
  let hi = pts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (cum[mid] <= target) lo = mid;
    else hi = mid - 1;
  }
  const i0 = lo;
  const i1 = (lo + 1) % pts.length;
  const segLen = Math.max(0.001, cum[lo + 1] - cum[lo]);
  const lt = (target - cum[lo]) / segLen;
  const x = lerp(pts[i0][0], pts[i1][0], lt);
  const y = lerp(pts[i0][1], pts[i1][1], lt);
  const ang = Math.atan2(pts[i1][1] - pts[i0][1], pts[i1][0] - pts[i0][0]);
  return { x, y, ang };
}

function buildTextures() {
  // Walnut cutting table woodgrain (1280x720)
  woodCanvas = document.createElement('canvas');
  woodCanvas.width = V_W;
  woodCanvas.height = V_H;
  const wc = woodCanvas.getContext('2d');
  const rng = mulberry32(4109);

  const bgGrad = wc.createLinearGradient(0, 0, V_W, V_H);
  bgGrad.addColorStop(0, '#3a281d');
  bgGrad.addColorStop(0.5, '#2b1d14');
  bgGrad.addColorStop(1, '#1d130d');
  wc.fillStyle = bgGrad;
  wc.fillRect(0, 0, V_W, V_H);

  // Horizontal butcher-block plank seams & grain
  const plankH = 120;
  for (let py = 0; py < V_H; py += plankH) {
    const shade = (rng() - 0.5) * 14;
    wc.fillStyle = shade > 0 ? `rgba(210,160,115,${shade / 255})` : `rgba(8,5,3,${-shade / 180})`;
    wc.fillRect(0, py, V_W, plankH);

    // Subtle organic wood fibers
    for (let g = 0; g < 65; g++) {
      const gy = py + rng() * plankH;
      const alpha = 0.04 + rng() * 0.09;
      wc.strokeStyle = rng() > 0.35 ? `rgba(18,10,5,${alpha})` : `rgba(165,116,74,${alpha * 0.55})`;
      wc.lineWidth = 0.7 + rng() * 1.6;
      wc.beginPath();
      let wy = gy;
      wc.moveTo(0, wy);
      const freq = 0.004 + rng() * 0.006;
      const amp = 1.5 + rng() * 4.2;
      const phase = rng() * Math.PI * 2;
      for (let x = 0; x <= V_W; x += 64) {
        wy = gy + Math.sin(x * freq + phase) * amp;
        wc.lineTo(x, wy);
      }
      wc.stroke();
    }

    // Plank joint groove
    wc.fillStyle = 'rgba(8,4,2,0.52)';
    wc.fillRect(0, py, V_W, 1.5);
    wc.fillStyle = 'rgba(202,154,108,0.09)';
    wc.fillRect(0, py + 1.5, V_W, 1);
  }

  // Soft studio skylight glow over table
  const glow = wc.createRadialGradient(780, 260, 80, 740, 340, 760);
  glow.addColorStop(0, 'rgba(255, 224, 178, 0.14)');
  glow.addColorStop(0.6, 'rgba(255, 210, 160, 0.03)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0.36)');
  wc.fillStyle = glow;
  wc.fillRect(0, 0, V_W, V_H);

  // Herringbone charcoal-slate wool tweed tile (96x96)
  tweedCanvas = document.createElement('canvas');
  tweedCanvas.width = 96;
  tweedCanvas.height = 96;
  const tc = tweedCanvas.getContext('2d');
  const trng = mulberry32(9917);

  tc.fillStyle = '#31353b';
  tc.fillRect(0, 0, 96, 96);

  const colW = 12;
  const rowH = 6;
  for (let x = -colW; x < 96 + colW; x += colW) {
    const dir = (Math.floor(x / colW) & 1) === 0 ? 1 : -1;
    for (let y = -rowH * 2; y < 96 + rowH * 2; y += rowH) {
      const tone = trng();
      let col;
      if (tone > 0.88) col = '#6f6253'; // warm taupe fleck
      else if (tone > 0.82) col = '#7a4d3b'; // subtle Donegal rust fleck
      else if (tone > 0.45) col = '#4a4f57';
      else if (tone > 0.2) col = '#272a30';
      else col = '#3c4047';

      tc.strokeStyle = col;
      tc.lineWidth = 2.6;
      tc.beginPath();
      if (dir > 0) {
        tc.moveTo(x, y);
        tc.lineTo(x + colW, y + rowH);
      } else {
        tc.moveTo(x, y + rowH);
        tc.lineTo(x + colW, y);
      }
      tc.stroke();

      // Secondary weft highlight thread
      tc.strokeStyle = tone > 0.55 ? 'rgba(218, 212, 200, 0.14)' : 'rgba(10, 12, 16, 0.26)';
      tc.lineWidth = 0.85;
      tc.beginPath();
      tc.moveTo(x + 1, y + 2);
      tc.lineTo(x + colW - 1, y + (dir > 0 ? rowH + 1 : -1));
      tc.stroke();
    }
  }
  tweedPattern = ctx.createPattern(tweedCanvas, 'repeat');

  // Lint fibers & chalk dust pool
  const prng = mulberry32(7331);
  lintParticles = [];
  for (let i = 0; i < KNOBS.lintCount; i++) {
    lintParticles.push({
      spawnAt: 0.1 + prng() * 0.65,
      ang: (prng() - 0.5) * Math.PI * 2,
      dist: 12 + prng() * 44,
      len: 3 + prng() * 6,
      rot: prng() * Math.PI,
      col: prng() > 0.5 ? '#c4bdb0' : prng() > 0.3 ? '#8e624d' : '#f2ede4',
    });
  }
  chalkDust = [];
  for (let i = 0; i < 64; i++) {
    chalkDust.push({
      spawnAt: 0.08 + prng() * 0.68,
      ang: (prng() - 0.5) * Math.PI * 2,
      dist: 6 + prng() * 32,
      r: 0.9 + prng() * 2.2,
    });
  }
}

function drawBrassRuler() {
  const rx = 400;
  const ry = 666;
  const rw = 812;
  const rh = 24;

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.48)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;

  const grad = ctx.createLinearGradient(rx, ry, rx, ry + rh);
  grad.addColorStop(0, '#d7b46a');
  grad.addColorStop(0.45, '#b68d43');
  grad.addColorStop(1, '#7c5d26');
  ctx.fillStyle = grad;
  ctx.fillRect(rx, ry, rw, rh);
  ctx.restore();

  ctx.strokeStyle = 'rgba(42, 29, 10, 0.72)';
  ctx.lineWidth = 1;
  ctx.strokeRect(rx + 0.5, ry + 0.5, rw - 1, rh - 1);

  // Engraved cm ticks & crisp numbers
  ctx.strokeStyle = 'rgba(32, 21, 7, 0.8)';
  ctx.fillStyle = 'rgba(32, 21, 7, 0.86)';
  ctx.font = '600 9px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'center';
  const totalCm = 40;
  const step = rw / totalCm;
  for (let i = 0; i <= totalCm; i++) {
    const tx = rx + i * step;
    const isMajor = i % 5 === 0;
    const h = isMajor ? 11 : i % 2 === 0 ? 7 : 4.5;
    ctx.beginPath();
    ctx.moveTo(tx, ry);
    ctx.lineTo(tx, ry + h);
    ctx.stroke();
    if (isMajor && i > 0 && i < totalCm) {
      ctx.fillText(String(i), tx, ry + 20);
    }
  }
  ctx.textAlign = 'left';
  ctx.fillText('CM', rx + 8, ry + 20);
}

function drawTailorChalk(x, y, rot, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 5;

  // Classic bevelled French chalk wedge
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.quadraticCurveTo(22, -2, 21, 20);
  ctx.quadraticCurveTo(0, 26, -21, 20);
  ctx.quadraticCurveTo(-22, -2, 0, -24);
  ctx.closePath();

  const cg = ctx.createLinearGradient(-18, -20, 20, 22);
  cg.addColorStop(0, '#fcfaf4');
  cg.addColorStop(0.6, '#eae3d3');
  cg.addColorStop(1, '#c9bea9');
  ctx.fillStyle = cg;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = 'rgba(92,82,66,0.3)';
  ctx.beginPath();
  ctx.arc(0, 3, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFrenchCurveRuler(alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(1070, 560);
  ctx.rotate(-0.18);
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 5;

  ctx.beginPath();
  ctx.moveTo(-110, 26);
  ctx.bezierCurveTo(-60, -24, 30, -34, 118, -14);
  ctx.lineTo(116, 12);
  ctx.bezierCurveTo(34, -4, -40, 10, -82, 42);
  ctx.closePath();
  const wg = ctx.createLinearGradient(-100, -20, 100, 40);
  wg.addColorStop(0, 'rgba(218,176,120,0.92)');
  wg.addColorStop(1, 'rgba(156,114,66,0.9)');
  ctx.fillStyle = wg;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(55,34,14,0.62)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

function drawChalkMarkings(piece, alpha = 1, includeCutLine = true) {
  ctx.save();
  ctx.globalAlpha = alpha;

  if (includeCutLine) {
    // Soft chalk dust halo
    buildPiecePath(ctx, piece.pts);
    ctx.strokeStyle = 'rgba(248, 244, 232, 0.24)';
    ctx.lineWidth = 5;
    ctx.stroke();

    // Crisp dashed tailor's chalk seam line
    ctx.setLineDash([9, 5]);
    ctx.strokeStyle = 'rgba(248, 244, 234, 0.92)';
    ctx.lineWidth = 1.9;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Seam allowance inner line (faint ochre chalk)
  ctx.save();
  ctx.translate(piece.cx, piece.cy);
  ctx.scale(0.91, 0.91);
  ctx.translate(-piece.cx, -piece.cy);
  buildPiecePath(ctx, piece.pts);
  ctx.setLineDash([4, 6]);
  ctx.strokeStyle = 'rgba(232, 200, 138, 0.44)';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Grainline arrow
  if (piece.grainLine) {
    const [a, b] = piece.grainLine;
    ctx.strokeStyle = 'rgba(248, 244, 234, 0.72)';
    ctx.fillStyle = 'rgba(248, 244, 234, 0.72)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();

    // Arrowheads
    for (const [pt, dir] of [
      [a, 1],
      [b, -1],
    ]) {
      ctx.beginPath();
      ctx.moveTo(pt[0], pt[1]);
      ctx.lineTo(pt[0] - 5, pt[1] + 9 * dir);
      ctx.lineTo(pt[0] + 5, pt[1] + 9 * dir);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Tailor darts
  for (const dart of piece.darts) {
    ctx.strokeStyle = 'rgba(248, 244, 234, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(dart[0][0], dart[0][1]);
    ctx.lineTo(dart[1][0], dart[1][1]);
    ctx.lineTo(dart[2][0], dart[2][1]);
    ctx.stroke();
  }

  // Balance notch ticks
  for (const n of piece.notches) {
    ctx.fillStyle = '#f2e8c9';
    ctx.beginPath();
    ctx.arc(n[0], n[1], 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp drafting label inside piece (shifted right of grainline so zero overlap)
  const labelShift = piece.id === 'F-01' ? 18 : piece.id === 'SB-02' ? 24 : 24;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(248, 244, 232, 0.96)';
  ctx.font = '700 22px "Mona Sans Var", "Inter Var", system-ui, sans-serif';
  ctx.fillText(piece.id, piece.cx + labelShift, piece.cy - 6);
  ctx.font = '600 9.5px "Inter Var", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(232, 204, 152, 0.88)';
  ctx.fillText(piece.name, piece.cx + labelShift, piece.cy + 12);
  ctx.font = '500 8px "Inter Var", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(244, 239, 230, 0.65)';
  ctx.fillText(piece.grain, piece.cx + labelShift, piece.cy + 25);

  ctx.restore();
}

// Draw heavy forged steel bent-handle tailor's shears
// (x, y) is the active cutting vertex right between the blades
function drawShears(x, y, angle, jawOpenRad, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Soft cast shadow on table/cloth
  ctx.save();
  ctx.translate(8, 12);
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.filter = 'blur(6px)';
  ctx.beginPath();
  ctx.ellipse(-70, 0, 125, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.filter = 'none';
  ctx.restore();

  const pivotX = -68;
  const pivotY = 0;

  // Lower blade (tucked slightly lower, darker bevel steel)
  ctx.save();
  ctx.translate(pivotX, pivotY);
  ctx.rotate(jawOpenRad * 0.45);
  const lb = ctx.createLinearGradient(0, -10, 120, 12);
  lb.addColorStop(0, '#787d84');
  lb.addColorStop(0.55, '#b8bec5');
  lb.addColorStop(1, '#dce2e8');
  ctx.fillStyle = lb;
  ctx.beginPath();
  ctx.moveTo(-20, -4);
  ctx.lineTo(94, 1);
  ctx.lineTo(100, 6);
  ctx.quadraticCurveTo(36, 17, -20, 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(26,28,32,0.7)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Lower thumb/finger handle (japanned dark enamel loop with true hollow cutout)
  ctx.fillStyle = '#18191c';
  ctx.strokeStyle = '#3b3d42';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-18, -3);
  ctx.bezierCurveTo(-48, 4, -76, 18, -118, 22);
  ctx.bezierCurveTo(-150, 25, -162, 54, -124, 62);
  ctx.bezierCurveTo(-90, 68, -68, 42, -52, 24);
  ctx.quadraticCurveTo(-36, 12, -16, 10);
  ctx.closePath();
  ctx.moveTo(-92, 42);
  ctx.ellipse(-116, 42, 24, 13, -0.18, 0, Math.PI * 2);
  ctx.fill('evenodd');
  ctx.stroke();
  ctx.restore();

  // Upper blade (gleaming bevelled steel edge above the cut line)
  ctx.save();
  ctx.translate(pivotX, pivotY);
  ctx.rotate(-jawOpenRad * 0.65);

  const ub = ctx.createLinearGradient(-10, -22, 110, 4);
  ub.addColorStop(0, '#cfd5dc');
  ub.addColorStop(0.32, '#f5f7fa');
  ub.addColorStop(0.62, '#9ba2ab');
  ub.addColorStop(1, '#e8edf2');
  ctx.fillStyle = ub;
  ctx.beginPath();
  ctx.moveTo(-22, -12);
  ctx.quadraticCurveTo(36, -18, 104, -3);
  ctx.lineTo(98, 2);
  ctx.lineTo(-22, 4);
  ctx.closePath();
  ctx.fill();

  // Bright mirror bevel edge
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-18, -1);
  ctx.lineTo(97, 0);
  ctx.stroke();

  // Upper thumb loop handle (japanned black steel with true hollow cutout)
  ctx.fillStyle = '#131417';
  ctx.strokeStyle = '#484b52';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-18, -10);
  ctx.bezierCurveTo(-50, -18, -74, -32, -110, -34);
  ctx.bezierCurveTo(-136, -35, -142, -56, -110, -60);
  ctx.bezierCurveTo(-80, -62, -56, -40, -40, -22);
  ctx.quadraticCurveTo(-28, -12, -16, -6);
  ctx.closePath();
  ctx.moveTo(-91, -46);
  ctx.ellipse(-108, -46, 17, 9, 0.14, 0, Math.PI * 2);
  ctx.fill('evenodd');
  ctx.stroke();
  ctx.restore();

  // Forged brass pivot screw bolt
  ctx.save();
  ctx.translate(pivotX, pivotY);
  const pg = ctx.createRadialGradient(-2, -2, 1, 0, 0, 9.5);
  pg.addColorStop(0, '#f3dba0');
  pg.addColorStop(0.6, '#c59846');
  pg.addColorStop(1, '#6f4e18');
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.arc(0, 0, 8.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(38,24,6,0.8)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Screw slot
  ctx.strokeStyle = 'rgba(38,24,6,0.85)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-5.5, -2.5);
  ctx.lineTo(5.5, 2.5);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function drawClothBase(p) {
  const wasteExit = smoothstep(0.66, 1.0, p);
  const wasteAlpha = 1 - wasteExit * 0.88;
  if (wasteAlpha <= 0.02) return;

  ctx.save();
  ctx.globalAlpha = wasteAlpha;
  ctx.translate(wasteExit * 48, wasteExit * 34);

  // Soft cloth contact shadow on walnut board
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.58)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetX = 6;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = '#25282d';
  ctx.fillRect(CLOTH.x, CLOTH.y, CLOTH.w, CLOTH.h);
  ctx.restore();

  // Fill with herringbone tweed pattern
  ctx.fillStyle = tweedPattern;
  ctx.fillRect(CLOTH.x, CLOTH.y, CLOTH.w, CLOTH.h);

  // Directional raking fabric shading & subtle woven drape
  const sheen = ctx.createLinearGradient(CLOTH.x, CLOTH.y, CLOTH.x + CLOTH.w, CLOTH.y + CLOTH.h);
  sheen.addColorStop(0, 'rgba(255,244,226,0.1)');
  sheen.addColorStop(0.45, 'rgba(255,244,226,0.0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = sheen;
  ctx.fillRect(CLOTH.x, CLOTH.y, CLOTH.w, CLOTH.h);

  // Woven selvedge edge along top and bottom borders
  ctx.fillStyle = 'rgba(210, 198, 174, 0.24)';
  ctx.fillRect(CLOTH.x, CLOTH.y, CLOTH.w, 6);
  ctx.fillRect(CLOTH.x, CLOTH.y + CLOTH.h - 6, CLOTH.w, 6);
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = 'rgba(148, 86, 62, 0.72)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(CLOTH.x, CLOTH.y + 8);
  ctx.lineTo(CLOTH.x + CLOTH.w, CLOTH.y + 8);
  ctx.moveTo(CLOTH.x, CLOTH.y + CLOTH.h - 8);
  ctx.lineTo(CLOTH.x + CLOTH.w, CLOTH.y + CLOTH.h - 8);
  ctx.stroke();
  ctx.setLineDash([]);

  // Punch dark wood cutout holes beneath lifted pieces as separation grows
  if (wasteExit > 0.02) {
    ctx.save();
    for (const piece of PIECES) {
      buildPiecePath(ctx, piece.pts);
      ctx.fillStyle = `rgba(28, 19, 13, ${0.95})`;
      ctx.fill();
      ctx.strokeStyle = 'rgba(248, 240, 224, 0.25)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}

function drawCutSeam(sampled, cutFrac) {
  if (cutFrac <= 0.002) return;
  const maxIdx = Math.floor(cutFrac * sampled.pts.length);
  if (maxIdx < 2) return;

  ctx.save();
  // Dark parted kerf revealing walnut board beneath
  ctx.beginPath();
  for (let i = 0; i <= maxIdx; i++) {
    const pt = sampled.pts[i % sampled.pts.length];
    if (i === 0) ctx.moveTo(pt[0], pt[1]);
    else ctx.lineTo(pt[0], pt[1]);
  }
  ctx.strokeStyle = 'rgba(22, 14, 9, 0.94)';
  ctx.lineWidth = 7.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Warm raw edge highlight along parted wool cut
  ctx.strokeStyle = 'rgba(214, 194, 162, 0.48)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

function drawSeparatedPiece(piece, liftT) {
  const spread = liftT * KNOBS.liftSpread;
  const tx = piece.dx * spread;
  const ty = piece.dy * spread;
  const rot = piece.rot * spread;
  const scale = 1 + 0.045 * Math.sin(liftT * Math.PI * 0.65);

  ctx.save();
  ctx.translate(piece.cx + tx, piece.cy + ty);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  ctx.translate(-piece.cx, -piece.cy);

  // Elevation shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.62)';
  ctx.shadowBlur = 10 + liftT * 26;
  ctx.shadowOffsetX = 4 + liftT * 10;
  ctx.shadowOffsetY = 6 + liftT * 16;
  buildPiecePath(ctx, piece.pts);
  ctx.fillStyle = '#26292e';
  ctx.fill();
  ctx.restore();

  // Clipped herringbone cloth panel
  ctx.save();
  buildPiecePath(ctx, piece.pts);
  ctx.clip();
  ctx.fillStyle = tweedPattern;
  ctx.fillRect(CLOTH.x - 100, CLOTH.y - 100, CLOTH.w + 200, CLOTH.h + 200);

  // Subtle top-left bevel sheen to make lifted edge pop against walnut
  const lg = ctx.createLinearGradient(piece.cx - 120, piece.cy - 200, piece.cx + 120, piece.cy + 200);
  lg.addColorStop(0, 'rgba(255,244,220,0.16)');
  lg.addColorStop(0.5, 'rgba(0,0,0,0)');
  lg.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = lg;
  ctx.fillRect(piece.cx - 180, piece.cy - 280, 360, 560);
  ctx.restore();

  // Crisp freshly cut edge outline
  buildPiecePath(ctx, piece.pts);
  ctx.strokeStyle = `rgba(244, 232, 206, ${0.4 + liftT * 0.45})`;
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Retain chalk drafting annotations cleanly inside piece
  drawChalkMarkings(piece, 0.96, false);

  ctx.restore();
}

function drawActiveParticles(sampled, cutFrac, activeAlpha) {
  if (activeAlpha <= 0.01 || cutFrac <= 0.02) return;
  ctx.save();
  for (const pt of lintParticles) {
    if (pt.spawnAt > cutFrac) continue;
    const age = clamp((cutFrac - pt.spawnAt) / 0.25, 0, 1);
    const origin = getPointAtArc(sampled, pt.spawnAt);
    const x = origin.x + Math.cos(pt.ang) * pt.dist * age;
    const y = origin.y + Math.sin(pt.ang) * pt.dist * age;
    ctx.globalAlpha = (1 - age * 0.72) * activeAlpha;
    ctx.strokeStyle = pt.col;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(pt.rot) * pt.len * 0.5, y - Math.sin(pt.rot) * pt.len * 0.5);
    ctx.lineTo(x + Math.cos(pt.rot) * pt.len * 0.5, y + Math.sin(pt.rot) * pt.len * 0.5);
    ctx.stroke();
  }
  for (const d of chalkDust) {
    if (d.spawnAt > cutFrac) continue;
    const age = clamp((cutFrac - d.spawnAt) / 0.22, 0, 1);
    const origin = getPointAtArc(sampled, d.spawnAt);
    const x = origin.x + Math.cos(d.ang) * d.dist * age;
    const y = origin.y + Math.sin(d.ang) * d.dist * age;
    ctx.globalAlpha = (1 - age) * 0.7 * activeAlpha;
    ctx.fillStyle = '#f4efe6';
    ctx.beginPath();
    ctx.arc(x, y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTailorPins(alpha) {
  if (alpha <= 0.01) return;
  const pins = [
    [452, 540],
    [608, 174],
    [734, 210],
    [852, 480],
    [966, 290],
    [1106, 488],
  ];
  ctx.save();
  ctx.globalAlpha = alpha;
  for (const [x, y] of pins) {
    ctx.strokeStyle = 'rgba(218, 224, 232, 0.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x - 10, y - 5);
    ctx.lineTo(x + 8, y + 4);
    ctx.stroke();
    ctx.fillStyle = '#c84b31';
    ctx.beginPath();
    ctx.arc(x - 10, y - 5, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.arc(x - 11.2, y - 6.2, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function updateReadout(p) {
  const pct = Math.round(p * 100);
  cutPct.textContent = `${String(pct).padStart(2, '0')}%`;
  progressFill.style.width = `${pct}%`;
  if (p < 0.2) stageLabel.textContent = '01 · Chalk Draft';
  else if (p < 0.78) stageLabel.textContent = '02 · Shears In Flight';
  else stageLabel.textContent = '03 · Lifted Panels';
}

function render(progress) {
  const p = clamp(progress, 0, 1);
  updateReadout(p);

  ctx.save();
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  // Uniform cover-fit transform mapping virtual 1280x720 to current viewport
  const scale = Math.min(width / V_W, height / V_H);
  const cover = Math.max(width / V_W, height / V_H);
  const ox = (width - V_W * cover) * 0.5;
  const oy = (height - V_H * cover) * 0.5;

  // Fill background with wood texture cover-fitted
  ctx.drawImage(woodCanvas, ox, oy, V_W * cover, V_H * cover);

  // Scene artwork fitted cleanly inside viewport (no clipping on desktop or tiny card sizes)
  const fx = (width - V_W * scale) * 0.5;
  const fy = (height - V_H * scale) * 0.5;
  ctx.translate(fx, fy);
  ctx.scale(scale, scale);

  // Inlaid brass centimeter ruler along bottom cutting board margin
  drawBrassRuler();

  // Base uncut tweed cloth (fades/slides slightly out as pieces separate at the end)
  drawClothBase(p);

  // Phase mapping:
  // 0.00 -> 0.14 : chalked cloth poised, shears entering corner
  // 0.14 -> 0.70 : shears glide cleanly around Front Panel (and faint secondary cuts on SB/SL)
  // 0.66 -> 1.00 : all 3 coat pieces cleanly separate and lift across the walnut board
  const frontCut = smoothstep(0.08, 0.72, p);
  const sideCut = smoothstep(0.32, 0.78, p);
  const sleeveCut = smoothstep(0.46, 0.82, p);
  const liftT = smoothstep(0.68, 1.0, p);
  const wasteAlpha = 1 - smoothstep(0.68, 1.0, p);

  // Chalk markings directly on the cloth before separation
  if (wasteAlpha > 0.02) {
    drawChalkMarkings(PIECES[0], wasteAlpha * (1 - frontCut * 0.15), true);
    drawChalkMarkings(PIECES[1], wasteAlpha, true);
    drawChalkMarkings(PIECES[2], wasteAlpha, true);
  }

  // Dark parted cut seam: one clean continuous cut behind the shears on Front Panel
  if (liftT < 0.92) {
    ctx.save();
    ctx.globalAlpha = 1 - liftT * 0.9;
    drawCutSeam(sampledPieces[0], frontCut);
    ctx.restore();
  }

  // Active lint fibers & chalk dust wisps while shears move
  drawActiveParticles(sampledPieces[0], frontCut, 1 - liftT * 0.85);

  // Tailor pins resting on cloth during drafting, fading cleanly before separation
  drawTailorPins(1 - smoothstep(0.58, 0.78, p));

  // Tailor's chalk wedge & curved wooden ruler on cloth edges
  drawTailorChalk(1152, 130, 0.34, 1 - smoothstep(0.5, 0.8, p));
  drawFrenchCurveRuler(1 - smoothstep(0.45, 0.75, p));

  // Lift & fan out the 3 separated herringbone pattern pieces over the walnut table
  if (liftT > 0.005) {
    // Draw subtle chalk ghost outline remaining on walnut board where each panel rested
    ctx.save();
    ctx.globalAlpha = liftT * 0.32;
    for (const piece of PIECES) {
      buildPiecePath(ctx, piece.pts);
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = '#d8c39b';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();

    drawSeparatedPiece(PIECES[1], liftT);
    drawSeparatedPiece(PIECES[2], liftT);
    drawSeparatedPiece(PIECES[0], liftT);
  }

  // Active forged tailor's shears (kept fully unclipped inside the viewport in all 3 stops)
  let sx, sy, sang, sjaw;
  if (p < 0.74) {
    const pos = getPointAtArc(sampledPieces[0], frontCut);
    sx = lerp(420, pos.x, smoothstep(0.02, 0.1, p));
    sy = lerp(522, pos.y, smoothstep(0.02, 0.1, p));
    sang = p < 0.08 ? lerp(-0.42, pos.ang, smoothstep(0.02, 0.08, p)) : pos.ang;
    const snip = p < 0.08 ? 0.06 : 0.14 + 0.16 * Math.abs(Math.sin(p * Math.PI * 10));
    sjaw = snip;
  } else {
    const endPos = getPointAtArc(sampledPieces[0], 1);
    const parkT = smoothstep(0.74, 0.98, p);
    sx = lerp(endPos.x, 960, parkT);
    sy = lerp(endPos.y, 608, parkT);
    sang = lerp(endPos.ang, 3.04, parkT);
    sjaw = lerp(0.18, 0.04, parkT);
  }
  drawShears(sx, sy, sang, sjaw, 0.96);

  // Subtle corner vignette for depth
  const vig = ctx.createRadialGradient(V_W * 0.56, V_H * 0.48, 320, V_W * 0.5, V_H * 0.5, 860);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(10,6,3,0.38)');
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

buildTextures();
resize();
window.addEventListener('resize', resize);

document.fonts.load('700 22px "Mona Sans Var"').then(() => {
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
