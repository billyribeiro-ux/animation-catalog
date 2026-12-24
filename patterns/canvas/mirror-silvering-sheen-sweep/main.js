import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const CONFIG = {
  scrub: 0.65,
  cloudSeed: 42,
  precipitateCount: 920,
  bevelRatio: 0.042,
  sheenWidth: 0.34,
};

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d', { alpha: false });

const phaseDot = document.getElementById('phaseDot');
const phaseLabel = document.getElementById('phaseLabel');
const depositVal = document.getElementById('depositVal');
const depthVal = document.getElementById('depthVal');
const reflectVal = document.getElementById('reflectVal');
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
let pane = { x: 0, y: 0, w: 0, h: 0, bevel: 24 };

// Offscreen cached layers (zero allocations inside render loop)
const benchCanvas = document.createElement('canvas');
const reflectCanvas = document.createElement('canvas');
const cloudNoiseCanvas = document.createElement('canvas');
const cloudWorkCanvas = document.createElement('canvas');
const sparkSprite = document.createElement('canvas');

// Deterministic PRNG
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

// Pre-baked glowing spark sprite so we never create radial gradients in the frame loop
function buildSparkSprite() {
  sparkSprite.width = 24;
  sparkSprite.height = 24;
  const sctx = sparkSprite.getContext('2d');
  const g = sctx.createRadialGradient(12, 12, 0.5, 12, 12, 12);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.32, 'rgba(220,238,248,0.65)');
  g.addColorStop(1, 'rgba(220,238,248,0)');
  sctx.fillStyle = g;
  sctx.fillRect(0, 0, 24, 24);
}

// Value noise fBm for colloidal silver bloom texture (low-res 320x200 offscreen)
const CLOUD_W = 300;
const CLOUD_H = 190;
const cloudField = new Float32Array(CLOUD_W * CLOUD_H);
const cloudField2 = new Float32Array(CLOUD_W * CLOUD_H);
let cloudImgData = null;

function buildCloudFields() {
  const rand = mulberry32(CONFIG.cloudSeed);
  const gridW = 16;
  const gridH = 12;
  const lattice = new Float32Array((gridW + 2) * (gridH + 2));
  const lattice2 = new Float32Array((gridW + 2) * (gridH + 2));
  for (let i = 0; i < lattice.length; i++) {
    lattice[i] = rand();
    lattice2[i] = rand();
  }

  function sample(lat, u, v) {
    const x = u * gridW;
    const y = v * gridH;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const idx = (y0 % gridH) * (gridW + 2) + (x0 % gridW);
    const n00 = lat[idx];
    const n10 = lat[idx + 1];
    const n01 = lat[idx + gridW + 2];
    const n11 = lat[idx + gridW + 3];
    const nx0 = n00 + (n10 - n00) * sx;
    const nx1 = n01 + (n11 - n01) * sx;
    return nx0 + (nx1 - nx0) * sy;
  }

  function fbm(lat, u, v) {
    let val = 0;
    let amp = 0.52;
    let freq = 1;
    let norm = 0;
    for (let o = 0; o < 4; o++) {
      val += sample(lat, (u * freq) % 1, (v * freq) % 1) * amp;
      norm += amp;
      amp *= 0.5;
      freq *= 2.04;
    }
    return val / norm;
  }

  for (let y = 0; y < CLOUD_H; y++) {
    const v = y / CLOUD_H;
    for (let x = 0; x < CLOUD_W; x++) {
      const u = x / CLOUD_W;
      const dx = (u - 0.46) * 1.12;
      const dy = (v - 0.52) * 1.05;
      const dist = Math.hypot(dx, dy);
      const warpX = fbm(lattice2, u + 0.17, v + 0.31) * 0.22;
      const warpY = fbm(lattice, u + 0.61, v + 0.13) * 0.22;
      const n1 = fbm(lattice, (u + warpX + 1) % 1, (v + warpY + 1) % 1);
      const n2 = fbm(lattice2, (u * 1.4 - warpY + 2) % 1, (v * 1.4 + warpX + 2) % 1);
      const i = y * CLOUD_W + x;
      // Nucleation threshold biased from pour center and swirling edges
      cloudField[i] = clamp01(n1 * 0.78 + n2 * 0.22);
      cloudField2[i] = clamp01(dist * 1.18 + (n2 - 0.5) * 0.58);
    }
  }

  cloudNoiseCanvas.width = CLOUD_W;
  cloudNoiseCanvas.height = CLOUD_H;
  cloudWorkCanvas.width = CLOUD_W;
  cloudWorkCanvas.height = CLOUD_H;
  const cwCtx = cloudWorkCanvas.getContext('2d');
  cloudImgData = cwCtx.createImageData(CLOUD_W, CLOUD_H);
}

