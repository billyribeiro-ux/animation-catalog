import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const CONFIG = {
  scrub: 0.6,
  powderSpecks: 420,
  trackRings: 14,
  mullerRadius: 50,
};

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
const phaseLabel = document.getElementById('phaseLabel');
const phaseFill = document.getElementById('phaseFill');
const valFine = document.getElementById('valFine');
const valOil = document.getElementById('valOil');
const valPass = document.getElementById('valPass');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: 0 };

let viewW = 1280;
let viewH = 720;
let dpr = 1;
let woodCanvas = null;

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

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

// Precompute deterministic powder halo specks & dry mound texture facets
const rng = mulberry32(73104);
const powderDots = [];
for (let i = 0; i < CONFIG.powderSpecks; i++) {
  const angle = rng() * Math.PI * 2;
  const dist = Math.pow(rng(), 0.72) * 165;
  powderDots.push({
    x: Math.cos(angle) * dist,
    y: Math.sin(angle) * dist * 0.9,
    r: 0.9 + rng() * 2.8,
    shade: rng(),
    scatter: dist > 86,
  });
}

function buildWalnutTable(w, h) {
  const off = document.createElement('canvas');
  off.width = Math.max(1, Math.round(w));
  off.height = Math.max(1, Math.round(h));
  const c = off.getContext('2d');

  // Rich smoked walnut workbench surface
  const bg = c.createRadialGradient(w * 0.58, h * 0.48, 40, w * 0.52, h * 0.5, Math.max(w, h) * 0.76);
  bg.addColorStop(0, '#3a2b20');
  bg.addColorStop(0.55, '#261c15');
  bg.addColorStop(1, '#160f0b');
  c.fillStyle = bg;
  c.fillRect(0, 0, w, h);

  // Subtle horizontal plank joints and wood grain striations
  const gr = mulberry32(211);
  for (let i = 0; i < 360; i++) {
    const y = gr() * h;
    const thickness = 1 + gr() * 2.2;
    c.fillStyle = gr() > 0.5 ? 'rgba(92, 64, 42, 0.14)' : 'rgba(12, 8, 5, 0.18)';
    c.beginPath();
    c.moveTo(0, y);
    c.bezierCurveTo(
      w * 0.3,
      y + (gr() - 0.5) * 14,
      w * 0.7,
      y + (gr() - 0.5) * 14,
      w,
      y + (gr() - 0.5) * 10
    );
    c.lineWidth = thickness;
    c.strokeStyle = c.fillStyle;
    c.stroke();
  }

  // Subtle plank seam line
  c.strokeStyle = 'rgba(10, 6, 4, 0.45)';
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(0, h * 0.52);
  c.lineTo(w, h * 0.52);
  c.stroke();

  return off;
}

function getSlabRect(w, h) {
  if (w < 740) {
    return { x: w * 0.08, y: h * 0.36, w: w * 0.84, h: h * 0.56 };
  }
  const x = Math.max(395, w * 0.315);
  const rightPad = Math.max(38, w * 0.042);
  const topPad = Math.max(46, h * 0.075);
  const botPad = Math.max(46, h * 0.075);
  return {
    x,
    y: topPad,
    w: w - x - rightPad,
    h: h - topPad - botPad,
  };
}

