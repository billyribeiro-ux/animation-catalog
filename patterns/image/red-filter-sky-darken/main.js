import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const MAX_DPR = 1.5;

const plateCanvas = document.getElementById('plate');
const pctx = plateCanvas.getContext('2d');
const dialCanvas = document.getElementById('dial-canvas');
const dctx = dialCanvas.getContext('2d');
const curveCanvas = document.getElementById('curve-canvas');
const cctx = curveCanvas.getContext('2d');

const filterCodeEl = document.getElementById('filter-code');
const filterFactorEl = document.getElementById('filter-factor');
const cutoffNmEl = document.getElementById('cutoff-nm');
const dialTitleEl = document.getElementById('dial-title');
const dialSubEl = document.getElementById('dial-sub');
const zoneSpanEl = document.getElementById('zone-span');
const gammaReadoutEl = document.getElementById('gamma-readout');
const zoneBarsEl = document.getElementById('zone-bars');

// Build 10 Zone System swatch cells (I..X)
const zoneCells = [];
for (let i = 0; i < 10; i++) {
  const cell = document.createElement('div');
  cell.className = 'zone-cell';
  const v = Math.round((i / 9) * 245 + 6);
  cell.style.background = `rgb(${v}, ${v}, ${Math.min(255, v + 1)})`;
  const dot = document.createElement('div');
  dot.style.cssText = 'position:absolute;inset:0;background:rgba(225,77,67,0.45);opacity:0;';
  cell.appendChild(dot);
  zoneBarsEl.appendChild(cell);
  zoneCells.push(dot);
}

const proxy = { p: 0 };
let plateW = 1200;
let plateH = 540;
let dpr = 1;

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

function clamp(v, lo = 0, hi = 1) {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function gray(v, a = 1) {
  const c = Math.round(clamp(v, 0, 255));
  // Subtle warm-neutral selenium silver gelatin paper tone at high factor
  return a >= 1 ? `rgb(${c},${c},${Math.round(clamp(c + 1, 0, 255))})` : `rgba(${c},${c},${Math.round(clamp(c + 1, 0, 255))},${a})`;
}

// Pre-generated pine tree silhouette data for crisp reproducible alpine forest
const PINES = (function buildPines() {
  const rng = mulberry32(7312);
  const trees = [];
  // Left valley ridge stand
  for (let i = 0; i < 42; i++) {
    const t = i / 41;
    trees.push({
      side: 'left',
      x: lerp(-0.02, 0.44, t) + (rng() - 0.5) * 0.015,
      baseY: lerp(0.68, 0.87, Math.pow(t, 0.9)) + (rng() - 0.5) * 0.03,
      h: lerp(0.24, 0.11, t) * (0.72 + rng() * 0.56),
      w: lerp(0.052, 0.026, t) * (0.8 + rng() * 0.45),
      layers: 5 + Math.floor(rng() * 3),
      shade: 0.72 + rng() * 0.4,
    });
  }
  // Right valley ridge stand
  for (let i = 0; i < 44; i++) {
    const t = i / 43;
    trees.push({
      side: 'right',
      x: lerp(0.54, 1.02, t) + (rng() - 0.5) * 0.015,
      baseY: lerp(0.86, 0.67, Math.pow(t, 1.05)) + (rng() - 0.5) * 0.03,
      h: lerp(0.12, 0.27, t) * (0.72 + rng() * 0.55),
      w: lerp(0.028, 0.056, t) * (0.8 + rng() * 0.42),
      layers: 5 + Math.floor(rng() * 3),
      shade: 0.7 + rng() * 0.4,
    });
  }
  // Extra dramatic foreground sentinel pines framing lower corners
  trees.push({ side: 'left', x: 0.075, baseY: 1.03, h: 0.48, w: 0.095, layers: 8, shade: 0.62 });
  trees.push({ side: 'left', x: 0.145, baseY: 1.02, h: 0.34, w: 0.072, layers: 7, shade: 0.74 });
  trees.push({ side: 'right', x: 0.915, baseY: 1.04, h: 0.52, w: 0.105, layers: 8, shade: 0.6 });
  trees.push({ side: 'right', x: 0.835, baseY: 1.03, h: 0.36, w: 0.075, layers: 7, shade: 0.72 });
  return trees;
})();

// Pre-generated billowy cumulus cloud puffs
const CLOUDS = (function buildClouds() {
  const puffs = [];
  const clusters = [
    // Hero towering cumulus directly crowning the granite monolith
    { cx: 0.46, cy: 0.26, rx: 0.11, ry: 0.085, n: 14, seed: 101 },
    { cx: 0.32, cy: 0.31, rx: 0.085, ry: 0.06, n: 10, seed: 202 },
    { cx: 0.62, cy: 0.29, rx: 0.095, ry: 0.065, n: 12, seed: 303 },
    // High lenticular streaks across left & right dark sky
    { cx: 0.14, cy: 0.21, rx: 0.075, ry: 0.032, n: 7, seed: 404 },
    { cx: 0.83, cy: 0.18, rx: 0.09, ry: 0.038, n: 9, seed: 505 },
  ];
  for (const cl of clusters) {
    const rng = mulberry32(cl.seed);
    for (let i = 0; i < cl.n; i++) {
      const a = (i / cl.n) * Math.PI * 2 + rng() * 0.4;
      const dist = rng() * 0.82;
      puffs.push({
        x: cl.cx + Math.cos(a) * cl.rx * dist,
        y: cl.cy + Math.sin(a) * cl.ry * dist * 0.78 - Math.max(0, 1 - dist) * 0.025,
        r: (0.028 + rng() * 0.044) * (1 - dist * 0.28),
        sun: clamp(0.65 - Math.sin(a) * 0.35 + (rng() - 0.5) * 0.25, 0.2, 1),
      });
    }
  }
  return puffs;
})();

// Subtle silver-gelatin fiber grain overlay pattern
const grainCanvas = document.createElement('canvas');
grainCanvas.width = 256;
grainCanvas.height = 256;
(function buildGrain() {
  const gctx = grainCanvas.getContext('2d');
  const img = gctx.createImageData(256, 256);
  const rng = mulberry32(5513);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 112 + Math.round((rng() - 0.5) * 56);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 24;
  }
  gctx.putImageData(img, 0, 0);
})();

