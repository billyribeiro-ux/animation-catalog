/**
 * Star constellation morph. Forty stars smoothly interpolate positions and connecting edges
 * between three geometric constellation shapes (hexagonal crown, astrolabe hourglass, and
 * winged celestial compass) with staggered arrival easing and pre-rendered starlight halos.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STAR_COUNT = 40; // catalogued stars shared across all three constellations
const MORPH_DURATION = 1.8; // seconds to morph between two constellations
const HOLD_DURATION = 0.45; // seconds to linger on each completed asterism
const STAGGER_SPREAD = 0.26; // fraction of morph duration spread across individual stars
const WARMUP = 0.55; // seconds elapsed on load so the first frame is crisp and in motion
const CENTER_X = 0.62; // constellation center x (fraction of viewport width)
const CENTER_Y = 0.52; // constellation center y (fraction of viewport height)
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const nameEl = document.querySelector('[data-name]');
const metaEl = document.querySelector('[data-meta]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Deterministic seeded generator for subtle background starfield.
let rngState = 1337;
const rand = () => {
  rngState = (rngState * 16807) % 2147483647;
  return rngState / 2147483647;
};

// Build three distinct 40-star geometric constellations with tailored edge graphs.
function buildCoronaHex() {
  const pts = [];
  const edges = [];
  // 0: center Polaris
  pts.push([0, 0, 1.35]);
  // 1..6: inner hexagon
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    pts.push([Math.cos(a) * 0.34, Math.sin(a) * 0.34, 1.15]);
    edges.push([0, 1 + i]);
    edges.push([1 + i, 1 + ((i + 1) % 6)]);
  }
  // 7..18: middle 12-point ring
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const rad = i % 2 === 0 ? 0.66 : 0.56;
    pts.push([Math.cos(a) * rad, Math.sin(a) * rad, i % 2 === 0 ? 1.1 : 0.8]);
    edges.push([7 + i, 7 + ((i + 1) % 12)]);
    if (i % 2 === 0) edges.push([1 + i / 2, 7 + i]);
  }
  // 19..30: outer hexagonal crown points + twin tips
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2 + Math.PI / 12;
    const rad = i % 2 === 0 ? 0.96 : 0.84;
    pts.push([Math.cos(a) * rad, Math.sin(a) * rad, i % 2 === 0 ? 1.2 : 0.75]);
    edges.push([7 + i, 19 + i]);
    edges.push([19 + i, 7 + ((i + 1) % 12)]);
  }
  // 31..39: delicate outer halo satellites
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.18;
    const rad = 1.05 + (i % 2) * 0.12;
    pts.push([Math.cos(a) * rad, Math.sin(a) * rad, 0.62]);
    edges.push([19 + (i % 12), 31 + i]);
  }
  return { name: 'Corona Hexagonalis', meta: 'RA 15h 34m · DEC +27°', pts, edges };
}

function buildAstrolabePrism() {
  const pts = [];
  const edges = [];
  // 0: core focus
  pts.push([0, 0, 1.4]);
  // 1..8: diamond waist & twin vertical apices (hourglass prism)
  const diamond = [
    [0, -0.96, 1.3],
    [0.54, -0.52, 1.1],
    [0.28, 0, 1.05],
    [0.62, 0.56, 1.15],
    [0, 0.96, 1.3],
    [-0.62, 0.56, 1.15],
    [-0.28, 0, 1.05],
    [-0.54, -0.52, 1.1],
  ];
  diamond.forEach((p) => pts.push(p));
  for (let i = 0; i < 8; i++) edges.push([1 + i, 1 + ((i + 1) % 8)]);
  edges.push([0, 1], [0, 3], [0, 5], [0, 7], [2, 8], [4, 6]);
  // 9..20: horizontal meridian spine and wing ribs
  for (let i = 0; i < 6; i++) {
    const x = -0.98 + (i / 5) * 0.56;
    const y = (i % 2 === 0 ? -1 : 1) * (0.18 + i * 0.06);
    pts.push([x, y, 0.85]);
    if (i > 0) edges.push([8 + i, 9 + i]);
  }
  for (let i = 0; i < 6; i++) {
    const x = 0.98 - (i / 5) * 0.56;
    const y = (i % 2 === 0 ? 1 : -1) * (0.18 + i * 0.06);
    pts.push([x, y, 0.85]);
    if (i > 0) edges.push([14 + i, 15 + i]);
  }
  edges.push([14, 7], [20, 3], [9, 8], [15, 4]);
  // 21..32: upper and lower orbital arcs
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI * 0.82 + (i / 5) * Math.PI * 0.64;
    pts.push([Math.cos(a) * 0.92, Math.sin(a) * 0.62 - 0.34, 0.9]);
    if (i > 0) edges.push([20 + i, 21 + i]);
  }
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * 0.18 + (i / 5) * Math.PI * 0.64;
    pts.push([Math.cos(a) * 0.92, Math.sin(a) * 0.62 + 0.34, 0.9]);
    if (i > 0) edges.push([26 + i, 27 + i]);
  }
  edges.push([21, 8], [26, 2], [27, 4], [32, 6]);
  // 33..39: seven equatorial alignment markers
  for (let i = 0; i < 7; i++) {
    const t = -0.84 + (i / 6) * 1.68;
    pts.push([t, Math.sin(t * 2.2) * 0.14, 0.72]);
    if (i > 0) edges.push([32 + i, 33 + i]);
  }
  return { name: 'Vela Astrolabium', meta: 'RA 08h 42m · DEC -45°', pts, edges };
}

function buildCygnusSpiral() {
  const pts = [];
  const edges = [];
  // 0: galactic heart
  pts.push([0, 0, 1.4]);
  // 1..24: three sweeping logarithmic spiral arms (8 stars each)
  for (let arm = 0; arm < 3; arm++) {
    const baseAngle = (arm / 3) * Math.PI * 2 - Math.PI / 6;
    for (let k = 0; k < 8; k++) {
      const u = (k + 1) / 8;
      const a = baseAngle + u * 1.85;
      const rad = 0.16 + u * 0.92;
      const idx = 1 + arm * 8 + k;
      pts.push([Math.cos(a) * rad, Math.sin(a) * rad, 1.18 - u * 0.42]);
      edges.push([k === 0 ? 0 : idx - 1, idx]);
    }
  }
  // 25..36: triangular harmonic bridge rings linking the three arms
  for (let ring = 0; ring < 4; ring++) {
    const step = ring * 2 + 1;
    const a0 = 1 + step;
    const a1 = 9 + step;
    const a2 = 17 + step;
    edges.push([a0, a1], [a1, a2], [a2, a0]);
    for (let arm = 0; arm < 3; arm++) {
      const baseAngle = (arm / 3) * Math.PI * 2 + 0.45 + ring * 0.34;
      const rad = 0.32 + ring * 0.22;
      const idx = 25 + ring * 3 + arm;
      pts.push([Math.cos(baseAngle) * rad, Math.sin(baseAngle) * rad, 0.76]);
      edges.push([idx, 1 + arm * 8 + Math.min(7, step)]);
    }
  }
  // 37..39: three cardinal beacon stars
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
    pts.push([Math.cos(a) * 1.04, Math.sin(a) * 1.04, 1.25]);
    edges.push([37 + i, 1 + i * 8 + 7]);
  }
  return { name: 'Triangulum Vortex', meta: 'RA 20h 19m · DEC +41°', pts, edges };
}

const SHAPES = [buildCoronaHex(), buildAstrolabePrism(), buildCygnusSpiral()];

// Pre-render a warm celestial star glow sprite once.
const starSprite = (() => {
  const s = 64;
  const off = document.createElement('canvas');
  off.width = s;
  off.height = s;
  const octx = off.getContext('2d');
  const h = s / 2;
  const g = octx.createRadialGradient(h, h, 0, h, h, h);
  g.addColorStop(0, 'rgba(255, 252, 240, 1)');
  g.addColorStop(0.18, 'rgba(246, 224, 174, 0.72)');
  g.addColorStop(0.5, 'rgba(154, 188, 245, 0.16)');
  g.addColorStop(1, 'rgba(110, 150, 230, 0)');
  octx.fillStyle = g;
  octx.fillRect(0, 0, s, s);
  return off;
})();

// Static faint background starfield.
const BG_STARS = Array.from({ length: 140 }, () => ({
  x: rand(),
  y: rand(),
  r: 0.5 + rand() * 1.1,
  phase: rand() * Math.PI * 2,
  speed: 0.8 + rand() * 1.6,
}));

// Reusable star position buffers.
const curX = new Float32Array(STAR_COUNT);
const curY = new Float32Array(STAR_COUNT);
const curMag = new Float32Array(STAR_COUNT);

let width = 1;
let height = 1;
let scale = 240;
let bgGrad = null;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  scale = Math.min(width * 0.35, height * 0.41);
  const cx = width * CENTER_X;
  const cy = height * CENTER_Y;
  bgGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(width, height) * 0.75);
  bgGrad.addColorStop(0, '#10182f');
  bgGrad.addColorStop(0.48, '#080d1d');
  bgGrad.addColorStop(1, '#05070f');
}

const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

function drawEdges(edges, alpha, color) {
  if (alpha <= 0.01) return;
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  for (let i = 0; i < edges.length; i++) {
    const [a, b] = edges[i];
    ctx.moveTo(curX[a], curY[a]);
    ctx.lineTo(curX[b], curY[b]);
  }
  ctx.stroke();
}

function render(elapsed) {
  const t = elapsed + WARMUP;
  const cx = width * CENTER_X;
  const cy = height * CENTER_Y;
  const stepDur = HOLD_DURATION + MORPH_DURATION;
  const cyclePos = (t / stepDur) % SHAPES.length;
  const fromIdx = Math.floor(cyclePos);
  const toIdx = (fromIdx + 1) % SHAPES.length;
  const localSec = (cyclePos - fromIdx) * stepDur;
  const rawMorph = Math.max(0, Math.min(1, (localSec - HOLD_DURATION) / MORPH_DURATION));

  const fromShape = SHAPES[fromIdx];
  const toShape = SHAPES[toIdx];

  // Background sky & deep ambient field.
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Faint celestial astrolabe calibration rings rotating slowly.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(240, 215, 160, 0.08)';
  ctx.lineWidth = 1;
  for (const frac of [0.42, 0.78, 1.08]) {
    ctx.beginPath();
    ctx.arc(0, 0, scale * frac, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.rotate(t * 0.045);
  ctx.strokeStyle = 'rgba(240, 215, 160, 0.14)';
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const r0 = scale * 1.05;
    const r1 = scale * (i % 3 === 0 ? 1.12 : 1.08);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.restore();

  // Twinkling background field stars.
  ctx.fillStyle = '#c8d6f0';
  for (let i = 0; i < BG_STARS.length; i++) {
    const s = BG_STARS[i];
    ctx.globalAlpha = 0.16 + 0.24 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
    ctx.fillRect(s.x * width, s.y * height, s.r, s.r);
  }

  // Compute interpolated star coordinates with slight individual stagger & gentle celestial drift.
  const rot = Math.sin(t * 0.18) * 0.08;
  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);

  for (let i = 0; i < STAR_COUNT; i++) {
    const delay = (i / STAR_COUNT) * STAGGER_SPREAD;
    const localU = Math.max(0, Math.min(1, (rawMorph - delay) / (1 - STAGGER_SPREAD)));
    const e = easeInOutCubic(localU);

    const p0 = fromShape.pts[i];
    const p1 = toShape.pts[i];
    // Slight curved arc excursion during transit so stars sweep gracefully rather than colliding.
    const arc = Math.sin(e * Math.PI) * 0.06 * (i % 2 === 0 ? 1 : -1);
    const nx = p0[0] + (p1[0] - p0[0]) * e - (p1[1] - p0[1]) * arc;
    const ny = p0[1] + (p1[1] - p0[1]) * e + (p1[0] - p0[0]) * arc;

    const rx = nx * cosR - ny * sinR;
    const ry = nx * sinR + ny * cosR;
    curX[i] = cx + rx * scale;
    curY[i] = cy + ry * scale;
    curMag[i] = p0[2] + (p1[2] - p0[2]) * e;
  }

  // Crossfade outgoing and incoming constellation edge graphs.
  const outAlpha = Math.pow(1 - rawMorph, 1.35) * 0.46;
  const inAlpha = Math.pow(rawMorph, 1.35) * 0.46;
  drawEdges(fromShape.edges, outAlpha, '#9eb9e8');
  drawEdges(toShape.edges, inAlpha, '#f0d7a0');

  // Render luminous stars with additive halos and crisp diffraction spikes on primary stars.
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < STAR_COUNT; i++) {
    const x = curX[i];
    const y = curY[i];
    const mag = curMag[i];
    const twinkle = 0.86 + 0.14 * Math.sin(t * 2.8 + i * 1.9);
    const glowSize = (18 + mag * 16) * twinkle;

    ctx.globalAlpha = 0.82 * twinkle;
    ctx.drawImage(starSprite, x - glowSize * 0.5, y - glowSize * 0.5, glowSize, glowSize);

    if (mag > 1.05) {
      const spike = (7 + mag * 5) * twinkle;
      ctx.globalAlpha = 0.42 * twinkle;
      ctx.strokeStyle = '#fff5dc';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x - spike, y);
      ctx.lineTo(x + spike, y);
      ctx.moveTo(x, y - spike);
      ctx.lineTo(x, y + spike);
      ctx.stroke();
    }
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  const active = rawMorph < 0.5 ? fromShape : toShape;
  if (nameEl.textContent !== active.name) {
    nameEl.textContent = active.name;
    metaEl.textContent = active.meta;
  }
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

const start = performance.now();
function frame(now) {
  render((now - start) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