// Pre-allocated precipitate particles & edge sensitization droplets
const randP = mulberry32(9012);
const particles = new Array(CONFIG.precipitateCount);
for (let i = 0; i < CONFIG.precipitateCount; i++) {
  particles[i] = {
    u: 0.04 + randP() * 0.92,
    v: 0.04 + randP() * 0.92,
    birth: randP() * 0.68,
    size: 4 + randP() * 10,
    phase: randP() * Math.PI * 2,
    driftX: (randP() - 0.5) * 0.04,
    driftY: (randP() - 0.5) * 0.04,
  };
}

const droplets = [];
for (let i = 0; i < 64; i++) {
  const edge = i % 4;
  let u, v;
  if (edge === 0) {
    u = 0.03 + randP() * 0.94;
    v = 0.02 + randP() * 0.085;
  } else if (edge === 1) {
    u = 0.03 + randP() * 0.94;
    v = 0.895 + randP() * 0.085;
  } else if (edge === 2) {
    u = 0.015 + randP() * 0.07;
    v = 0.08 + randP() * 0.84;
  } else {
    u = 0.915 + randP() * 0.07;
    v = 0.08 + randP() * 0.84;
  }
  droplets.push({ u, v, r: 1.8 + randP() * 4.4, alpha: 0.28 + randP() * 0.45 });
}

function computeLayout() {
  const narrow = width <= 780;
  if (narrow) {
    const pw = Math.min(width * 0.86, 520);
    const ph = Math.min(height * 0.44, pw * 0.68);
    pane = {
      x: (width - pw) * 0.5,
      y: height - ph - 38,
      w: pw,
      h: ph,
      bevel: Math.max(12, Math.round(Math.min(pw, ph) * CONFIG.bevelRatio)),
    };
  } else {
    const leftReserve = Math.min(width * 0.37, 460);
    const rightMargin = Math.max(36, width * 0.055);
    const availW = width - leftReserve - rightMargin;
    const availH = height - Math.max(88, height * 0.14);
    let pw = Math.min(availW, availH * 1.46);
    let ph = pw / 1.46;
    if (ph > availH) {
      ph = availH;
      pw = ph * 1.46;
    }
    pane = {
      x: leftReserve + (availW - pw) * 0.5,
      y: (height - ph) * 0.5,
      w: pw,
      h: ph,
      bevel: Math.max(16, Math.round(Math.min(pw, ph) * CONFIG.bevelRatio)),
    };
  }
}