// Silver-gelatin characteristic H&D curve function mapping linear luminance 0..1 -> output 0..1
function silverCurve(x, p) {
  const u = clamp(x);
  // Flat low-contrast panchromatic grade (gamma ~0.72) -> dramatic Grade 4 S-curve (gamma ~2.25)
  const k = lerp(0.15, 2.35, Math.pow(p, 0.9));
  const linear = u;
  const s = u < 0.5 ? 0.5 * Math.pow(2 * u, 1 + k) : 1 - 0.5 * Math.pow(2 * (1 - u), 1 + k);
  return clamp(lerp(linear, s, lerp(0.1, 0.92, p)));
}

function drawPine(c, x, baseY, h, w, layers, darkVal, rimVal) {
  c.save();
  // Grounding forest trunks straight into the meadow floor (no floating stumps)
  c.fillStyle = gray(darkVal * 0.8);
  c.fillRect(x - w * 0.08, baseY - h * 0.24, w * 0.16, h * 0.52);

  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1);
    const ly = baseY - h * lerp(0.18, 0.94, t);
    const lw = w * lerp(1.08, 0.26, Math.pow(t, 0.88));
    const lh = (h / layers) * 1.48;

    c.beginPath();
    c.moveTo(x, ly - lh);
    c.lineTo(x + lw * 0.56, ly);
    c.quadraticCurveTo(x + lw * 0.22, ly - lh * 0.14, x, ly - lh * 0.04);
    c.quadraticCurveTo(x - lw * 0.22, ly - lh * 0.14, x - lw * 0.56, ly);
    c.closePath();
    c.fillStyle = gray(darkVal);
    c.fill();

    // Subtle sunlit upper-left silver needle rim
    c.strokeStyle = gray(rimVal, 0.45);
    c.lineWidth = Math.max(0.7, w * 0.025);
    c.beginPath();
    c.moveTo(x, ly - lh);
    c.lineTo(x - lw * 0.46, ly - lh * 0.08);
    c.stroke();
  }
  c.restore();
}

