/**
 * L-system botanical coral branch growing recursively from center-base with glowing tips
 * and gentle hierarchical breeze/current sway. Tree topology is compiled once at startup
 * and traversed cleanly per frame as a pure function of wall-clock time.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_DEPTH = 8; // recursive branching generations
const BRANCH_ANGLE = 0.42; // base radians spread per split (~24 deg)
const LENGTH_DECAY = 0.74; // child length multiplier per depth level
const SWAY_AMP = 0.085; // radians gentle current sway per generation
const SWAY_SPEED = 1.65; // radians/sec current oscillation frequency
const GROW_PERIOD = 7.5; // seconds for a full bloom & gentle breathe cycle
const WARMUP = 2.6; // seconds offset so frame 0 already displays rich branching coral
const SPORE_COUNT = 38; // drifting bioluminescent plankton motes
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const growthEl = document.querySelector('[data-growth]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let bgGrad = null;

// Deterministic PRNG for organic branching asymmetry
let seed = 6151;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Pre-bake two bioluminescent tip glow sprites (warm coral-peach and seafoam-aqua)
function makeGlow(inner, mid) {
  const off = document.createElement('canvas');
  off.width = 48;
  off.height = 48;
  const c = off.getContext('2d');
  const g = c.createRadialGradient(24, 24, 1, 24, 24, 22);
  g.addColorStop(0, '#fff9ee');
  g.addColorStop(0.28, inner);
  g.addColorStop(0.6, mid);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 48, 48);
  return off;
}
const coralGlow = makeGlow('rgba(255, 134, 98, 0.95)', 'rgba(255, 92, 72, 0.25)');
const aquaGlow = makeGlow('rgba(108, 232, 198, 0.9)', 'rgba(72, 200, 178, 0.22)');

// Build recursive L-system node tree once (zero per-frame allocations)
function buildNode(depth, angleOffset, lenFactor, hueShift) {
  const node = {
    depth,
    angleOffset,
    lenFactor,
    phase: rand() * Math.PI * 2,
    hueShift,
    aquaTip: rand() > 0.72,
    children: [],
  };
  if (depth < MAX_DEPTH) {
    const spread = BRANCH_ANGLE * (0.82 + rand() * 0.36);
    const lDecay = LENGTH_DECAY * (0.9 + rand() * 0.16);
    const rDecay = LENGTH_DECAY * (0.9 + rand() * 0.16);
    node.children.push(
      buildNode(depth + 1, -spread, lenFactor * lDecay, hueShift - 3),
      buildNode(depth + 1, spread, lenFactor * rDecay, hueShift + 3)
    );
    // Occasional central shoot on lower trunks for rich coral silhouette
    if (depth >= 1 && depth <= 3 && rand() > 0.52) {
      node.children.push(
        buildNode(depth + 1, (rand() - 0.5) * 0.22, lenFactor * LENGTH_DECAY * 0.88, hueShift)
      );
    }
  }
  return node;
}
const root = buildNode(0, 0, 1, 0);

// Drifting reef spores
const spores = Array.from({ length: SPORE_COUNT }, () => ({
  u: rand(),
  v: rand(),
  r: 1.4 + rand() * 2.2,
  speedY: 0.025 + rand() * 0.04,
  phase: rand() * Math.PI * 2,
  aqua: rand() > 0.45,
}));

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  bgGrad = ctx.createRadialGradient(width * 0.52, height * 0.18, 20, width * 0.5, height * 0.6, Math.max(width, height) * 0.82);
  bgGrad.addColorStop(0, '#0d2630');
  bgGrad.addColorStop(0.55, '#07171f');
  bgGrad.addColorStop(1, '#040c11');
}

function render(nowSec) {
  const t = nowSec + WARMUP;
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Smooth continuous growth oscillation between 52% and 100% canopy so branches actively grow & sway
  const cycle = 0.5 - 0.5 * Math.cos((t / GROW_PERIOD) * Math.PI * 2);
  const progress = 0.52 + 0.48 * cycle;
  const activeDepth = progress * (MAX_DEPTH + 1);
  const baseLen = Math.min(width, height) * 0.21;
  const rootX = width * 0.52;
  const rootY = height * 0.94;

  // Soft seabed mound beneath the coral holdfast
  ctx.fillStyle = '#040b10';
  ctx.beginPath();
  ctx.ellipse(rootX, height * 0.98, width * 0.36, height * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();

  const tips = [];
  ctx.lineCap = 'round';

  function drawBranch(node, x, y, parentAngle) {
    const grow = Math.max(0, Math.min(1, activeDepth - node.depth));
    if (grow <= 0.01) return;

    const easeGrow = 1 - (1 - grow) * (1 - grow);
    const wind =
      Math.sin(t * SWAY_SPEED + node.depth * 0.55 + node.phase * 0.25) *
      SWAY_AMP *
      (0.35 + (node.depth / MAX_DEPTH) * 1.15);
    const angle = parentAngle + node.angleOffset * (0.7 + 0.3 * easeGrow) + wind;
    const len = baseLen * node.lenFactor * easeGrow;
    const nx = x + Math.cos(angle) * len;
    const ny = y + Math.sin(angle) * len;

    // Color transitions from deep reef burgundy-terracotta trunk to luminous coral-peach tips
    const frac = node.depth / MAX_DEPTH;
    const r = Math.round(62 + frac * 193);
    const g = Math.round(48 + frac * 98);
    const b = Math.round(62 + frac * 54);
    ctx.strokeStyle = `rgb(${r},${g},${b})`;
    ctx.lineWidth = Math.max(1.3, (1 - frac * 0.82) * 11 * (0.6 + 0.4 * easeGrow));
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(nx, ny);
    ctx.stroke();

    const isGrowingTip = node.children.length === 0 || activeDepth - (node.depth + 1) < 0.25;
    if (isGrowingTip) {
      tips.push({ x: nx, y: ny, aqua: node.aquaTip, pulse: 0.72 + 0.28 * Math.sin(t * 3.4 + node.phase) });
    }
    if (grow > 0.75) {
      for (const child of node.children) {
        drawBranch(child, nx, ny, angle);
      }
    }
  }

  drawBranch(root, rootX, rootY, -Math.PI * 0.5);

  // Additive bioluminescent polyp tips
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const tip of tips) {
    const size = 20 * tip.pulse;
    ctx.drawImage(tip.aqua ? aquaGlow : coralGlow, tip.x - size * 0.5, tip.y - size * 0.5, size, size);
  }
  ctx.restore();

  // Rising bioluminescent plankton motes
  for (const sp of spores) {
    const sx = ((sp.u + Math.sin(t * 0.7 + sp.phase) * 0.03) % 1 + 1) % 1;
    const sy = ((sp.v - t * sp.speedY) % 1 + 1) % 1;
    const alpha = 0.22 + 0.35 * (0.5 + 0.5 * Math.sin(t * 2.6 + sp.phase));
    ctx.fillStyle = sp.aqua
      ? `rgba(108, 232, 198, ${alpha.toFixed(2)})`
      : `rgba(255, 168, 122, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sx * width, sy * height, sp.r, 0, Math.PI * 2);
    ctx.fill();
  }

  growthEl.textContent = `${Math.round(progress * 100)}%`;
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
