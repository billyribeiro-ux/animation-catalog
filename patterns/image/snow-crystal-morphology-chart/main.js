import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.65;
const FRONT_SPAN = 0.14;

const T_MIN = 0; // left side of chart (°C)
const T_MAX = -35; // right side of chart (°C)
const SUP_MIN = 0.0;
const SUP_MAX = 0.30; // excess vapor density over ice (g/m³)

const canvas = document.getElementById('chart');
const ctx = canvas.getContext('2d');

const tempEl = document.querySelector('[data-temp]');
const habitEl = document.querySelector('[data-habit]');
const countEl = document.querySelector('[data-count]');

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const proxy = { p: reduceMotion ? 1 : 0 };

// Offscreen radial glow sprite so zero gradients are allocated inside render loop
const glowSprite = document.createElement('canvas');
glowSprite.width = 96;
glowSprite.height = 96;
{
  const gctx = glowSprite.getContext('2d');
  const g = gctx.createRadialGradient(48, 48, 2, 48, 48, 48);
  g.addColorStop(0, 'rgba(218, 245, 255, 0.85)');
  g.addColorStop(0.28, 'rgba(136, 214, 250, 0.34)');
  g.addColorStop(0.65, 'rgba(84, 168, 232, 0.08)');
  g.addColorStop(1, 'rgba(84, 168, 232, 0)');
  gctx.fillStyle = g;
  gctx.fillRect(0, 0, 96, 96);
}

// Deterministic pseudo-random helper
function hash(n) {
  const s = Math.sin(n * 91.7 + 17.3) * 43758.5453;
  return s - Math.floor(s);
}

// Classic water-saturation curve approximation (excess vapor density over ice, g/m³)
function waterSaturation(tempC) {
  const t = Math.abs(tempC);
  // Peaks around -12 to -14 °C (~0.25-0.27 g/m³)
  const curve = 0.022 + 0.044 * t * Math.exp(-(t - 1.5) / 11.8);
  return Math.min(0.282, curve);
}

// Morphology regimes across temperature (°C)
const REGIMES = [
  { t0: 0, t1: -3.2, label: 'Plates', sub: '0 to −3°' },
  { t0: -3.2, t1: -8.2, label: 'Needles & Columns', sub: '−3 to −8°' },
  { t0: -8.2, t1: -11.8, label: 'Sectors', sub: '−8 to −12°' },
  { t0: -11.8, t1: -18.2, label: 'Stellar Dendrites', sub: '−12 to −18°' },
  { t0: -18.2, t1: -23.8, label: 'Thin Plates', sub: '−18 to −24°' },
  { t0: -23.8, t1: -35.0, label: 'Hollow Columns & Rosettes', sub: '−24 to −35°' },
];