function renderPlate(p) {
  const w = plateW;
  const h = plateH;
  pctx.save();
  pctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Filter strength: non-linear optical density factor matching Clear -> #21 Orange -> #25A Red
  const f = Math.pow(p, 0.92);

  // --- 1. SKY (Rayleigh blue sky plunges from washed grey -> dramatic obsidian black!) ---
  const skyZenith = lerp(176, 11, f);
  const skyMid = lerp(188, 24, f);
  const skyHorizon = lerp(200, 62, f);
  const skyGrad = pctx.createLinearGradient(0, 0, 0, h * 0.62);
  skyGrad.addColorStop(0, gray(skyZenith));
  skyGrad.addColorStop(0.55, gray(skyMid));
  skyGrad.addColorStop(1, gray(skyHorizon));
  pctx.fillStyle = skyGrad;
  pctx.fillRect(0, 0, w, h);

  // Subtle high-altitude sky glow halo behind the main peak (Ansel edge luminosity)
  const peakGlow = pctx.createRadialGradient(w * 0.51, h * 0.44, 10, w * 0.51, h * 0.44, w * 0.34);
  peakGlow.addColorStop(0, gray(lerp(205, 138, f), lerp(0.18, 0.34, f)));
  peakGlow.addColorStop(1, gray(skyMid, 0));
  pctx.fillStyle = peakGlow;
  pctx.fillRect(0, 0, w, h * 0.72);

  // --- 2. CLOUDS (Unified sculpted cumulus cloud banks — zero onion-ring edges!) ---
  const cloudBands = [
    {
      // Main sweeping towering cumulus bank crowning the granite summit
      pts: [
        [0.21, 0.36], [0.23, 0.28], [0.29, 0.25], [0.34, 0.27], [0.39, 0.18],
        [0.46, 0.14], [0.53, 0.17], [0.58, 0.24], [0.64, 0.21], [0.71, 0.26],
        [0.76, 0.33], [0.73, 0.37], [0.24, 0.37],
      ],
      topY: 0.14,
      botY: 0.38,
    },
    {
      // High left lenticular streak
      pts: [
        [0.06, 0.23], [0.11, 0.17], [0.18, 0.15], [0.25, 0.18], [0.29, 0.22], [0.24, 0.245], [0.09, 0.245],
      ],
      topY: 0.15,
      botY: 0.25,
    },
    {
      // High right lenticular wisp
      pts: [
        [0.70, 0.20], [0.76, 0.13], [0.85, 0.12], [0.92, 0.16], [0.95, 0.20], [0.89, 0.225], [0.73, 0.225],
      ],
      topY: 0.12,
      botY: 0.23,
    },
  ];
  for (let i = 0; i < cloudBands.length; i++) {
    const band = cloudBands[i];
    const crest = lerp(212, 255, f);
    const belly = lerp(168, 96, f);

    pctx.save();
    pctx.beginPath();
    const first = band.pts[0];
    pctx.moveTo(first[0] * w, first[1] * h);
    for (let j = 1; j < band.pts.length; j++) {
      const prev = band.pts[j - 1];
      const cur = band.pts[j];
      const mx = (prev[0] + cur[0]) * 0.5 * w;
      const my = (prev[1] + cur[1]) * 0.5 * h;
      pctx.quadraticCurveTo(prev[0] * w, prev[1] * h, mx, my);
    }
    pctx.closePath();

    // Soften cloud edges subtly while preserving crisp sunlit tops
    pctx.filter = `blur(${i === 0 ? 4 : 3}px)`;
    const cg = pctx.createLinearGradient(0, band.topY * h, 0, band.botY * h);
    cg.addColorStop(0, gray(crest, lerp(0.84, 1.0, f)));
    cg.addColorStop(0.62, gray(lerp(belly, crest, 0.72), lerp(0.76, 0.96, f)));
    cg.addColorStop(1, gray(belly, lerp(0.32, 0.74, f)));
    pctx.fillStyle = cg;
    pctx.fill();
    pctx.filter = 'none';
    pctx.restore();
  }

  // --- 3. DISTANT SIERRA RIDGE (Atmospheric blue haze cuts away sharply!) ---
  const ridgeBase = lerp(150, 48, f);
  const ridgeTop = lerp(166, 86, f);
  const ridgeGrad = pctx.createLinearGradient(0, h * 0.38, 0, h * 0.68);
  ridgeGrad.addColorStop(0, gray(ridgeTop));
  ridgeGrad.addColorStop(1, gray(ridgeBase));
  pctx.fillStyle = ridgeGrad;
  pctx.beginPath();
  pctx.moveTo(0, h * 0.62);
  pctx.lineTo(w * 0.08, h * 0.53);
  pctx.lineTo(w * 0.14, h * 0.57);
  pctx.lineTo(w * 0.23, h * 0.46);
  pctx.lineTo(w * 0.31, h * 0.53);
  pctx.lineTo(w * 0.41, h * 0.44);
  pctx.lineTo(w * 0.52, h * 0.47);
  pctx.lineTo(w * 0.63, h * 0.41);
  pctx.lineTo(w * 0.71, h * 0.49);
  pctx.lineTo(w * 0.82, h * 0.43);
  pctx.lineTo(w * 0.91, h * 0.52);
  pctx.lineTo(w, h * 0.47);
  pctx.lineTo(w, h);
  pctx.lineTo(0, h);
  pctx.closePath();
  pctx.fill();

  // --- 4. HERO GRANITE MONOLITH (Serrated Half-Dome / Alpine massif!) ---
  pctx.beginPath();
  pctx.moveTo(w * 0.22, h * 0.74);
  pctx.lineTo(w * 0.31, h * 0.59);
  pctx.lineTo(w * 0.36, h * 0.52);
  pctx.lineTo(w * 0.405, h * 0.46);
  pctx.lineTo(w * 0.44, h * 0.41);
  pctx.lineTo(w * 0.485, h * 0.33);
  pctx.lineTo(w * 0.515, h * 0.30);
  pctx.lineTo(w * 0.555, h * 0.34);
  pctx.lineTo(w * 0.595, h * 0.45);
  pctx.lineTo(w * 0.635, h * 0.53);
  pctx.lineTo(w * 0.685, h * 0.62);
  pctx.lineTo(w * 0.74, h * 0.74);
  pctx.closePath();
  const monoLit = pctx.createLinearGradient(w * 0.3, h * 0.30, w * 0.62, h * 0.70);
  monoLit.addColorStop(0, gray(lerp(180, 244, f)));
  monoLit.addColorStop(0.42, gray(lerp(150, 178, f)));
  monoLit.addColorStop(1, gray(lerp(122, 62, f)));
  pctx.fillStyle = monoLit;
  pctx.fill();

  // Dramatic shadowed north-face crag facets
  pctx.beginPath();
  pctx.moveTo(w * 0.515, h * 0.30);
  pctx.lineTo(w * 0.555, h * 0.34);
  pctx.lineTo(w * 0.595, h * 0.45);
  pctx.lineTo(w * 0.635, h * 0.53);
  pctx.lineTo(w * 0.685, h * 0.62);
  pctx.lineTo(w * 0.74, h * 0.74);
  pctx.lineTo(w * 0.475, h * 0.74);
  pctx.lineTo(w * 0.505, h * 0.56);
  pctx.lineTo(w * 0.495, h * 0.44);
  pctx.closePath();
  const cliffGrad = pctx.createLinearGradient(w * 0.49, h * 0.32, w * 0.68, h * 0.72);
  cliffGrad.addColorStop(0, gray(lerp(126, 28, f)));
  cliffGrad.addColorStop(0.55, gray(lerp(112, 18, f)));
  cliffGrad.addColorStop(1, gray(lerp(104, 12, f)));
  pctx.fillStyle = cliffGrad;
  pctx.fill();

  // Secondary sunlit granite spur facet on left shoulder
  pctx.beginPath();
  pctx.moveTo(w * 0.44, h * 0.41);
  pctx.lineTo(w * 0.485, h * 0.33);
  pctx.lineTo(w * 0.495, h * 0.44);
  pctx.lineTo(w * 0.445, h * 0.56);
  pctx.lineTo(w * 0.385, h * 0.64);
  pctx.lineTo(w * 0.36, h * 0.52);
  pctx.closePath();
  pctx.fillStyle = gray(lerp(168, 224, f), lerp(0.32, 0.72, f));
  pctx.fill();

  // Snow couloir veins & sharp granite fissures
  pctx.save();
  pctx.strokeStyle = gray(lerp(196, 252, f), lerp(0.3, 0.78, f));
  pctx.lineWidth = 2.0;
  pctx.beginPath();
  pctx.moveTo(w * 0.482, h * 0.355);
  pctx.lineTo(w * 0.442, h * 0.465);
  pctx.lineTo(w * 0.398, h * 0.575);
  pctx.moveTo(w * 0.44, h * 0.42);
  pctx.lineTo(w * 0.40, h * 0.51);
  pctx.stroke();

  pctx.strokeStyle = gray(lerp(148, 128, f), lerp(0.16, 0.28, f));
  pctx.lineWidth = 1.1;
  pctx.beginPath();
  pctx.moveTo(w * 0.535, h * 0.35);
  pctx.lineTo(w * 0.558, h * 0.52);
  pctx.lineTo(w * 0.585, h * 0.64);
  pctx.moveTo(w * 0.56, h * 0.42);
  pctx.lineTo(w * 0.60, h * 0.58);
  pctx.stroke();
  pctx.restore();

  // --- 5. LEFT & RIGHT GRANITE VALLEY WALLS ---
  // Left dark flanking massif
  pctx.beginPath();
  pctx.moveTo(0, h * 0.5);
  pctx.lineTo(w * 0.14, h * 0.56);
  pctx.lineTo(w * 0.28, h * 0.66);
  pctx.lineTo(w * 0.43, h * 0.76);
  pctx.lineTo(w * 0.43, h);
  pctx.lineTo(0, h);
  pctx.closePath();
  const leftWall = pctx.createLinearGradient(0, h * 0.5, w * 0.36, h * 0.9);
  leftWall.addColorStop(0, gray(lerp(132, 46, f)));
  leftWall.addColorStop(1, gray(lerp(96, 16, f)));
  pctx.fillStyle = leftWall;
  pctx.fill();

  // Right sunlit-edge valley bluff
  pctx.beginPath();
  pctx.moveTo(w, h * 0.46);
  pctx.lineTo(w * 0.86, h * 0.54);
  pctx.lineTo(w * 0.71, h * 0.65);
  pctx.lineTo(w * 0.55, h * 0.76);
  pctx.lineTo(w * 0.55, h);
  pctx.lineTo(w, h);
  pctx.closePath();
  const rightWall = pctx.createLinearGradient(w, h * 0.46, w * 0.62, h * 0.9);
  rightWall.addColorStop(0, gray(lerp(144, 66, f)));
  rightWall.addColorStop(0.5, gray(lerp(112, 28, f)));
  rightWall.addColorStop(1, gray(lerp(94, 14, f)));
  pctx.fillStyle = rightWall;
  pctx.fill();

  // --- 6. GLACIAL MEADOW FLOOR & WINDING SILVER RIVER ---
  pctx.beginPath();
  pctx.moveTo(w * 0.28, h * 0.74);
  pctx.lineTo(w * 0.72, h * 0.74);
  pctx.lineTo(w * 0.94, h);
  pctx.lineTo(w * 0.06, h);
  pctx.closePath();
  const meadowGrad = pctx.createLinearGradient(0, h * 0.73, 0, h);
  meadowGrad.addColorStop(0, gray(lerp(142, 72, f)));
  meadowGrad.addColorStop(1, gray(lerp(110, 26, f)));
  pctx.fillStyle = meadowGrad;
  pctx.fill();

  // Winding Merced-style silver river ribbon catching blazing white cloud reflection!
  pctx.save();
  pctx.beginPath();
  pctx.moveTo(w * 0.478, h * 0.74);
  pctx.bezierCurveTo(w * 0.52, h * 0.78, w * 0.39, h * 0.84, w * 0.48, h * 0.90);
  pctx.bezierCurveTo(w * 0.56, h * 0.94, w * 0.45, h * 0.98, w * 0.42, h);
  pctx.lineTo(w * 0.56, h);
  pctx.bezierCurveTo(w * 0.60, h * 0.96, w * 0.63, h * 0.91, w * 0.535, h * 0.865);
  pctx.bezierCurveTo(w * 0.45, h * 0.825, w * 0.555, h * 0.775, w * 0.502, h * 0.74);
  pctx.closePath();
  const riverGrad = pctx.createLinearGradient(0, h * 0.74, 0, h);
  riverGrad.addColorStop(0, gray(lerp(196, 250, f)));
  riverGrad.addColorStop(0.55, gray(lerp(178, 224, f)));
  riverGrad.addColorStop(1, gray(lerp(154, 168, f)));
  pctx.fillStyle = riverGrad;
  pctx.fill();

  // Crisp bright bank shimmer
  pctx.strokeStyle = gray(lerp(210, 254, f), lerp(0.28, 0.72, f));
  pctx.lineWidth = 1.6;
  pctx.stroke();
  pctx.restore();

  // --- 7. FOREGROUND CONIFER FOREST (Green chlorophyll absorbs red -> plunges near-black!) ---
  const foliageBase = lerp(108, 15, f);
  const foliageRim = lerp(138, 102, f);
  for (let i = 0; i < PINES.length; i++) {
    const t = PINES[i];
    drawPine(
      pctx,
      t.x * w,
      t.baseY * h,
      t.h * h,
      t.w * w,
      t.layers,
      foliageBase * t.shade,
      foliageRim * t.shade
    );
  }

  // Deep shadow vignette corners mimicking large-format lens falloff under heavy filter factor
  const vig = pctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.25, w * 0.5, h * 0.5, w * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, `rgba(6,7,9,${lerp(0.08, 0.56, f)})`);
  pctx.fillStyle = vig;
  pctx.fillRect(0, 0, w, h);

  // Subtle silver-gelatin fiber grain overlay
  const grainPat = pctx.createPattern(grainCanvas, 'repeat');
  if (grainPat) {
    pctx.save();
    pctx.globalAlpha = lerp(0.35, 0.72, f);
    pctx.fillStyle = grainPat;
    pctx.fillRect(0, 0, w, h);
    pctx.restore();
  }

  // Subtle glass filter ring sweep indicator at top-right corner of plate during turning
  // Keeps the Ansel print pure monochrome while hinting at the optical factor rotation
  pctx.save();
  const r = Math.min(w, h) * 0.045;
  const rx = w - r - 20;
  const ry = r + 20;
  pctx.strokeStyle = 'rgba(243,241,236,0.28)';
  pctx.lineWidth = 1;
  pctx.beginPath();
  pctx.arc(rx, ry, r, 0, Math.PI * 2);
  pctx.stroke();

  // Translucent red filter wedge sweeping inside the corner optical reticle
  const sweep = lerp(0.08, Math.PI * 2, p);
  pctx.fillStyle = `rgba(204, 38, 30, ${lerp(0.08, 0.72, p)})`;
  pctx.beginPath();
  pctx.moveTo(rx, ry);
  pctx.arc(rx, ry, r - 3, -Math.PI * 0.5, -Math.PI * 0.5 + sweep);
  pctx.closePath();
  pctx.fill();

  pctx.fillStyle = 'rgba(243,241,236,0.88)';
  pctx.font = '600 9px "Inter Var", sans-serif';
  pctx.textAlign = 'center';
  pctx.textBaseline = 'middle';
  pctx.fillText(p < 0.2 ? '1×' : p < 0.75 ? '4×' : '8×', rx, ry);
  pctx.restore();

  pctx.restore();
}