function buildBenchLayer() {
  benchCanvas.width = Math.round(width * dpr);
  benchCanvas.height = Math.round(height * dpr);
  const b = benchCanvas.getContext('2d');
  b.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Deep slate architectural glass workshop background
  const bg = b.createRadialGradient(
    pane.x + pane.w * 0.48,
    pane.y + pane.h * 0.42,
    40,
    width * 0.58,
    height * 0.5,
    Math.max(width, height) * 0.9
  );
  bg.addColorStop(0, '#1e2731');
  bg.addColorStop(0.55, '#13181f');
  bg.addColorStop(1, '#0b0e12');
  b.fillStyle = bg;
  b.fillRect(0, 0, width, height);

  // Subtle horizontal brushed workbench streaks
  const r = mulberry32(310);
  b.strokeStyle = 'rgba(255,255,255,0.018)';
  b.lineWidth = 1;
  for (let i = 0; i < 120; i++) {
    const yy = r() * height;
    b.beginPath();
    b.moveTo(0, yy);
    b.lineTo(width, yy + (r() - 0.5) * 6);
    b.stroke();
  }

  // Cutting mat directly underneath the glass pane (clearly visible through clear glass in frame 0!)
  const matPad = 18;
  const mx = pane.x - matPad;
  const my = pane.y - matPad;
  const mw = pane.w + matPad * 2;
  const mh = pane.h + matPad * 2;

  b.fillStyle = 'rgba(0,0,0,0.52)';
  b.fillRect(mx + 10, my + 16, mw, mh);

  const matGrad = b.createLinearGradient(mx, my, mx + mw, my + mh);
  matGrad.addColorStop(0, '#1b282b');
  matGrad.addColorStop(0.5, '#172326');
  matGrad.addColorStop(1, '#121b1e');
  b.fillStyle = matGrad;
  b.fillRect(mx, my, mw, mh);

  // Fine cutting-grid lines under the glass so transparency -> occlusion is unmistakable
  const cell = Math.max(24, Math.round(pane.w / 16));
  b.save();
  b.beginPath();
  b.rect(mx + 8, my + 8, mw - 16, mh - 16);
  b.clip();

  b.strokeStyle = 'rgba(130, 198, 204, 0.22)';
  b.lineWidth = 1;
  for (let gx = pane.x; gx <= pane.x + pane.w; gx += cell) {
    b.beginPath();
    b.moveTo(Math.round(gx) + 0.5, my);
    b.lineTo(Math.round(gx) + 0.5, my + mh);
    b.stroke();
  }
  for (let gy = pane.y; gy <= pane.y + pane.h; gy += cell) {
    b.beginPath();
    b.moveTo(mx, Math.round(gy) + 0.5);
    b.lineTo(mx + mw, Math.round(gy) + 0.5);
    b.stroke();
  }

  // Diagonal reference crosshairs + registration circles etched onto the bench mat
  b.strokeStyle = 'rgba(165, 214, 216, 0.28)';
  b.setLineDash([7, 7]);
  b.beginPath();
  b.moveTo(pane.x + pane.bevel, pane.y + pane.bevel);
  b.lineTo(pane.x + pane.w - pane.bevel, pane.y + pane.h - pane.bevel);
  b.moveTo(pane.x + pane.w - pane.bevel, pane.y + pane.bevel);
  b.lineTo(pane.x + pane.bevel, pane.y + pane.h - pane.bevel);
  b.stroke();
  b.setLineDash([]);

  const cx = pane.x + pane.w * 0.5;
  const cy = pane.y + pane.h * 0.5;
  b.strokeStyle = 'rgba(176, 224, 226, 0.34)';
  b.lineWidth = 1.25;
  b.beginPath();
  b.arc(cx, cy, Math.min(pane.w, pane.h) * 0.26, 0, Math.PI * 2);
  b.stroke();
  b.beginPath();
  b.arc(cx, cy, Math.min(pane.w, pane.h) * 0.14, 0, Math.PI * 2);
  b.stroke();

  // Subtle brass measurement bars on top/bottom mat edges
  b.fillStyle = 'rgba(213, 178, 120, 0.42)';
  for (let gx = pane.x; gx <= pane.x + pane.w; gx += cell * 0.5) {
    const major = Math.abs(((gx - pane.x) / cell) % 1) < 0.05;
    b.fillRect(Math.round(gx), my + 4, 1, major ? 8 : 4);
    b.fillRect(Math.round(gx), my + mh - (major ? 12 : 8), 1, major ? 8 : 4);
  }
  b.restore();

  // Crisp mat rim
  b.strokeStyle = 'rgba(213, 178, 120, 0.24)';
  b.lineWidth = 1;
  b.strokeRect(mx + 0.5, my + 0.5, mw - 1, mh - 1);

  // Wooden support blocks peeking slightly under the four corners
  const blockPositions = [
    [pane.x + pane.w * 0.12, pane.y + pane.h + 4, 46, 12],
    [pane.x + pane.w * 0.78, pane.y + pane.h + 4, 46, 12],
    [pane.x + pane.w * 0.12, pane.y - 16, 46, 12],
    [pane.x + pane.w * 0.78, pane.y - 16, 46, 12],
  ];
  for (let i = 0; i < blockPositions.length; i++) {
    const [bx, by, bw, bh] = blockPositions[i];
    b.fillStyle = '#4e3c2a';
    b.fillRect(bx, by, bw, bh);
    b.fillStyle = 'rgba(255,224,180,0.16)';
    b.fillRect(bx, by, bw, 2);
  }
}