function drawGlassSlab(slab) {
  const { x, y, w, h } = slab;
  const r = 14;

  ctx.save();
  // Soft deep bench shadow under thick plate glass
  ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
  ctx.beginPath();
  ctx.roundRect(x + 12, y + 16, w, h, r);
  ctx.fill();

  // Sea-green bevelled plate glass thickness edge along bottom & right
  ctx.fillStyle = '#738b83';
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 6, w, h, r);
  ctx.fill();

  // Frosted luminous mineral glass top surface
  const glassGrad = ctx.createLinearGradient(x, y, x + w, y + h);
  glassGrad.addColorStop(0, '#eef0ea');
  glassGrad.addColorStop(0.45, '#e2e5de');
  glassGrad.addColorStop(1, '#cfd5ce');
  ctx.fillStyle = glassGrad;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();

  // Fine ground-glass frosted studio sheen
  const sheen = ctx.createRadialGradient(x + w * 0.32, y + h * 0.25, 20, x + w * 0.45, y + h * 0.45, w * 0.72);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
  sheen.addColorStop(0.6, 'rgba(255, 255, 255, 0.08)');
  sheen.addColorStop(1, 'rgba(120, 140, 134, 0.16)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();

  // Crisp bevel inner rim
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x + 1, y + 1, w - 2, h - 2, r);
  ctx.stroke();

  // Four brass corner studio bumpers
  const corners = [
    [x + 18, y + 18],
    [x + w - 18, y + 18],
    [x + 18, y + h - 18],
    [x + w - 18, y + h - 18],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillStyle = 'rgba(40, 32, 24, 0.22)';
    ctx.beginPath();
    ctx.arc(cx + 1.5, cy + 2, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b9934c';
    ctx.beginPath();
    ctx.arc(cx, cy, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f0d79c';
    ctx.beginPath();
    ctx.arc(cx - 1.4, cy - 1.4, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawOilVial(x, y, oilDropAmt) {
  ctx.save();
  ctx.translate(x, y);

  // Cast shadow on frosted glass
  ctx.fillStyle = 'rgba(30, 36, 34, 0.2)';
  ctx.beginPath();
  ctx.ellipse(8, 10, 32, 30, 0, 0, Math.PI * 2);
  ctx.fill();

  // Glass bottle base ring
  ctx.fillStyle = 'rgba(230, 238, 234, 0.7)';
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(95, 118, 110, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Rich glowing cold-pressed linseed oil pool inside vial
  const oilGrad = ctx.createRadialGradient(-7, -7, 2, 0, 0, 25);
  oilGrad.addColorStop(0, '#ffd468');
  oilGrad.addColorStop(0.55, '#e09a1e');
  oilGrad.addColorStop(1, '#9a5b08');
  ctx.fillStyle = oilGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 23.5, 0, Math.PI * 2);
  ctx.fill();

  // Bottle cork/neck rim overhead
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c49862';
  ctx.beginPath();
  ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
  ctx.fill();

  // Crisp window reflection on glass lip
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 25, -Math.PI * 0.85, -Math.PI * 0.35);
  ctx.stroke();

  // Label tag curved beneath bottle
  ctx.fillStyle = '#2d241c';
  ctx.font = '700 8px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LINSEED OIL', 0, 44);

  // Subtle amber droplets near bottle if oil is being introduced
  if (oilDropAmt > 0.01 && oilDropAmt < 0.99) {
    ctx.globalAlpha = 1 - Math.abs(oilDropAmt - 0.35) * 1.4;
    ctx.fillStyle = '#e5a123';
    ctx.beginPath();
    ctx.ellipse(-44, 34, 9, 7, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 245, 210, 0.85)';
    ctx.beginPath();
    ctx.arc(-47, 32, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawDryPigmentHeap(cx, cy, heapT) {
  if (heapT <= 0.01) return;
  ctx.save();
  ctx.translate(cx, cy);
  const scale = lerp(0.75, 1.0, heapT);
  ctx.scale(scale, scale);
  ctx.globalAlpha = clamp01(heapT * 1.2);

  // Wide velvety dusty halo of scattered dry pigment on the glass
  for (const d of powderDots) {
    if (!d.scatter) continue;
    ctx.fillStyle = d.shade > 0.45
      ? `rgba(28, 62, 188, ${0.42 * heapT})`
      : `rgba(14, 32, 118, ${0.32 * heapT})`;
    ctx.beginPath();
    ctx.arc(d.x * 1.02, d.y * 0.98, d.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft indigo cast shadow toward lower-right
  ctx.fillStyle = 'rgba(18, 28, 64, 0.28)';
  ctx.beginPath();
  ctx.ellipse(18, 22, 102, 88, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Main dry matte ultramarine mound silhouette (irregular hand-heaped powder ridges)
  const moundGrad = ctx.createRadialGradient(-28, -32, 10, 0, 0, 108);
  moundGrad.addColorStop(0, '#4a74f6');
  moundGrad.addColorStop(0.32, '#244bd1');
  moundGrad.addColorStop(0.68, '#16319a');
  moundGrad.addColorStop(1, '#0b1854');
  ctx.fillStyle = moundGrad;
  ctx.beginPath();
  ctx.moveTo(0, -96);
  ctx.bezierCurveTo(38, -104, 72, -78, 86, -42);
  ctx.bezierCurveTo(106, -12, 108, 32, 82, 62);
  ctx.bezierCurveTo(56, 92, 16, 98, -18, 94);
  ctx.bezierCurveTo(-58, 96, -98, 68, -106, 24);
  ctx.bezierCurveTo(-110, -24, -84, -66, -46, -86);
  ctx.bezierCurveTo(-28, -98, -12, -92, 0, -96);
  ctx.closePath();
  ctx.fill();

  // Matte stipple mineral grain over mound body
  for (const d of powderDots) {
    if (d.scatter) continue;
    const col = d.shade > 0.65
      ? 'rgba(116, 152, 255, 0.42)'
      : d.shade > 0.3
        ? 'rgba(32, 66, 198, 0.38)'
        : 'rgba(8, 18, 72, 0.44)';
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(d.x * 0.92, d.y * 0.88, d.r * 1.15, 0, Math.PI * 2);
    ctx.fill();
  }

  // Softly cratered peak where linseed oil is poured
  ctx.fillStyle = 'rgba(9, 20, 76, 0.56)';
  ctx.beginPath();
  ctx.ellipse(-6, -12, 24, 18, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Small golden amber oil pool gleaming inside crater early
  const poolSize = smoothstep(0.0, 0.14, proxy.p);
  if (poolSize > 0.01) {
    ctx.fillStyle = 'rgba(232, 168, 40, 0.92)';
    ctx.beginPath();
    ctx.ellipse(-6, -12, 16 * poolSize + 4, 12 * poolSize + 3, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 244, 198, 0.78)';
    ctx.beginPath();
    ctx.ellipse(-10, -15, 5, 3, -0.3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Two poised bright amber drops right beside crater rim so oil story reads immediately
    ctx.fillStyle = '#e5a123';
    ctx.beginPath();
    ctx.ellipse(26, -34, 8, 6.5, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 244, 204, 0.85)';
    ctx.beginPath();
    ctx.arc(23.5, -36, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawGrindingVortex(cx, cy, grindT, cleanT) {
  const activeAlpha = grindT * (1 - cleanT * 0.96);
  if (activeAlpha <= 0.02) return;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha = activeAlpha;

  const spread = lerp(0.56, 1.08, grindT);

  // Outer translucent wiped blue residue halo strictly under wet paint
  ctx.fillStyle = 'rgba(34, 72, 204, 0.14)';
  ctx.beginPath();
  ctx.ellipse(-6, 4, 212 * spread, 158 * spread, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Wide sweeping figure-eight glossy ultramarine paint smear body
  const defineVortexPath = () => {
    ctx.beginPath();
    ctx.ellipse(-62 * spread, -12 * spread, 146 * spread, 128 * spread, 0.22, 0, Math.PI * 2);
    ctx.moveTo(62 * spread + 148 * spread, 14 * spread);
    ctx.ellipse(62 * spread, 14 * spread, 148 * spread, 124 * spread, -0.22, 0, Math.PI * 2);
  };

  const lobes = [
    [-62 * spread, -12 * spread, 146 * spread, 128 * spread, 0.22],
    [62 * spread, 14 * spread, 148 * spread, 124 * spread, -0.22],
    [0, 0, 128 * spread, 112 * spread, 0],
  ];

  for (const [lx, ly, rx, ry, rot] of lobes) {
    const g = ctx.createRadialGradient(lx - 22, ly - 24, 16, lx, ly, rx);
    g.addColorStop(0, '#3a68f7');
    g.addColorStop(0.55, '#193db5');
    g.addColorStop(1, '#0e2270');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(lx, ly, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
  }

  // Clip concentric glossy muller ridge tracks strictly inside the wet ultramarine paste
  ctx.save();
  defineVortexPath();
  ctx.clip();

  const spin = proxy.p * 7.5;
  for (let i = 0; i < CONFIG.trackRings; i++) {
    const frac = (i + 1) / CONFIG.trackRings;
    const rx = lerp(38, 178, frac) * spread;
    const ry = lerp(30, 134, frac) * spread;
    const ox = Math.sin(frac * 4 + spin) * 24;
    const oy = Math.cos(frac * 3.5 + spin * 0.8) * 12;

    // Dark recessed trough
    ctx.strokeStyle = 'rgba(7, 16, 62, 0.56)';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.ellipse(ox, oy, rx, ry, -0.16 + Math.sin(i) * 0.14, 0, Math.PI * 1.65);
    ctx.stroke();

    // Satin wet highlight crest beside trough
    ctx.strokeStyle = 'rgba(118, 158, 255, 0.65)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(ox - 2, oy - 2, rx - 3, ry - 3, -0.16 + Math.sin(i) * 0.14, -0.2, Math.PI * 1.25);
    ctx.stroke();
  }

  // Folding golden linseed oil ribbons still blending near edge around mid-grind
  const oilRibbonAlpha = (1 - smoothstep(0.52, 0.78, proxy.p)) * 0.82;
  if (oilRibbonAlpha > 0.03) {
    ctx.save();
    ctx.globalAlpha = activeAlpha * oilRibbonAlpha;
    ctx.strokeStyle = '#e5a428';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(38, 12, 124 * spread, 88 * spread, -0.15, -0.6, 0.9);
    ctx.stroke();
    ctx.strokeStyle = '#ffd978';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(36, 10, 124 * spread, 88 * spread, -0.15, -0.4, 0.7);
    ctx.stroke();
    ctx.restore();
  }

  // Razor wet studio softbox reflection streaks over the viscous oil paste
  ctx.strokeStyle = 'rgba(218, 232, 255, 0.45)';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-44, -22, 82 * spread, -2.5, -1.65);
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

function drawScrapedStreaksAndMound(slab, finishT) {
  if (finishT <= 0.02) return;

  ctx.save();
  ctx.globalAlpha = finishT;

  // Faint clean palette-knife wiped glass residue streak strictly across scraping zone
  ctx.save();
  ctx.strokeStyle = 'rgba(30, 68, 198, 0.09)';
  ctx.lineWidth = 34;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(slab.x + slab.w * 0.54, slab.y + slab.h * 0.28);
  ctx.quadraticCurveTo(
    slab.x + slab.w * 0.4,
    slab.y + slab.h * 0.46,
    slab.x + slab.w * 0.29,
    slab.y + slab.h * 0.53
  );
  ctx.stroke();
  ctx.restore();

  // Sculpted mirror-glossy piped mound of finished Ultramarine paint
  const mx = slab.x + slab.w * 0.28;
  const my = slab.y + slab.h * 0.53;
  ctx.save();
  ctx.translate(mx, my);
  const s = lerp(0.55, 1.0, finishT);
  ctx.scale(s, s);

  // Drop shadow on frosted glass
  ctx.fillStyle = 'rgba(12, 20, 48, 0.32)';
  ctx.beginPath();
  ctx.ellipse(14, 18, 92, 68, -0.18, 0, Math.PI * 2);
  ctx.fill();

  // Thick coiled paint ribbon mound base
  const bodyGrad = ctx.createLinearGradient(-75, -60, 75, 65);
  bodyGrad.addColorStop(0, '#4472ff');
  bodyGrad.addColorStop(0.35, '#1d44c8');
  bodyGrad.addColorStop(0.75, '#0e257d');
  bodyGrad.addColorStop(1, '#09154d');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-88, 18);
  ctx.bezierCurveTo(-92, -48, -32, -88, 22, -68);
  ctx.bezierCurveTo(64, -52, 92, -14, 86, 26);
  ctx.bezierCurveTo(78, 72, 18, 86, -34, 72);
  ctx.bezierCurveTo(-68, 62, -86, 44, -88, 18);
  ctx.closePath();
  ctx.fill();

  // Layered sculpted impasto ridge folds inside finished mound
  ctx.save();
  ctx.fillStyle = 'rgba(72, 118, 255, 0.45)';
  ctx.beginPath();
  ctx.ellipse(-18, -14, 48, 34, -0.32, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(18, 44, 152, 0.55)';
  ctx.beginPath();
  ctx.ellipse(22, 18, 42, 26, 0.28, 0, Math.PI * 2);
  ctx.fill();

  // Sharp knife-piped glossy highlight ribbon
  ctx.strokeStyle = 'rgba(220, 236, 255, 0.88)';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-48, 4);
  ctx.bezierCurveTo(-40, -34, 10, -44, 24, -18);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(130, 172, 255, 0.55)';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(-54, 10);
  ctx.bezierCurveTo(-46, -30, 8, -42, 26, -16);
  ctx.stroke();

  // Secondary micro specular dot on apex
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.beginPath();
  ctx.ellipse(-12, -24, 11, 4, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Crisp caption beneath finished mound
  ctx.fillStyle = '#24304c';
  ctx.font = '700 9px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PB29 · GLOSSY PASTE', 0, 96);

  ctx.restore();
  ctx.restore();
}

function drawPaintTube(x, y, angle, uncapped, labelCode, beadAmt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  const len = 178;
  const bodyW = 48;

  // Long soft directional studio shadow
  ctx.fillStyle = 'rgba(18, 22, 30, 0.28)';
  ctx.beginPath();
  ctx.roundRect(-len * 0.5 + 8, -bodyW * 0.5 + 12, len + 8, bodyW + 2, 8);
  ctx.fill();

  // Tapered metallic crimped tail fold (left side)
  const tailGrad = ctx.createLinearGradient(-len * 0.5, -bodyW * 0.56, -len * 0.5, bodyW * 0.56);
  tailGrad.addColorStop(0, '#eef2f6');
  tailGrad.addColorStop(0.5, '#a8b0b8');
  tailGrad.addColorStop(1, '#5d656e');
  ctx.fillStyle = tailGrad;
  ctx.fillRect(-len * 0.5 - 12, -bodyW * 0.54, 18, bodyW * 1.08);
  ctx.strokeStyle = 'rgba(50, 56, 62, 0.5)';
  ctx.lineWidth = 1;
  for (let cy = -bodyW * 0.45; cy <= bodyW * 0.45; cy += 5) {
    ctx.beginPath();
    ctx.moveTo(-len * 0.5 - 11, cy);
    ctx.lineTo(-len * 0.5 + 4, cy);
    ctx.stroke();
  }

  // Brushed aluminum cylindrical body
  const cylGrad = ctx.createLinearGradient(0, -bodyW * 0.5, 0, bodyW * 0.5);
  cylGrad.addColorStop(0, '#9fa8b2');
  cylGrad.addColorStop(0.24, '#f8fafc');
  cylGrad.addColorStop(0.45, '#d5dce4');
  cylGrad.addColorStop(0.78, '#7e8790');
  cylGrad.addColorStop(1, '#4f5760');
  ctx.fillStyle = cylGrad;
  ctx.beginPath();
  ctx.moveTo(-len * 0.5 + 4, -bodyW * 0.52);
  ctx.lineTo(len * 0.5 - 32, -bodyW * 0.46);
  ctx.lineTo(len * 0.5 - 14, -12);
  ctx.lineTo(len * 0.5 - 14, 12);
  ctx.lineTo(len * 0.5 - 32, bodyW * 0.46);
  ctx.lineTo(-len * 0.5 + 4, bodyW * 0.52);
  ctx.closePath();
  ctx.fill();

  // Ultramarine colour-swatch band painted around the label sleeve
  ctx.fillStyle = '#1c41c2';
  ctx.fillRect(-len * 0.5 + 16, -bodyW * 0.49, 28, bodyW * 0.98);
  ctx.fillStyle = '#f4f0e8';
  ctx.fillRect(-len * 0.5 + 44, -bodyW * 0.48, 84, bodyW * 0.96);

  // Subtle curved shading overlay over paper label
  const lblShade = ctx.createLinearGradient(0, -bodyW * 0.5, 0, bodyW * 0.5);
  lblShade.addColorStop(0, 'rgba(0, 0, 0, 0.14)');
  lblShade.addColorStop(0.28, 'rgba(255, 255, 255, 0.35)');
  lblShade.addColorStop(0.75, 'rgba(0, 0, 0, 0.08)');
  lblShade.addColorStop(1, 'rgba(0, 0, 0, 0.34)');
  ctx.fillStyle = lblShade;
  ctx.fillRect(-len * 0.5 + 44, -bodyW * 0.48, 84, bodyW * 0.96);

  // Printed editorial studio label typography
  ctx.fillStyle = '#1a243b';
  ctx.font = '700 8.5px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(labelCode, -len * 0.5 + 52, -7);
  ctx.fillStyle = '#1c41c2';
  ctx.font = '700 9.5px "Inter Var", system-ui, sans-serif';
  ctx.fillText('ULTRAMARINE', -len * 0.5 + 52, 5);
  ctx.fillStyle = 'rgba(26, 36, 59, 0.6)';
  ctx.font = '600 6.5px "Inter Var", system-ui, sans-serif';
  ctx.fillText('COLD-PRESSED · 40 ML', -len * 0.5 + 52, 15);

  if (uncapped) {
    // Exposed threaded metallic nozzle
    ctx.fillStyle = '#9aa3ac';
    ctx.fillRect(len * 0.5 - 14, -9, 14, 18);
    ctx.strokeStyle = '#474f57';
    ctx.lineWidth = 1.4;
    for (let tx = len * 0.5 - 11; tx < len * 0.5; tx += 3.5) {
      ctx.beginPath();
      ctx.moveTo(tx, -9);
      ctx.lineTo(tx, 9);
      ctx.stroke();
    }

    // Gleaming extruded ribbon of freshly piped ultramarine paint
    if (beadAmt > 0.05) {
      const bLen = 46 * beadAmt;
      ctx.fillStyle = 'rgba(10, 20, 62, 0.32)';
      ctx.beginPath();
      ctx.ellipse(len * 0.5 + bLen * 0.55 + 4, 8, bLen * 0.58, 12, 0.08, 0, Math.PI * 2);
      ctx.fill();

      const beadGrad = ctx.createLinearGradient(len * 0.5, -9, len * 0.5, 9);
      beadGrad.addColorStop(0, '#4f7cff');
      beadGrad.addColorStop(0.42, '#1f47d6');
      beadGrad.addColorStop(1, '#0c1f6e');
      ctx.fillStyle = beadGrad;
      ctx.beginPath();
      ctx.moveTo(len * 0.5, -6.5);
      ctx.bezierCurveTo(len * 0.5 + bLen * 0.45, -10, len * 0.5 + bLen, -8, len * 0.5 + bLen, 2);
      ctx.bezierCurveTo(len * 0.5 + bLen, 10, len * 0.5 + bLen * 0.35, 9, len * 0.5, 6.5);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(220, 236, 255, 0.9)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(len * 0.5 + 3, -3.5);
      ctx.quadraticCurveTo(len * 0.5 + bLen * 0.5, -6.5, len * 0.5 + bLen - 4, -2);
      ctx.stroke();
    }
  } else {
    // Fluted black studio bakelite cap
    ctx.fillStyle = '#20242a';
    ctx.beginPath();
    ctx.roundRect(len * 0.5 - 14, -12.5, 22, 25, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 1;
    for (let cy = -9; cy <= 9; cy += 4.5) {
      ctx.beginPath();
      ctx.moveTo(len * 0.5 - 13, cy);
      ctx.lineTo(len * 0.5 + 7, cy);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawGlassMuller(x, y, blueTintAmt) {
  const R = CONFIG.mullerRadius;
  ctx.save();
  ctx.translate(x, y);

  // Heavy soft refraction shadow cast onto glass slab
  ctx.fillStyle = blueTintAmt > 0.1
    ? `rgba(14, 34, 118, ${0.28 + blueTintAmt * 0.2})`
    : 'rgba(24, 30, 32, 0.24)';
  ctx.beginPath();
  ctx.ellipse(14, 16, R * 1.04, R * 1.0, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wide ground-glass circular base disk refracting pigment underneath
  const baseGrad = ctx.createRadialGradient(-12, -12, 8, 0, 0, R);
  if (blueTintAmt > 0.15) {
    baseGrad.addColorStop(0, 'rgba(218, 232, 255, 0.92)');
    baseGrad.addColorStop(0.55, `rgba(46, 92, 228, ${0.42 + blueTintAmt * 0.35})`);
    baseGrad.addColorStop(1, 'rgba(18, 42, 138, 0.72)');
  } else {
    baseGrad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
    baseGrad.addColorStop(0.65, 'rgba(202, 214, 210, 0.58)');
    baseGrad.addColorStop(1, 'rgba(122, 140, 134, 0.7)');
  }
  ctx.fillStyle = baseGrad;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Conical waisted glass grip ring inside base
  ctx.strokeStyle = blueTintAmt > 0.15 ? 'rgba(24, 58, 178, 0.48)' : 'rgba(98, 118, 112, 0.48)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.62, 0, Math.PI * 2);
  ctx.stroke();

  // Overhead domed crystal knob cap
  const knobGrad = ctx.createRadialGradient(-9, -10, 2, 0, 0, R * 0.46);
  knobGrad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  knobGrad.addColorStop(0.55, blueTintAmt > 0.15 ? 'rgba(176, 206, 255, 0.78)' : 'rgba(222, 232, 228, 0.82)');
  knobGrad.addColorStop(1, blueTintAmt > 0.15 ? 'rgba(54, 98, 212, 0.55)' : 'rgba(130, 148, 142, 0.68)');
  ctx.fillStyle = knobGrad;
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.44, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Crisp studio softbox crescent highlights
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.84, -2.55, -1.35);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.beginPath();
  ctx.ellipse(-8, -9, 7.5, 4, -0.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawPaletteKnife(x, y, angle, paintTipAmt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Soft cast shadow
  ctx.fillStyle = 'rgba(20, 24, 28, 0.25)';
  ctx.beginPath();
  ctx.roundRect(-84 + 5, -9 + 7, 174, 18, 6);
  ctx.fill();

  // Turned dark walnut wood handle
  const woodGrad = ctx.createLinearGradient(0, -10, 0, 10);
  woodGrad.addColorStop(0, '#8a5d3b');
  woodGrad.addColorStop(0.45, '#59371f');
  woodGrad.addColorStop(1, '#2f1a0d');
  ctx.fillStyle = woodGrad;
  ctx.beginPath();
  ctx.roundRect(-88, -8.5, 76, 17, 7);
  ctx.fill();

  // Brass ferrule collar
  ctx.fillStyle = '#d3aa5d';
  ctx.fillRect(-14, -6.5, 16, 13);

  // Tapered flexible spring-steel diamond blade
  const steelGrad = ctx.createLinearGradient(0, -11, 0, 11);
  steelGrad.addColorStop(0, '#f4f7fa');
  steelGrad.addColorStop(0.5, '#c2cbd4');
  steelGrad.addColorStop(1, '#818b96');
  ctx.fillStyle = steelGrad;
  ctx.beginPath();
  ctx.moveTo(2, -4);
  ctx.lineTo(42, -10.5);
  ctx.lineTo(88, 0);
  ctx.lineTo(42, 10.5);
  ctx.lineTo(2, 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(65, 75, 86, 0.5)';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // Glossy ultramarine paste bevel loaded onto knife tip
  if (paintTipAmt > 0.05) {
    ctx.fillStyle = '#1d46d1';
    ctx.beginPath();
    ctx.moveTo(46, -9);
    ctx.lineTo(89, 0);
    ctx.lineTo(46, 9);
    ctx.quadraticCurveTo(56, 0, 46, -9);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(205, 224, 255, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(52, -5.5);
    ctx.lineTo(78, -1);
    ctx.stroke();
  }

  ctx.restore();
}

function updateHUD(p) {
  if (p < 0.25) phaseLabel.textContent = 'Stage 01 · Dry Pigment Heap';
  else if (p < 0.72) phaseLabel.textContent = 'Stage 02 · Grinding Circles';
  else phaseLabel.textContent = 'Stage 03 · Piped & Tubed';

  phaseFill.style.width = `${Math.round(p * 100)}%`;
  valFine.textContent = `${Math.round(lerp(45, 3, smoothstep(0.12, 0.92, p)))} µm`;
  valOil.textContent = `${Math.round(lerp(0, 38, smoothstep(0.05, 0.65, p)))}%`;
  valPass.textContent = `${Math.round(lerp(0, 320, smoothstep(0.14, 0.88, p)))}`;
}

function render(p) {
  if (!woodCanvas) return;
  ctx.clearRect(0, 0, viewW, viewH);
  ctx.drawImage(woodCanvas, 0, 0, viewW, viewH);

  const slab = getSlabRect(viewW, viewH);
  drawGlassSlab(slab);

  const cx = slab.x + slab.w * 0.45;
  const cy = slab.y + slab.h * 0.5;

  const heapT = 1 - smoothstep(0.08, 0.34, p);
  const grindT = smoothstep(0.12, 0.44, p);
  const cleanT = smoothstep(0.68, 0.9, p);
  const finishT = smoothstep(0.7, 0.96, p);

  // Oil dropper bottle stays anchored neatly in upper-right corner of the slab
  drawOilVial(slab.x + slab.w - 66, slab.y + 66, p);

  // Layer 1: Dry heap collapsing into swirling glossy oil-paint vortex
  drawDryPigmentHeap(cx, cy, heapT);
  drawGrindingVortex(cx, cy, grindT, cleanT);

  // Layer 2: Scraped clean slab streaks + glossy piped peak mound + 3 studio aluminum tubes
  drawScrapedStreaksAndMound(slab, finishT);

  if (finishT > 0.05) {
    ctx.save();
    ctx.globalAlpha = finishT;
    const tubeBaseX = slab.x + slab.w * 0.69;
    const tubeBaseY = slab.y + slab.h * 0.56;
    const slide = lerp(42, 0, finishT);
    // 3 freshly filled crimp tubes arranged cleanly on the right side of the glass
    drawPaintTube(tubeBaseX + slide - 12, tubeBaseY - 82, -0.09, false, 'PB29 · NO. 01', 0);
    drawPaintTube(tubeBaseX + slide, tubeBaseY + 2, -0.04, false, 'PB29 · NO. 02', 0);
    drawPaintTube(tubeBaseX + slide - 16, tubeBaseY + 88, 0.08, true, 'PB29 · NO. 03', smoothstep(0.78, 0.98, p));
    ctx.restore();
  }

  // Layer 3: Palette knife repositions neatly from lower margin to alongside piped mound
  const knifeX = lerp(slab.x + slab.w * 0.34, slab.x + slab.w * 0.28, finishT);
  const knifeY = lerp(slab.y + slab.h - 58, slab.y + slab.h - 86, finishT);
  const knifeA = lerp(-0.12, -0.45, finishT);
  drawPaletteKnife(knifeX, knifeY, knifeA, smoothstep(0.45, 0.85, p));

  // Layer 4: Glass muller moves dynamically in figure-eight grind circles during middle phase
  let mx, my, mullerTint;
  if (p < 0.22) {
    const t = smoothstep(0.0, 0.22, p);
    mx = lerp(slab.x + slab.w - 92, cx, t);
    my = lerp(slab.y + slab.h - 92, cy, t);
    mullerTint = t * 0.35;
  } else if (p < 0.72) {
    const g = (p - 0.22) / 0.5;
    const theta = g * Math.PI * 3.0;
    mx = cx + Math.sin(theta) * 92 * (1 - g * 0.15);
    my = cy + Math.sin(theta * 2) * 44 * (1 - g * 0.15);
    mullerTint = 0.88;
  } else {
    const t = smoothstep(0.72, 0.92, p);
    mx = lerp(cx, slab.x + slab.w - 196, t);
    my = lerp(cy, slab.y + 84, t);
    mullerTint = lerp(0.88, 0.28, t);
  }
  drawGlassMuller(mx, my, mullerTint);

  updateHUD(p);
}

function resize() {
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  woodCanvas = buildWalnutTable(viewW, viewH);
  render(proxy.p);
}

window.addEventListener('resize', resize);

Promise.all([
  document.fonts.ready,
  document.fonts.load('700 10px "Inter Var"'),
]).then(() => {
  resize();
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: reducedMotion ? false : CONFIG.scrub,
    },
    onUpdate: () => render(proxy.p),
  });
});