// Curated non-overlapping crystal specimens positioned across the real Nakaya phase portrait
const SPECIMENS = [
  // Plates (0 to -3.2°C)
  { t: -1.6, s: 0.045, type: 'plate', r: 17, rot: 0.1 },
  { t: -1.9, s: 0.105, type: 'plate', r: 22, rot: 0.45 },
  { t: -1.5, s: 0.175, type: 'sector', r: 21, rot: 0.2 },

  // Needles & Columns (-3.2 to -8.2°C)
  { t: -5.4, s: 0.042, type: 'column', r: 16, rot: 0.18 },
  { t: -4.6, s: 0.095, type: 'column', r: 18, rot: -0.25 },
  { t: -6.8, s: 0.082, type: 'column', r: 15, rot: 0.4 },
  { t: -4.4, s: 0.155, type: 'needle', r: 26, rot: 0.36 },
  { t: -6.1, s: 0.185, type: 'needle', r: 30, rot: -0.22 },
  { t: -5.2, s: 0.238, type: 'needle', r: 33, rot: 0.14 },
  { t: -7.1, s: 0.225, type: 'needle', r: 28, rot: 0.58 },

  // Sector Plates (-8.2 to -11.8°C)
  { t: -9.8, s: 0.048, type: 'plate', r: 16, rot: 0.3 },
  { t: -10.2, s: 0.108, type: 'sector', r: 22, rot: 0.05 },
  { t: -9.4, s: 0.168, type: 'sector', r: 25, rot: 0.52 },
  { t: -10.6, s: 0.226, type: 'sector', r: 28, rot: 0.2 },

  // Stellar Dendrites (-11.8 to -18.2°C) — lush crown of the diagram
  { t: -13.4, s: 0.048, type: 'plate', r: 18, rot: 0.12 },
  { t: -16.4, s: 0.052, type: 'sector', r: 19, rot: 0.42 },
  { t: -13.1, s: 0.118, type: 'sector', r: 24, rot: 0.3 },
  { t: -15.4, s: 0.112, type: 'dendrite', r: 29, rot: 0.08, detail: 0.72 },
  { t: -17.1, s: 0.142, type: 'dendrite', r: 28, rot: 0.44, detail: 0.78 },
  { t: -13.5, s: 0.184, type: 'dendrite', r: 34, rot: 0.24, detail: 0.92 },
  { t: -16.2, s: 0.204, type: 'dendrite', r: 38, rot: 0.04, detail: 1.0 },
  { t: -14.8, s: 0.256, type: 'dendrite', r: 42, rot: 0.32, detail: 1.0 },

  // Thin Plates (-18.2 to -23.8°C)
  { t: -20.6, s: 0.048, type: 'plate', r: 17, rot: 0.22 },
  { t: -19.8, s: 0.112, type: 'plate', r: 21, rot: 0.55 },
  { t: -22.2, s: 0.105, type: 'sector', r: 20, rot: 0.15 },
  { t: -20.8, s: 0.175, type: 'sector', r: 26, rot: 0.4 },
  { t: -21.6, s: 0.236, type: 'dendrite', r: 30, rot: 0.18, detail: 0.75 },

  // Hollow Columns & Bullet Rosettes (-23.8 to -35°C)
  { t: -26.2, s: 0.046, type: 'column', r: 17, rot: -0.18 },
  { t: -30.2, s: 0.048, type: 'column', r: 18, rot: 0.28 },
  { t: -33.2, s: 0.068, type: 'column', r: 16, rot: -0.32 },
  { t: -26.8, s: 0.118, type: 'column', r: 21, rot: 0.12 },
  { t: -31.0, s: 0.128, type: 'rosette', r: 24, rot: 0.35 },
  { t: -28.0, s: 0.195, type: 'rosette', r: 28, rot: 0.15 },
  { t: -32.4, s: 0.212, type: 'rosette', r: 29, rot: 0.6 },
];

// Subtle background ambient vapor dust specks
const VAPOR = Array.from({ length: 78 }, (_, i) => ({
  t: -hash(i + 3) * 35,
  s: 0.01 + hash(i + 37) * 0.28,
  size: 0.8 + hash(i + 71) * 1.6,
  alpha: 0.14 + hash(i + 113) * 0.34,
}));

function clamp(v, lo = 0, hi = 1) {
  return Math.min(hi, Math.max(lo, v));
}

function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

let vw = 1200;
let vh = 580;
let dpr = 1;

function resize() {
  const rect = canvas.parentElement.getBoundingClientRect();
  vw = Math.max(320, rect.width);
  vh = Math.max(260, rect.height);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  render();
}