// Crisp architectural clerestory skylight reflection seen in the finished mirror
function buildReflectionLayer() {
  reflectCanvas.width = Math.max(1, Math.round(pane.w * dpr));
  reflectCanvas.height = Math.max(1, Math.round(pane.h * dpr));
  const rc = reflectCanvas.getContext('2d');
  rc.setTransform(dpr, 0, 0, dpr, 0, 0);
  const w = pane.w;
  const h = pane.h;

  // Cool bright polished metallic silver base
  const sky = rc.createLinearGradient(0, 0, w, h);
  sky.addColorStop(0, '#c8d6e1');
  sky.addColorStop(0.28, '#97a9b8');
  sky.addColorStop(0.55, '#687989');
  sky.addColorStop(0.78, '#b4c2cd');
  sky.addColorStop(1, '#4f5d6b');
  rc.fillStyle = sky;
  rc.fillRect(0, 0, w, h);

  // Subtle reflected studio horizon wall (lower band)
  const wallGrad = rc.createLinearGradient(0, h * 0.56, 0, h);
  wallGrad.addColorStop(0, 'rgba(66, 75, 86, 0.72)');
  wallGrad.addColorStop(0.45, 'rgba(42, 49, 58, 0.78)');
  wallGrad.addColorStop(1, 'rgba(28, 33, 40, 0.85)');
  rc.fillStyle = wallGrad;
  rc.beginPath();
  rc.moveTo(0, h * 0.64);
  rc.lineTo(w, h * 0.52);
  rc.lineTo(w, h);
  rc.lineTo(0, h);
  rc.closePath();
  rc.fill();

  // Warm tungsten gallery light bounce on the right interior wall
  const warm = rc.createRadialGradient(w * 0.84, h * 0.72, 10, w * 0.84, h * 0.72, w * 0.42);
  warm.addColorStop(0, 'rgba(255, 224, 178, 0.36)');
  warm.addColorStop(0.55, 'rgba(232, 198, 150, 0.1)');
  warm.addColorStop(1, 'rgba(232, 198, 150, 0)');
  rc.fillStyle = warm;
  rc.fillRect(0, 0, w, h);

  // Reflected angled architectural skylight panes (4 crisp clerestory bays)
  rc.save();
  rc.translate(w * 0.08, h * 0.04);
  rc.transform(1, -0.09, -0.22, 1, 0, 0);
  const bays = 4;
  const bayW = w * 0.19;
  const gap = w * 0.028;
  const bayH = h * 0.44;
  for (let i = 0; i < bays; i++) {
    const bx = i * (bayW + gap);
    const by = i * 5;
    const g = rc.createLinearGradient(bx, by, bx + bayW, by + bayH);
    g.addColorStop(0, 'rgba(255,255,255,0.92)');
    g.addColorStop(0.5, 'rgba(230,242,250,0.72)');
    g.addColorStop(1, 'rgba(182,208,226,0.48)');
    rc.fillStyle = g;
    rc.fillRect(bx, by, bayW, bayH);

    // Mullion crossbar
    rc.fillStyle = 'rgba(72, 86, 98, 0.45)';
    rc.fillRect(bx, by + bayH * 0.56, bayW, 5);
  }
  rc.restore();

  // Crisp studio ceiling rib lines reflecting across top band
  rc.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  rc.lineWidth = 1.5;
  rc.beginPath();
  rc.moveTo(0, h * 0.54);
  rc.lineTo(w, h * 0.42);
  rc.stroke();

  // Subtle reflected warm lamp pendant silhouette
  const lx = w * 0.72;
  const ly = h * 0.34;
  rc.strokeStyle = 'rgba(28, 34, 42, 0.52)';
  rc.lineWidth = 2;
  rc.beginPath();
  rc.moveTo(lx, 0);
  rc.lineTo(lx, ly - 12);
  rc.stroke();
  rc.fillStyle = 'rgba(255, 240, 210, 0.85)';
  rc.beginPath();
  rc.arc(lx, ly, 7, 0, Math.PI * 2);
  rc.fill();
  const bulbGlow = rc.createRadialGradient(lx, ly, 2, lx, ly, 46);
  bulbGlow.addColorStop(0, 'rgba(255, 246, 224, 0.55)');
  bulbGlow.addColorStop(1, 'rgba(255, 240, 210, 0)');
  rc.fillStyle = bulbGlow;
  rc.fillRect(lx - 46, ly - 46, 92, 92);

  // Subtle metallic chrome grain vignette inside mirror
  const vig = rc.createRadialGradient(w * 0.45, h * 0.42, w * 0.12, w * 0.5, h * 0.5, w * 0.75);
  vig.addColorStop(0, 'rgba(255,255,255,0.08)');
  vig.addColorStop(1, 'rgba(18,24,30,0.34)');
  rc.fillStyle = vig;
  rc.fillRect(0, 0, w, h);
}