function renderDial(p) {
  const s = 56;
  dctx.save();
  dctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  dctx.clearRect(0, 0, s, s);

  const cx = s * 0.5;
  const cy = s * 0.5;
  const r = 22;

  // Machined anodized filter ring bezel
  dctx.fillStyle = '#181a1e';
  dctx.beginPath();
  dctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
  dctx.fill();
  dctx.strokeStyle = 'rgba(243,241,236,0.28)';
  dctx.lineWidth = 1;
  dctx.stroke();

  // Rotating glass transmission color: clear grey -> amber orange (#21) -> deep crimson (#25A)
  const red = Math.round(lerp(185, 206, p));
  const green = Math.round(lerp(190, 26, Math.pow(p, 0.7)));
  const blue = Math.round(lerp(196, 22, Math.pow(p, 0.6)));
  const glassGrad = dctx.createRadialGradient(cx - 6, cy - 6, 2, cx, cy, r);
  glassGrad.addColorStop(0, `rgba(${Math.min(255, red + 35)}, ${Math.min(255, green + 30)}, ${Math.min(255, blue + 25)}, ${lerp(0.28, 0.92, p)})`);
  glassGrad.addColorStop(1, `rgba(${red}, ${green}, ${blue}, ${lerp(0.18, 0.96, p)})`);
  dctx.fillStyle = glassGrad;
  dctx.beginPath();
  dctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
  dctx.fill();

  // Specular optical arc rotating with the ring
  dctx.save();
  dctx.translate(cx, cy);
  dctx.rotate(p * Math.PI * 1.5);
  dctx.strokeStyle = 'rgba(255,255,255,0.46)';
  dctx.lineWidth = 1.6;
  dctx.beginPath();
  dctx.arc(0, 0, r - 6, -Math.PI * 0.85, -Math.PI * 0.35);
  dctx.stroke();
  // Knurled degree index tick
  dctx.fillStyle = '#f3f1ec';
  dctx.fillRect(-1.2, -r - 3.5, 2.4, 5);
  dctx.restore();

  dctx.restore();
}