function drawHexagon(radius) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawPlate(r, g) {
  const rad = r * (0.28 + 0.72 * g);
  ctx.fillStyle = `rgba(176, 228, 255, ${(0.22 * g).toFixed(3)})`;
  ctx.strokeStyle = `rgba(232, 248, 255, ${(0.92 * g).toFixed(3)})`;
  ctx.lineWidth = 1.45;
  drawHexagon(rad);
  ctx.fill();
  ctx.stroke();

  // Internal stepped crystal facet lines
  if (g > 0.3) {
    ctx.strokeStyle = `rgba(136, 214, 250, ${(0.65 * g).toFixed(3)})`;
    ctx.lineWidth = 0.85;
    drawHexagon(rad * 0.62);
    ctx.stroke();

    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.stroke();
  }

  // Bright center nucleus
  ctx.fillStyle = `rgba(255, 255, 255, ${(0.9 * g).toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.2, rad * 0.14), 0, Math.PI * 2);
  ctx.fill();
}

function drawSector(r, g) {
  const rad = r * (0.25 + 0.75 * g);
  // Broad notched hexagonal plate petals along all 6 axes
  ctx.fillStyle = `rgba(165, 224, 255, ${(0.22 * g).toFixed(3)})`;
  ctx.strokeStyle = `rgba(238, 249, 255, ${(0.94 * g).toFixed(3)})`;
  ctx.lineWidth = 1.3;

  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((Math.PI / 3) * i);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(rad * 0.24, -rad * 0.44);
    ctx.lineTo(rad * 0.16, -rad * 0.86);
    ctx.lineTo(0, -rad);
    ctx.lineTo(-rad * 0.16, -rad * 0.86);
    ctx.lineTo(-rad * 0.24, -rad * 0.44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Central spine rib
    ctx.strokeStyle = `rgba(255, 255, 255, ${(0.78 * g).toFixed(3)})`;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(0, -rad * 0.14);
    ctx.lineTo(0, -rad * 0.96);
    ctx.stroke();
    ctx.restore();
  }

  ctx.strokeStyle = `rgba(136, 214, 250, ${(0.7 * g).toFixed(3)})`;
  ctx.lineWidth = 0.9;
  drawHexagon(rad * 0.34);
  ctx.stroke();
}

function drawDendrite(r, g, detail = 1.0) {
  const rad = r * (0.2 + 0.8 * g);
  const branchGrowth = clamp((g - 0.15) / 0.85);

  // Core star hexagon
  ctx.fillStyle = `rgba(210, 242, 255, ${(0.32 * g).toFixed(3)})`;
  ctx.strokeStyle = `rgba(242, 251, 255, ${(0.95 * g).toFixed(3)})`;
  ctx.lineWidth = 1.1;
  drawHexagon(rad * 0.18);
  ctx.fill();
  ctx.stroke();

  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((Math.PI / 3) * i);

    // Primary arm
    ctx.strokeStyle = `rgba(245, 252, 255, ${(0.96 * g).toFixed(3)})`;
    ctx.lineWidth = Math.max(1.1, rad * 0.046);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -rad);
    ctx.stroke();

    // Secondary 60° fern branches
    if (branchGrowth > 0.05) {
      const tiers = detail > 0.85 ? [0.34, 0.54, 0.72, 0.86] : [0.38, 0.62, 0.82];
      tiers.forEach((frac, idx) => {
        const y = -rad * frac;
        const maxLen = rad * (0.36 - idx * 0.062) * (0.65 + 0.35 * detail);
        const len = maxLen * smooth(idx * 0.14, 0.95, branchGrowth);
        if (len < 1.5) return;

        ctx.strokeStyle = `rgba(202, 238, 255, ${(0.92 * g).toFixed(3)})`;
        ctx.lineWidth = Math.max(0.75, rad * 0.032 * (1 - idx * 0.14));

        for (const side of [-1, 1]) {
          const bx = side * Math.sin(Math.PI / 3) * len;
          const by = y - Math.cos(Math.PI / 3) * len;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(bx, by);
          ctx.stroke();

          // Tertiary micro-barbs for lush peak dendrites
          if (detail > 0.86 && idx < 2 && branchGrowth > 0.55) {
            const subL = len * 0.44 * clamp((branchGrowth - 0.55) / 0.45);
            const sx = side * Math.sin(Math.PI / 3) * len * 0.58;
            const sy = y - Math.cos(Math.PI / 3) * len * 0.58;
            ctx.lineWidth = 0.65;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx, sy - subL);
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx + side * subL * 0.72, sy + subL * 0.35);
            ctx.stroke();
          }
        }
      });
    }
    ctx.restore();
  }
}

function drawNeedle(r, g) {
  const len = r * (0.25 + 0.75 * g);
  const w = Math.max(1.8, r * 0.11);

  // Twin crossed slender hexagonal needle spikes
  const angles = [0, 0.34, -0.28];
  const scales = [1.0, 0.76, 0.56];
  angles.forEach((ang, idx) => {
    const l = len * scales[idx];
    const hw = w * (idx === 0 ? 1 : 0.72);
    ctx.save();
    ctx.rotate(ang);
    ctx.fillStyle = `rgba(182, 232, 255, ${(0.28 * g).toFixed(3)})`;
    ctx.strokeStyle = `rgba(240, 250, 255, ${(0.95 * g).toFixed(3)})`;
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(0, -l);
    ctx.lineTo(hw, -l * 0.68);
    ctx.lineTo(hw * 0.78, l * 0.68);
    ctx.lineTo(0, l);
    ctx.lineTo(-hw * 0.78, l * 0.68);
    ctx.lineTo(-hw, -l * 0.68);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Specular spine
    ctx.strokeStyle = `rgba(255, 255, 255, ${(0.88 * g).toFixed(3)})`;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(0, -l * 0.92);
    ctx.lineTo(0, l * 0.92);
    ctx.stroke();
    ctx.restore();
  });
}

function drawColumn(r, g) {
  const len = r * (0.35 + 0.65 * g);
  const halfH = len * 0.54;
  const halfW = len * 0.92;

  ctx.fillStyle = `rgba(148, 218, 252, ${(0.24 * g).toFixed(3)})`;
  ctx.strokeStyle = `rgba(232, 248, 255, ${(0.92 * g).toFixed(3)})`;
  ctx.lineWidth = 1.25;

  // Hexagonal prism body
  ctx.beginPath();
  ctx.roundRect(-halfW, -halfH, halfW * 2, halfH * 2, 2);
  ctx.fill();
  ctx.stroke();

  // Horizontal crystal facet bands
  ctx.strokeStyle = `rgba(218, 244, 255, ${(0.56 * g).toFixed(3)})`;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(-halfW, -halfH * 0.34);
  ctx.lineTo(halfW, -halfH * 0.34);
  ctx.moveTo(-halfW, halfH * 0.34);
  ctx.lineTo(halfW, halfH * 0.34);
  ctx.stroke();

  // Hollow internal funnel cones from both flat caps
  ctx.fillStyle = `rgba(12, 32, 54, ${(0.55 * g).toFixed(3)})`;
  ctx.strokeStyle = `rgba(136, 214, 250, ${(0.8 * g).toFixed(3)})`;
  ctx.lineWidth = 0.9;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * halfW, -halfH * 0.72);
    ctx.lineTo(dir * halfW * 0.24, 0);
    ctx.lineTo(dir * halfW, halfH * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawRosette(r, g) {
  const rad = r * (0.24 + 0.76 * g);
  const rays = 5;
  for (let i = 0; i < rays; i++) {
    ctx.save();
    ctx.rotate((Math.PI * 2 * i) / rays - Math.PI / 2);
    const bw = rad * 0.19;
    ctx.fillStyle = `rgba(170, 224, 255, ${(0.28 * g).toFixed(3)})`;
    ctx.strokeStyle = `rgba(238, 250, 255, ${(0.92 * g).toFixed(3)})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, -rad);
    ctx.lineTo(bw, -rad * 0.68);
    ctx.lineTo(bw * 0.78, 0);
    ctx.lineTo(-bw * 0.78, 0);
    ctx.lineTo(-bw, -rad * 0.68);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = `rgba(136, 214, 250, ${(0.62 * g).toFixed(3)})`;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(0, -rad * 0.94);
    ctx.lineTo(0, -rad * 0.1);
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = `rgba(255, 255, 255, ${(0.92 * g).toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(1.8, rad * 0.12), 0, Math.PI * 2);
  ctx.fill();
}

function drawSpecimen(spec, x, y, growth, glowIntensity) {
  // Tiny luminous seed nucleus even before growth front reaches this crystal
  if (growth < 0.04) {
    ctx.save();
    ctx.globalAlpha = 0.36;
    ctx.drawImage(glowSprite, x - 9, y - 9, 18, 18);
    ctx.fillStyle = '#d8f3ff';
    ctx.beginPath();
    ctx.arc(x, y, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Soft icy halo using cached sprite (zero allocations)
  const haloSize = spec.r * (1.8 + 1.3 * growth);
  ctx.save();
  ctx.globalAlpha = clamp(0.18 + 0.34 * growth + 0.45 * glowIntensity);
  ctx.drawImage(glowSprite, x - haloSize, y - haloSize, haloSize * 2, haloSize * 2);
  ctx.restore();

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spec.rot);
  if (spec.type === 'plate') drawPlate(spec.r, growth);
  else if (spec.type === 'sector') drawSector(spec.r, growth);
  else if (spec.type === 'dendrite') drawDendrite(spec.r, growth, spec.detail);
  else if (spec.type === 'needle') drawNeedle(spec.r, growth);
  else if (spec.type === 'column') drawColumn(spec.r, growth);
  else if (spec.type === 'rosette') drawRosette(spec.r, growth);
  ctx.restore();
}

function render() {
  const p = clamp(proxy.p, 0, 1);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, vw, vh);

  const padL = 68;
  const padR = 28;
  const padT = 36;
  const padB = 54;
  const plotW = vw - padL - padR;
  const plotH = vh - padT - padB;

  const toX = (t) => padL + ((T_MIN - t) / (T_MIN - T_MAX)) * plotW;
  const toY = (s) => padT + (1 - (s - SUP_MIN) / (SUP_MAX - SUP_MIN)) * plotH;

  // Sweep front position from slightly left of 0°C through past -35°C
  const frontNorm = p * 1.18 - 0.04;
  const frontTemp = T_MIN - clamp(frontNorm, 0, 1) * (T_MIN - T_MAX);
  const frontX = padL + clamp(frontNorm, 0, 1) * plotW;

  // Subtle chart chamber background border
  ctx.save();
  ctx.fillStyle = 'rgba(7, 15, 26, 0.44)';
  ctx.fillRect(padL, padT, plotW, plotH);

  // Softly tint swept crystallized region with colder frosted atmosphere
  if (frontNorm > 0.01) {
    const sweptW = clamp(frontNorm, 0, 1) * plotW;
    const frostGrad = ctx.createLinearGradient(padL, padT, padL + sweptW, padT);
    frostGrad.addColorStop(0, 'rgba(136, 214, 250, 0.08)');
    frostGrad.addColorStop(0.85, 'rgba(136, 214, 250, 0.05)');
    frostGrad.addColorStop(1, 'rgba(200, 240, 255, 0.14)');
    ctx.fillStyle = frostGrad;
    ctx.fillRect(padL, padT, sweptW, plotH);
  }
  ctx.restore();

  // Horizontal supersaturation gridlines
  ctx.save();
  ctx.font = '500 10px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= 6; i++) {
    const val = i * 0.05;
    const y = toY(val);
    ctx.strokeStyle = i === 0 ? 'rgba(198, 232, 252, 0.36)' : 'rgba(154, 212, 245, 0.10)';
    ctx.lineWidth = i === 0 ? 1.2 : 0.8;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL + plotW, y);
    ctx.stroke();

    ctx.fillStyle = 'rgba(208, 230, 248, 0.62)';
    ctx.fillText(val.toFixed(2), padL - 10, y);
  }

  // Vertical temperature tick lines every 5°C
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let t = 0; t >= -35; t -= 5) {
    const x = toX(t);
    ctx.strokeStyle = t === 0 ? 'rgba(198, 232, 252, 0.36)' : 'rgba(154, 212, 245, 0.09)';
    ctx.lineWidth = t === 0 ? 1.2 : 0.8;
    ctx.beginPath();
    ctx.moveTo(x, padT);
    ctx.lineTo(x, padT + plotH);
    ctx.stroke();

    ctx.fillStyle = 'rgba(208, 230, 248, 0.72)';
    ctx.fillText(t === 0 ? '0°C' : `${t}°C`, x, padT + plotH + 10);
  }

  // Axis titles
  ctx.fillStyle = 'rgba(136, 214, 250, 0.86)';
  ctx.font = '600 9.5px "Inter Var", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TEMPERATURE  (°C)', padL + plotW * 0.5, padT + plotH + 30);

  ctx.save();
  ctx.translate(18, padT + plotH * 0.5);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SUPERSATURATION  Δρ (g / m³)', 0, 0);
  ctx.restore();
  ctx.restore();

  // Nakaya regime vertical dashed boundaries + clean top header labels (clear of crystals!)
  ctx.save();
  for (let i = 0; i < REGIMES.length; i++) {
    const reg = REGIMES[i];
    const x0 = toX(reg.t0);
    const x1 = toX(reg.t1);
    const midX = (x0 + x1) * 0.5;
    const bandMidNorm = (midX - padL) / plotW;
    const lit = smooth(bandMidNorm - 0.14, bandMidNorm + 0.06, frontNorm);

    if (i > 0) {
      ctx.strokeStyle = `rgba(136, 214, 250, ${(0.18 + 0.22 * lit).toFixed(3)})`;
      ctx.setLineDash([4, 6]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0, padT);
      ctx.lineTo(x0, padT + plotH);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Regime label above the plot frame so ZERO crystal overlap
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.font = '600 9.5px "Inter Var", system-ui, sans-serif';
    ctx.fillStyle = lit > 0.35 ? 'rgba(232, 248, 255, 0.94)' : 'rgba(182, 216, 242, 0.56)';
    ctx.fillText(reg.label.toUpperCase(), midX, padT - 10);
  }
  ctx.restore();

  // Dashed horizontal boundary dividing Needles (upper) from Columns (lower) in -3 to -8°C
  ctx.save();
  ctx.strokeStyle = 'rgba(136, 214, 250, 0.24)';
  ctx.setLineDash([3, 5]);
  ctx.beginPath();
  ctx.moveTo(toX(-3.2), toY(0.125));
  ctx.lineTo(toX(-8.2), toY(0.125));
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Water saturation curve (classic Bergeron-Findeisen arch)
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i <= 80; i++) {
    const t = -(i / 80) * 35;
    const x = toX(t);
    const y = toY(waterSaturation(t));
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = 'rgba(136, 214, 250, 0.62)';
  ctx.setLineDash([6, 5]);
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.setLineDash([]);

  // Clean pill tag for water saturation curve inside open upper pocket near -24.8°C
  const tagX = toX(-24.8);
  const tagY = toY(waterSaturation(-24.8)) - 42;
  ctx.strokeStyle = 'rgba(136, 214, 250, 0.42)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(tagX, tagY + 8);
  ctx.lineTo(tagX, toY(waterSaturation(-24.8)) - 2);
  ctx.stroke();

  ctx.font = '600 9px "Inter Var", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(8, 18, 30, 0.9)';
  ctx.fillRect(tagX - 52, tagY - 8, 104, 16);
  ctx.strokeStyle = 'rgba(136, 214, 250, 0.42)';
  ctx.lineWidth = 0.8;
  ctx.strokeRect(tagX - 52, tagY - 8, 104, 16);
  ctx.fillStyle = 'rgba(162, 224, 252, 0.95)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WATER SATURATION', tagX, tagY);
  ctx.restore();

  // Subtle frost phase portrait vapor specks
  ctx.save();
  for (const d of VAPOR) {
    const x = toX(d.t);
    const y = toY(d.s);
    const normX = (x - padL) / plotW;
    const active = normX < frontNorm ? 1 : 0.35;
    ctx.fillStyle = `rgba(218, 244, 255, ${(d.alpha * active).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, d.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Draw all 34 snow crystal specimens driven smoothly by the sweeping cold front
  let grownCount = 0;
  for (const spec of SPECIMENS) {
    const sx = toX(spec.t);
    const sy = toY(spec.s);
    const normX = (sx - padL) / plotW;
    const g = smooth(normX - 0.02, normX + FRONT_SPAN, frontNorm);
    const nearFront = Math.exp(-Math.pow((normX - frontNorm) / 0.055, 2));
    if (g > 0.35) grownCount++;
    drawSpecimen(spec, sx, sy, g, p > 0.02 && p < 0.96 ? nearFront : 0);
  }

  // Luminous sweeping isotherm growth front line (active mid-scroll)
  if (p > 0.02 && p < 0.96) {
    ctx.save();
    const beam = ctx.createLinearGradient(frontX - 36, 0, frontX + 12, 0);
    beam.addColorStop(0, 'rgba(136, 214, 250, 0)');
    beam.addColorStop(0.75, 'rgba(182, 232, 255, 0.24)');
    beam.addColorStop(1, 'rgba(182, 232, 255, 0)');
    ctx.fillStyle = beam;
    ctx.fillRect(frontX - 36, padT, 48, plotH);

    ctx.strokeStyle = 'rgba(218, 246, 255, 0.82)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(frontX, padT);
    ctx.lineTo(frontX, padT + plotH);
    ctx.stroke();

    // Small temperature marker chip riding along bottom of the front line
    const chipLabel = `${frontTemp.toFixed(1)}°C`;
    ctx.font = '600 9.5px "Inter Var", system-ui, sans-serif';
    ctx.fillStyle = '#0a1829';
    ctx.strokeStyle = 'rgba(136, 214, 250, 0.72)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(frontX - 24, padT + plotH - 22, 48, 18, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#dff4ff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(chipLabel, frontX, padT + plotH - 13);
    ctx.restore();
  }

  // Outer frame crisp border
  ctx.strokeStyle = 'rgba(164, 218, 248, 0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(padL + 0.5, padT + 0.5, plotW - 1, plotH - 1);

  // Update header telemetry
  tempEl.textContent = p <= 0.01 ? '0.0 °C' : p >= 0.99 ? '0 → −35 °C' : `${frontTemp.toFixed(1)} °C`;
  countEl.textContent = `${grownCount} / ${SPECIMENS.length}`;

  let activeHabit = 'Nucleation Seeds';
  if (p >= 0.97) {
    activeHabit = 'Full Phase Portrait';
  } else if (p > 0.02) {
    const r = REGIMES.find((rg) => frontTemp <= rg.t0 && frontTemp >= rg.t1);
    activeHabit = r ? r.label : 'Stellar Dendrites';
  }
  habitEl.textContent = activeHabit;
}

window.addEventListener('resize', resize);
resize();

if (!reduceMotion) {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    onUpdate: render,
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
}