// Updates the offscreen cloudy colloidal film buffer from precomputed fBm fields
function renderCloudMask(cloudBuild, clearOut) {
  const data = cloudImgData.data;
  const n = CLOUD_W * CLOUD_H;
  for (let i = 0; i < n; i++) {
    const f = cloudField[i];
    const dist = cloudField2[i];
    // Bloom radiates outward in smoky amber-pearl billows
    const bloomEdge = cloudBuild * 1.38 - 0.18;
    const grow = clamp01((bloomEdge - dist * 0.78 - (1 - f) * 0.25) / 0.34);
    // Silvering coalesces smoothly where film matures
    const solidify = clamp01((clearOut - f * 0.35 + 0.15) / 0.55);
    const alpha = grow * (1 - solidify * 0.78);
    const o = i * 4;
    if (alpha <= 0.008) {
      data[o + 3] = 0;
      continue;
    }
    // Warm amber-taupe colloidal silver transitioning toward bright milky pearl
    const tint = clamp01(f * 0.7 + clearOut * 0.55);
    const rr = 148 + tint * 88;
    const gg = 144 + tint * 92;
    const bb = 132 + tint * 106;
    data[o] = rr > 255 ? 255 : rr;
    data[o + 1] = gg > 255 ? 255 : gg;
    data[o + 2] = bb > 255 ? 255 : bb;
    data[o + 3] = Math.round(clamp01(alpha * (0.56 + f * 0.44)) * 240);
  }
  const cwCtx = cloudWorkCanvas.getContext('2d');
  cwCtx.putImageData(cloudImgData, 0, 0);
}

function drawBrassClamps(x, y, w, h) {
  const pts = [
    [x + 18, y - 5, 34, 16],
    [x + w - 52, y - 5, 34, 16],
    [x + 18, y + h - 11, 34, 16],
    [x + w - 52, y + h - 11, 34, 16],
  ];
  for (let i = 0; i < pts.length; i++) {
    const [cx, cy, cw, ch] = pts[i];
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(cx + 2, cy + 3, cw, ch);

    const g = ctx.createLinearGradient(cx, cy, cx, cy + ch);
    g.addColorStop(0, '#edd097');
    g.addColorStop(0.5, '#b88d4b');
    g.addColorStop(1, '#715325');
    ctx.fillStyle = g;
    ctx.fillRect(cx, cy, cw, ch);

    // Knurled brass screw heads
    const sx = cx + cw * 0.5;
    const sy = cy + ch * 0.5;
    ctx.fillStyle = '#3b2b14';
    ctx.beginPath();
    ctx.arc(sx, sy, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e7cb93';
    ctx.beginPath();
    ctx.arc(sx - 0.6, sy - 0.6, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGlassBevelFrame(x, y, w, h, b, silverAmt) {
  // Subtle green-cyan float glass edge thickness along perimeter
  const edgeTint = 1 - silverAmt * 0.7;
  ctx.lineWidth = 2;
  ctx.strokeStyle = `rgba(116, 194, 188, ${0.42 * edgeTint + 0.14})`;
  ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);

  // Mitred beveled glass planes
  // Top bevel
  const topG = ctx.createLinearGradient(0, y, 0, y + b);
  topG.addColorStop(0, `rgba(255,255,255,${0.26 + silverAmt * 0.36})`);
  topG.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = topG;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w - b, y + b);
  ctx.lineTo(x + b, y + b);
  ctx.closePath();
  ctx.fill();

  // Left bevel
  const leftG = ctx.createLinearGradient(x, 0, x + b, 0);
  leftG.addColorStop(0, `rgba(220,242,248,${0.18 + silverAmt * 0.25})`);
  leftG.addColorStop(1, 'rgba(220,242,248,0)');
  ctx.fillStyle = leftG;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + b, y + b);
  ctx.lineTo(x + b, y + h - b);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fill();

  // Bottom bevel (darker shadow edge)
  const botG = ctx.createLinearGradient(0, y + h - b, 0, y + h);
  botG.addColorStop(0, 'rgba(0,0,0,0)');
  botG.addColorStop(1, `rgba(8,14,18,${0.38 - silverAmt * 0.08})`);
  ctx.fillStyle = botG;
  ctx.beginPath();
  ctx.moveTo(x + b, y + h - b);
  ctx.lineTo(x + w - b, y + h - b);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fill();

  // Right bevel
  const rightG = ctx.createLinearGradient(x + w - b, 0, x + w, 0);
  rightG.addColorStop(0, 'rgba(0,0,0,0)');
  rightG.addColorStop(1, `rgba(18,28,36,${0.28})`);
  ctx.fillStyle = rightG;
  ctx.beginPath();
  ctx.moveTo(x + w - b, y + b);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w - b, y + h - b);
  ctx.closePath();
  ctx.fill();

  // Crisp inner bevel crease line
  ctx.strokeStyle = `rgba(235, 246, 252, ${0.28 + silverAmt * 0.34})`;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + b + 0.5, y + b + 0.5, w - b * 2 - 1, h - b * 2 - 1);

  // Diagonal miter corner lines
  ctx.strokeStyle = `rgba(230, 244, 250, ${0.22 + silverAmt * 0.24})`;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + b, y + b);
  ctx.moveTo(x + w, y);
  ctx.lineTo(x + w - b, y + b);
  ctx.moveTo(x, y + h);
  ctx.lineTo(x + b, y + h - b);
  ctx.moveTo(x + w, y + h);
  ctx.lineTo(x + w - b, y + h - b);
  ctx.stroke();
}

