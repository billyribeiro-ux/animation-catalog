/**
 * Procedural fractal lightning bolts with midpoint displacement, secondary branches and
 * luminous afterglow. Staggered strike cycles keep active arcs visible across every beat.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STRIKE_PERIOD = 1.45; // seconds per bolt lifecycle
const SUBDIVISIONS = 6; // fractal midpoint displacement depth
const JAG_AMOUNT = 0.26; // lateral displacement ratio
const BRANCH_CHANCE = 0.34; // probability a segment spawns a secondary fork
const CORE_COLOR = '#f4f9ff'; // inner plasma core
const GLOW_COLOR = '#6fa8ff'; // outer atmospheric corona
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let boltCache = new Map();

// Pre-rendered soft radial glow sprite for cloud illumination (no hard circle edge).
const cloudGlow = document.createElement('canvas');
cloudGlow.width = 128;
cloudGlow.height = 128;
const cgCtx = cloudGlow.getContext('2d');
const cg = cgCtx.createRadialGradient(64, 64, 0, 64, 64, 64);
cg.addColorStop(0, 'rgba(130, 184, 255, 0.55)');
cg.addColorStop(0.4, 'rgba(90, 148, 255, 0.2)');
cg.addColorStop(1, 'rgba(90, 148, 255, 0)');
cgCtx.fillStyle = cg;
cgCtx.fillRect(0, 0, 128, 128);

function seededRand(seed) {
  let s = (seed * 9301 + 49297) % 233280;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function buildBolt(seed) {
  const rand = seededRand(seed);
  const startX = width * (0.42 + rand() * 0.46);
  const startY = -10;
  const endX = width * (0.32 + rand() * 0.56);
  const endY = height * (0.78 + rand() * 0.24);

  let pts = [
    [startX, startY],
    [endX, endY],
  ];
  let disp = Math.hypot(endX - startX, endY - startY) * JAG_AMOUNT;

  for (let iter = 0; iter < SUBDIVISIONS; iter++) {
    const next = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const mx = (a[0] + b[0]) * 0.5 + (rand() - 0.5) * disp;
      const my = (a[1] + b[1]) * 0.5 + (rand() - 0.5) * disp * 0.35;
      next.push([mx, my], b);
    }
    pts = next;
    disp *= 0.54;
  }

  // Secondary branches forking off the main trunk.
  const branches = [];
  for (let i = 6; i < pts.length - 8; i += 4) {
    if (rand() > BRANCH_CHANCE) continue;
    const origin = pts[i];
    const dir = rand() < 0.5 ? -1 : 1;
    const len = height * (0.14 + rand() * 0.22);
    const angle = Math.PI * 0.5 + dir * (0.35 + rand() * 0.55);
    const end = [origin[0] + Math.cos(angle) * len, origin[1] + Math.sin(angle) * len];
    let bPts = [origin, end];
    let bDisp = len * 0.24;
    for (let k = 0; k < 4; k++) {
      const next = [bPts[0]];
      for (let j = 0; j < bPts.length - 1; j++) {
        const a = bPts[j];
        const b = bPts[j + 1];
        next.push([(a[0] + b[0]) * 0.5 + (rand() - 0.5) * bDisp, (a[1] + b[1]) * 0.5 + (rand() - 0.5) * bDisp * 0.4], b);
      }
      bPts = next;
      bDisp *= 0.55;
    }
    branches.push(bPts);
  }

  return { pts, branches, flashX: startX, flashY: height * 0.16 };
}

function getBolt(index) {
  if (!boltCache.has(index)) {
    if (boltCache.size > 8) boltCache.clear();
    boltCache.set(index, buildBolt(index + 17));
  }
  return boltCache.get(index);
}

function strokePath(pts, count) {
  if (count < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < count; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
}

function drawBolt(bolt, phase) {
  // Active strike rises quickly, flickers, then decays over a long afterglow (>= 0.9s).
  const grow = Math.min(1, phase / 0.14);
  const flicker = phase < 0.35 ? 0.78 + 0.22 * Math.sin(phase * 70) : 1;
  const alpha = Math.max(0, (1 - Math.pow(phase, 0.72)) * flicker);
  if (alpha <= 0.01) return;

  const mainCount = Math.max(2, Math.floor(bolt.pts.length * grow));

  // Soft feathered cloud illumination glow.
  ctx.save();
  ctx.globalAlpha = alpha * 0.45;
  const glowR = Math.min(width, height) * 0.65;
  ctx.drawImage(cloudGlow, bolt.flashX - glowR, bolt.flashY - glowR, glowR * 2, glowR * 2);
  ctx.restore();

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Wide atmospheric halo.
  ctx.strokeStyle = GLOW_COLOR;
  ctx.globalAlpha = alpha * 0.22;
  ctx.lineWidth = 14;
  strokePath(bolt.pts, mainCount);

  // Mid corona.
  ctx.globalAlpha = alpha * 0.52;
  ctx.lineWidth = 5;
  strokePath(bolt.pts, mainCount);

  // Bright plasma core.
  ctx.strokeStyle = CORE_COLOR;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1.8;
  strokePath(bolt.pts, mainCount);

  // Secondary branches.
  if (grow > 0.35) {
    const bGrow = Math.min(1, (grow - 0.35) / 0.65);
    for (let i = 0; i < bolt.branches.length; i++) {
      const b = bolt.branches[i];
      const bCount = Math.max(2, Math.floor(b.length * bGrow));
      ctx.strokeStyle = GLOW_COLOR;
      ctx.globalAlpha = alpha * 0.38;
      ctx.lineWidth = 3.5;
      strokePath(b, bCount);

      ctx.strokeStyle = CORE_COLOR;
      ctx.globalAlpha = alpha * 0.85;
      ctx.lineWidth = 1.1;
      strokePath(b, bCount);
    }
  }
  ctx.restore();
}

function resize() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  boltCache.clear();
}

function render(now) {
  ctx.fillStyle = '#05070d';
  ctx.fillRect(0, 0, width, height);

  // Two staggered strike channels so the sky always carries a live bolt or afterglow.
  const t1 = now + 0.12;
  const idx1 = Math.floor(t1 / STRIKE_PERIOD);
  const phase1 = (t1 % STRIKE_PERIOD) / STRIKE_PERIOD;
  drawBolt(getBolt(idx1 * 2), phase1);

  const t2 = now + STRIKE_PERIOD * 0.52;
  const idx2 = Math.floor(t2 / STRIKE_PERIOD);
  const phase2 = (t2 % STRIKE_PERIOD) / STRIKE_PERIOD;
  drawBolt(getBolt(idx2 * 2 + 1), phase2);
}

new ResizeObserver(resize).observe(hero);
resize();
render(0);

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