function renderCurve(p) {
  const w = 112;
  const h = 54;
  cctx.save();
  cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cctx.clearRect(0, 0, w, h);

  // Subtle darkroom grid
  cctx.strokeStyle = 'rgba(243,241,236,0.08)';
  cctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const gx = (w / 4) * i;
    const gy = (h / 4) * i;
    cctx.beginPath();
    cctx.moveTo(gx, 0); cctx.lineTo(gx, h);
    cctx.moveTo(0, gy); cctx.lineTo(w, gy);
    cctx.stroke();
  }

  // Linear reference diagonal
  cctx.strokeStyle = 'rgba(243,241,236,0.2)';
  cctx.setLineDash([3, 3]);
  cctx.beginPath();
  cctx.moveTo(6, h - 6);
  cctx.lineTo(w - 6, 6);
  cctx.stroke();
  cctx.setLineDash([]);

  // Active silver-gelatin H&D characteristic S-curve
  cctx.strokeStyle = '#e14d43';
  cctx.lineWidth = 2;
  cctx.beginPath();
  for (let i = 0; i <= 48; i++) {
    const u = i / 48;
    const v = silverCurve(u, p);
    const x = 6 + u * (w - 12);
    const y = h - 6 - v * (h - 12);
    if (i === 0) cctx.moveTo(x, y);
    else cctx.lineTo(x, y);
  }
  cctx.stroke();
  cctx.restore();
}