function updateUI(p) {
  const deposit = Math.round(smoothstep(0.08, 0.88, p) * 100);
  const depth = (smoothstep(0.08, 0.9, p) * 0.16).toFixed(2);
  const reflect = Math.round(8 + smoothstep(0.28, 0.94, p) * 86);

  depositVal.textContent = `${deposit}%`;
  depthVal.textContent = `${depth} \u00b5m`;
  reflectVal.textContent = `${reflect}%`;

  let active = 0;
  if (p < 0.28) {
    active = 0;
    phaseLabel.textContent = '01 / Sensitized Glass';
    phaseDot.style.background = '#76c2bc';
  } else if (p < 0.72) {
    active = 1;
    phaseLabel.textContent = '02 / Colloidal Bloom';
    phaseDot.style.background = '#d8c39e';
  } else {
    active = 2;
    phaseLabel.textContent = '03 / Silver Finish';
    phaseDot.style.background = '#eef7fc';
  }

  for (let i = 0; i < 3; i++) {
    stepEls[i].classList.toggle('active', i === active);
  }
  fillEls[0].style.width = `${clamp01(p / 0.34) * 100}%`;
  fillEls[1].style.width = `${clamp01((p - 0.33) / 0.34) * 100}%`;
  fillEls[2].style.width = `${clamp01((p - 0.66) / 0.34) * 100}%`;
  scrollHint.style.opacity = `${1 - smoothstep(0.02, 0.14, p)}`;
}

function render(progress) {
  const p = clamp01(progress);
  const { x, y, w, h, bevel } = pane;

  // Stage curves designed so p=0, p=0.5, p=1.0 are three unmistakable compositions:
  // 0.0 -> plain crystal-clear glass over dark cutting mat
  // 0.5 -> flooded amber solution + dense smoky colloidal silver cloud
  // 1.0 -> full crisp reflective mirror + sweeping luminous diagonal sheen
  const floodAlpha = smoothstep(0.04, 0.42, p);
  const cloudBuild = smoothstep(0.12, 0.54, p);
  const cloudClear = smoothstep(0.58, 0.92, p);
  const silverAmt = smoothstep(0.42, 0.9, p);
  const sweepProg = clamp01((p - 0.58) / 0.42);
  const amberFade = floodAlpha * (1 - smoothstep(0.56, 0.88, p));

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // 1. Draw pre-rendered slate workbench + etched cutting mat
  ctx.drawImage(benchCanvas, 0, 0, width, height);

  // Clip interior glass pane
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  // 2. Base glass body sheen (low-iron cyan-tinted transparency at p=0)
  const glassTint = ctx.createLinearGradient(x, y, x + w, y + h);
  glassTint.addColorStop(0, `rgba(170, 224, 228, ${0.14 * (1 - silverAmt)})`);
  glassTint.addColorStop(0.5, `rgba(120, 178, 186, ${0.06 * (1 - silverAmt)})`);
  glassTint.addColorStop(1, `rgba(88, 152, 160, ${0.16 * (1 - silverAmt)})`);
  ctx.fillStyle = glassTint;
  ctx.fillRect(x, y, w, h);

  // 3. Plain-glass soft diagonal skylight streaks visible when pane is transparent
  const plainAlpha = 1 - silverAmt * 0.9;
  if (plainAlpha > 0.02) {
    ctx.save();
    ctx.globalAlpha = plainAlpha;
    const s1 = ctx.createLinearGradient(x + w * 0.14, y, x + w * 0.42, y + h);
    s1.addColorStop(0, 'rgba(220,244,250,0)');
    s1.addColorStop(0.45, 'rgba(220,244,250,0.12)');
    s1.addColorStop(0.52, 'rgba(255,255,255,0.22)');
    s1.addColorStop(0.58, 'rgba(220,244,250,0.08)');
    s1.addColorStop(1, 'rgba(220,244,250,0)');
    ctx.fillStyle = s1;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.08, y);
    ctx.lineTo(x + w * 0.36, y);
    ctx.lineTo(x + w * 0.12, y + h);
    ctx.lineTo(x - w * 0.08, y + h);
    ctx.closePath();
    ctx.fill();

    // Tin-sensitizer edge droplets resting on the treated glass perimeter
    for (let i = 0; i < droplets.length; i++) {
      const d = droplets[i];
      const dx = x + d.u * w;
      const dy = y + d.v * h;
      ctx.fillStyle = `rgba(186, 232, 238, ${d.alpha * (1 - floodAlpha * 0.85)})`;
      ctx.beginPath();
      ctx.arc(dx, dy, d.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 255, 255, ${0.7 * (1 - floodAlpha * 0.85)})`;
      ctx.beginPath();
      ctx.arc(dx - d.r * 0.32, dy - d.r * 0.32, d.r * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 4. Mirror reflection layer emerges smoothly as silver deposits
  if (silverAmt > 0.01) {
    ctx.save();
    ctx.globalAlpha = silverAmt;
    ctx.drawImage(reflectCanvas, x, y, w, h);
    ctx.restore();
  }

  // 5. Ammoniacal silvering solution amber tint + concentric meniscus rings during flood
  if (amberFade > 0.01) {
    const cx = x + w * 0.46;
    const cy = y + h * 0.52;
    const rad = Math.max(w, h) * (0.14 + floodAlpha * 0.72);
    const pool = ctx.createRadialGradient(cx, cy, rad * 0.06, cx, cy, rad);
    pool.addColorStop(0, `rgba(196, 174, 134, ${0.42 * amberFade})`);
    pool.addColorStop(0.58, `rgba(148, 128, 96, ${0.52 * amberFade})`);
    pool.addColorStop(0.88, `rgba(116, 98, 72, ${0.6 * amberFade})`);
    pool.addColorStop(1, `rgba(116, 98, 72, 0)`);
    ctx.fillStyle = pool;
    ctx.fillRect(x, y, w, h);

    // Subtle spreading liquid meniscus ripples
    ctx.strokeStyle = `rgba(246, 232, 202, ${0.26 * amberFade})`;
    ctx.lineWidth = 1.6;
    for (let k = 0; k < 3; k++) {
      const rr = Math.max(12, rad * (0.36 + k * 0.24) + Math.sin(p * 18 + k) * 4);
      ctx.beginPath();
      ctx.ellipse(cx, cy, rr * 1.15, rr * 0.78, -0.08, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 6. Developing colloidal cloudy film (procedural fBm offscreen mask)
  if (cloudBuild > 0.01 && cloudClear < 0.99) {
    renderCloudMask(cloudBuild, cloudClear);
    ctx.save();
    ctx.globalAlpha = 0.94 * (1 - smoothstep(0.76, 0.99, p));
    ctx.drawImage(cloudWorkCanvas, x, y, w, h);
    ctx.restore();
  }

  // 7. Micro-precipitate silver flecks sparking during active cloud deposition
  const sparkStrength = Math.sin(clamp01((p - 0.14) / 0.72) * Math.PI);
  if (sparkStrength > 0.04) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < particles.length; i++) {
      const pt = particles[i];
      const age = (p - pt.birth) / 0.42;
      if (age <= 0 || age >= 1) continue;
      const life = Math.sin(age * Math.PI);
      const px = x + (pt.u + pt.driftX * age) * w;
      const py = y + (pt.v + pt.driftY * age) * h;
      const twinkle = 0.45 + 0.55 * Math.sin(pt.phase + p * 28);
      ctx.globalAlpha = life * twinkle * sparkStrength * 0.4;
      const size = pt.size * 0.55;
      ctx.drawImage(sparkSprite, px - size * 0.5, py - size * 0.5, size, size);
    }
    ctx.restore();
  }

  // 8. Bright sweeping reflective sheen cutting diagonally across the mirror finish
  // Carefully parked right through the hero center-right at p = 1.00 so preview-2 is unmistakable!
  if (sweepProg > 0.01) {
    const bandCenter = -0.35 + sweepProg * 0.94; // lands around 0.59 of pane width at p=1.0
    const bandW = CONFIG.sheenWidth;
    const x0 = x + (bandCenter - bandW * 0.5) * w;
    const x1 = x + (bandCenter + bandW * 0.5) * w;
    const skew = h * 0.42;

    const sheen = ctx.createLinearGradient(x0, y, x1, y + skew * 0.5);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.28, `rgba(220,240,252,${0.26 * sweepProg})`);
    sheen.addColorStop(0.46, `rgba(255,255,255,${0.86 * sweepProg})`);
    sheen.addColorStop(0.54, `rgba(255,250,238,${0.92 * sweepProg})`);
    sheen.addColorStop(0.68, `rgba(210,236,250,${0.32 * sweepProg})`);
    sheen.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.save();
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.moveTo(x0 - skew * 0.25, y);
    ctx.lineTo(x1 - skew * 0.25, y);
    ctx.lineTo(x1 + skew * 0.75, y + h);
    ctx.lineTo(x0 + skew * 0.75, y + h);
    ctx.closePath();
    ctx.fill();

    // Secondary narrow crisp razor-specular ribbon
    const r0 = x + (bandCenter + bandW * 0.14) * w;
    const r1 = r0 + w * 0.045;
    const razor = ctx.createLinearGradient(r0, y, r1, y);
    razor.addColorStop(0, 'rgba(255,255,255,0)');
    razor.addColorStop(0.5, `rgba(255,255,255,${0.62 * sweepProg})`);
    razor.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = razor;
    ctx.beginPath();
    ctx.moveTo(r0 - skew * 0.25, y);
    ctx.lineTo(r1 - skew * 0.25, y);
    ctx.lineTo(r1 + skew * 0.75, y + h);
    ctx.lineTo(r0 + skew * 0.75, y + h);
    ctx.closePath();
    ctx.fill();

    // Subtle crisp bevel sparkles anchored tightly to the mitre crease lines
    const glintTopX = x + (bandCenter - 0.04) * w - skew * 0.2;
    if (glintTopX > x + bevel && glintTopX < x + w - bevel) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.62 * sweepProg;
      ctx.drawImage(sparkSprite, glintTopX - 16, y + bevel - 16, 32, 32);
    }
    const glintBotX = x + (bandCenter + 0.06) * w + skew * 0.62;
    if (glintBotX > x + bevel && glintBotX < x + w - bevel) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.52 * sweepProg;
      ctx.drawImage(sparkSprite, glintBotX - 14, y + h - bevel - 14, 28, 28);
    }
    ctx.restore();
  }

  ctx.restore(); // end glass clip

  // 9. Bevelled edge highlights & machined brass corner clamps
  drawGlassBevelFrame(x, y, w, h, bevel, silverAmt);
  drawBrassClamps(x, y, w, h);

  // Subtle top glass meniscus drip line on outer pane border during mid-flood
  if (amberFade > 0.15) {
    ctx.strokeStyle = `rgba(226, 204, 162, ${0.42 * amberFade})`;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x + bevel * 0.35, y + bevel * 0.35, w - bevel * 0.7, h - bevel * 0.7);
  }

  updateUI(p);
}

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  computeLayout();
  buildBenchLayer();
  buildReflectionLayer();
  render(proxy.p);
}

buildSparkSprite();
buildCloudFields();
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