function updateHUD(p) {
  const factor = Math.pow(2, p * 3).toFixed(1).replace(/\.0$/, '');
  const ev = (p * 3).toFixed(1);
  const nm = Math.round(lerp(400, 600, p));
  const gamma = lerp(0.72, 2.25, p).toFixed(2);

  filterFactorEl.textContent = `${factor}× · +${ev} EV`;
  cutoffNmEl.textContent = `${nm} nm`;
  gammaReadoutEl.textContent = `γ ${gamma}`;

  if (p < 0.25) {
    filterCodeEl.textContent = 'Clear';
    dialTitleEl.textContent = 'Unfiltered Panchromatic';
    dialSubEl.textContent = 'Flat sky · Low cloud separation';
    zoneSpanEl.textContent = 'IV — VII (Compressed)';
  } else if (p < 0.78) {
    filterCodeEl.textContent = 'Wratten 21';
    dialTitleEl.textContent = 'Orange Contrast Filter';
    dialSubEl.textContent = 'Sky receding · Granite relief rising';
    zoneSpanEl.textContent = 'II — VIII (Expanding)';
  } else {
    filterCodeEl.textContent = 'Wratten 25A';
    dialTitleEl.textContent = 'Deep Red · Ansel Print';
    dialSubEl.textContent = 'Obsidian sky · Blazing white clouds';
    zoneSpanEl.textContent = 'I — IX (Full Scale)';
  }

  // Highlight active dynamic range on the Zone System bar
  const lo = lerp(3.1, 0.2, p);
  const hi = lerp(6.8, 9.2, p);
  for (let i = 0; i < 10; i++) {
    const inside = i >= lo && i <= hi;
    zoneCells[i].style.opacity = inside ? '0.68' : '0';
  }
}

function render() {
  const p = clamp(proxy.p);
  renderPlate(p);
  renderDial(p);
  renderCurve(p);
  updateHUD(p);
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  const rect = plateCanvas.parentElement.getBoundingClientRect();
  plateW = Math.max(320, Math.round(rect.width));
  plateH = Math.max(180, Math.round(rect.height));
  plateCanvas.width = Math.round(plateW * dpr);
  plateCanvas.height = Math.round(plateH * dpr);

  dialCanvas.width = Math.round(56 * dpr);
  dialCanvas.height = Math.round(56 * dpr);
  curveCanvas.width = Math.round(112 * dpr);
  curveCanvas.height = Math.round(54 * dpr);

  render();
}

window.addEventListener('resize', resize);
resize();

document.fonts.load('600 9px "Inter Var"').then(render).catch(render);

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  proxy.p = 1;
  render();
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: render,
  });
}
