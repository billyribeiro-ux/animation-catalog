/**
 * Tesla coil arcs.
 *
 * Pre-renders a laboratory blueprint backdrop and a finely shaded copper-wound secondary
 * coil with a spun aluminum toroid and brass grounding terminals onto an offscreen canvas.
 * Live high-voltage plasma arcs crackle from the toroid to the grounding spheres and out
 * into free air using recursive midpoint-displacement polylines and stacked additive strokes.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAIN_ARCS = 3; // high-energy plasma arcs leaping from toroid to terminals or free air
const CORONA_STREAMERS = 5; // shorter branching corona needles snapping off the toroid rim
const ARC_FPS = 13; // re-seed frequency of the discharge channels in Hz
const JAGGEDNESS = 0.28; // lateral displacement ratio for midpoint subdivision
const SUBDIVISIONS = 5; // recursion depth for jagged electric channels
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const kvReadout = document.querySelector('[data-kv]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;
let scale = 1;
let coilX = 860;
let toroidY = 265;
let baseY = 610;
let toroidRx = 96;
let toroidRy = 29;
let leftNode = { x: 610, y: 390 };
let rightNode = { x: 1110, y: 215 };

// Pre-bake electric plasma halo sprites once (no per-frame radial gradients or shadowBlur).
function makeGlow(size, stops) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  for (const [offset, color] of stops) grad.addColorStop(offset, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

const plasmaGlow = makeGlow(160, [
  [0, 'rgba(218, 248, 255, 0.92)'],
  [0.22, 'rgba(118, 206, 255, 0.56)'],
  [0.54, 'rgba(136, 92, 255, 0.24)'],
  [1, 'rgba(72, 32, 180, 0)'],
]);

const nodeGlow = makeGlow(64, [
  [0, 'rgba(245, 252, 255, 1)'],
  [0.35, 'rgba(128, 224, 255, 0.72)'],
  [0.7, 'rgba(148, 102, 255, 0.22)'],
  [1, 'rgba(100, 40, 220, 0)'],
]);

// Offscreen static laboratory grid + detailed coil apparatus.
const rigCanvas = document.createElement('canvas');
const rigCtx = rigCanvas.getContext('2d');

function seededRand(seedVal) {
  let s = (Math.abs(Math.floor(seedVal)) % 2147483646) + 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function paintStaticRig() {
  rigCanvas.width = Math.max(1, Math.round(width));
  rigCanvas.height = Math.max(1, Math.round(height));
  const g = rigCtx;

  // Deep laboratory slate gradient.
  const bg = g.createRadialGradient(coilX, toroidY, 30 * scale, coilX, toroidY, Math.max(width, height) * 0.85);
  bg.addColorStop(0, '#131b2e');
  bg.addColorStop(0.45, '#0b101b');
  bg.addColorStop(1, '#06090f');
  g.fillStyle = bg;
  g.fillRect(0, 0, width, height);

  // Subtle laboratory engineering grid.
  const step = Math.round(48 * scale);
  g.strokeStyle = 'rgba(116, 172, 225, 0.045)';
  g.lineWidth = 1;
  g.beginPath();
  for (let x = step; x < width; x += step) {
    g.moveTo(x + 0.5, 0);
    g.lineTo(x + 0.5, height);
  }
  for (let y = step; y < height; y += step) {
    g.moveTo(0, y + 0.5);
    g.lineTo(width, y + 0.5);
  }
  g.stroke();

  // Floor perspective line under the test rig.
  const floorY = baseY + 18 * scale;
  const floorGrad = g.createLinearGradient(0, floorY, 0, height);
  floorGrad.addColorStop(0, '#0f1624');
  floorGrad.addColorStop(1, '#06080e');
  g.fillStyle = floorGrad;
  g.fillRect(0, floorY, width, height - floorY);
  g.strokeStyle = 'rgba(130, 194, 240, 0.14)';
  g.beginPath();
  g.moveTo(0, floorY + 0.5);
  g.lineTo(width, floorY + 0.5);
  g.stroke();

  // Grounding collector posts flanking the coil.
  const drawPost = (node) => {
    const postGrad = g.createLinearGradient(node.x - 6 * scale, node.y, node.x + 6 * scale, node.y);
    postGrad.addColorStop(0, '#1b2230');
    postGrad.addColorStop(0.45, '#46546d');
    postGrad.addColorStop(1, '#151b26');
    g.fillStyle = postGrad;
    g.fillRect(node.x - 5 * scale, node.y, 10 * scale, floorY - node.y);

    // Pedestal foot.
    g.fillStyle = '#1b2333';
    g.beginPath();
    g.roundRect(node.x - 22 * scale, floorY - 12 * scale, 44 * scale, 14 * scale, 3 * scale);
    g.fill();

    // Brass collector sphere at top of post.
    const r = 15 * scale;
    const sphere = g.createRadialGradient(node.x - r * 0.35, node.y - r * 0.35, r * 0.1, node.x, node.y, r);
    sphere.addColorStop(0, '#f4e0b8');
    sphere.addColorStop(0.42, '#b98c4d');
    sphere.addColorStop(0.85, '#593e1e');
    sphere.addColorStop(1, '#2a1d0f');
    g.fillStyle = sphere;
    g.beginPath();
    g.arc(node.x, node.y, r, 0, Math.PI * 2);
    g.fill();
  };
  drawPost(leftNode);
  drawPost(rightNode);

  // Heavy insulated base box.
  const boxW = 216 * scale;
  const boxH = 56 * scale;
  const boxGrad = g.createLinearGradient(coilX - boxW * 0.5, baseY - boxH, coilX + boxW * 0.5, baseY);
  boxGrad.addColorStop(0, '#1a2232');
  boxGrad.addColorStop(0.5, '#253146');
  boxGrad.addColorStop(1, '#121824');
  g.fillStyle = boxGrad;
  g.beginPath();
  g.roundRect(coilX - boxW * 0.5, baseY - boxH + 18 * scale, boxW, boxH, 6 * scale);
  g.fill();
  g.strokeStyle = 'rgba(130, 190, 240, 0.22)';
  g.lineWidth = 1.2;
  g.stroke();

  // Status indicator lamp on base front panel.
  g.fillStyle = '#6ce8ff';
  g.beginPath();
  g.arc(coilX - boxW * 0.34, baseY - boxH * 0.2, 4 * scale, 0, Math.PI * 2);
  g.fill();

  // Copper secondary cylinder.
  const colW = 72 * scale;
  const colTop = toroidY + toroidRy * 0.72;
  const colBot = baseY - boxH + 18 * scale;
  const copper = g.createLinearGradient(coilX - colW * 0.5, 0, coilX + colW * 0.5, 0);
  copper.addColorStop(0, '#4a2312');
  copper.addColorStop(0.24, '#b86333');
  copper.addColorStop(0.42, '#e89d68');
  copper.addColorStop(0.68, '#934822');
  copper.addColorStop(1, '#36170a');
  g.fillStyle = copper;
  g.fillRect(coilX - colW * 0.5, colTop, colW, colBot - colTop);

  // Fine horizontal winding grooves along the secondary coil.
  g.strokeStyle = 'rgba(26, 10, 4, 0.32)';
  g.lineWidth = 1;
  g.beginPath();
  for (let y = colTop + 3; y < colBot; y += Math.max(2.5, 3.2 * scale)) {
    g.moveTo(coilX - colW * 0.5, y);
    g.lineTo(coilX + colW * 0.5, y);
  }
  g.stroke();

  // Helical heavy-gauge primary copper tubing rings at the base.
  for (let ring = 0; ring < 5; ring++) {
    const ry = colBot - (14 + ring * 14) * scale;
    const rw = (58 + (4 - ring) * 8) * scale;
    const rh = 13 * scale;
    g.strokeStyle = '#c87744';
    g.lineWidth = 4.2 * scale;
    g.beginPath();
    g.ellipse(coilX, ry, rw, rh, 0, 0.08 * Math.PI, 0.92 * Math.PI);
    g.stroke();
    g.strokeStyle = 'rgba(255, 224, 190, 0.55)';
    g.lineWidth = 1.2 * scale;
    g.beginPath();
    g.ellipse(coilX, ry - 1 * scale, rw * 0.98, rh * 0.9, 0, 0.16 * Math.PI, 0.84 * Math.PI);
    g.stroke();
  }

  // Spun aluminum toroid top-load.
  const metal = g.createLinearGradient(coilX - toroidRx, toroidY - toroidRy, coilX + toroidRx, toroidY + toroidRy);
  metal.addColorStop(0, '#5a687d');
  metal.addColorStop(0.24, '#d9e7f7');
  metal.addColorStop(0.45, '#ffffff');
  metal.addColorStop(0.68, '#7a8da8');
  metal.addColorStop(1, '#313d4f');
  g.fillStyle = metal;
  g.beginPath();
  g.ellipse(coilX, toroidY, toroidRx, toroidRy, 0, 0, Math.PI * 2);
  g.fill();

  // Inner concave dish of the toroid.
  const dish = g.createRadialGradient(coilX, toroidY - 4 * scale, 2, coilX, toroidY, toroidRx * 0.52);
  dish.addColorStop(0, '#2a3444');
  dish.addColorStop(0.7, '#586980');
  dish.addColorStop(1, '#a9bdd4');
  g.fillStyle = dish;
  g.beginPath();
  g.ellipse(coilX, toroidY - 3 * scale, toroidRx * 0.44, toroidRy * 0.36, 0, 0, Math.PI * 2);
  g.fill();
}

function buildBoltPath(x1, y1, x2, y2, depth, disp, rng) {
  let pts = [{ x: x1, y: y1 }, { x: x2, y: y2 }];
  let offset = disp;
  for (let d = 0; d < depth; d++) {
    const next = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const mx = (a.x + b.x) * 0.5;
      const my = (a.y + b.y) * 0.5;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const jitter = (rng() - 0.5) * 2 * offset;
      next.push({ x: mx + nx * jitter, y: my + ny * jitter });
      next.push(b);
    }
    pts = next;
    offset *= 0.54;
  }
  return pts;
}

function strokePlasma(pts, widthScale, alpha) {
  if (pts.length < 2) return;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const drawPoly = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
  };

  // Outer violet plasma corona.
  ctx.strokeStyle = `rgba(138, 92, 255, ${0.24 * alpha})`;
  ctx.lineWidth = 11 * widthScale * scale;
  drawPoly();

  // Mid electric cyan ionized jacket.
  ctx.strokeStyle = `rgba(98, 218, 255, ${0.62 * alpha})`;
  ctx.lineWidth = 4.2 * widthScale * scale;
  drawPoly();

  // White-hot arc core.
  ctx.strokeStyle = `rgba(245, 252, 255, ${0.98 * alpha})`;
  ctx.lineWidth = 1.6 * widthScale * scale;
  drawPoly();
}

function drawArcWithBranches(x1, y1, x2, y2, widthScale, rng, branchCount) {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  const main = buildBoltPath(x1, y1, x2, y2, SUBDIVISIONS, dist * JAGGEDNESS, rng);
  strokePlasma(main, widthScale, 1);

  for (let b = 0; b < branchCount; b++) {
    const idx = Math.max(2, Math.min(main.length - 3, Math.floor((0.22 + rng() * 0.56) * main.length)));
    const origin = main[idx];
    const baseAngle = Math.atan2(y2 - y1, x2 - x1);
    const forkAngle = baseAngle + (rng() < 0.5 ? -1 : 1) * (0.32 + rng() * 0.72);
    const forkLen = dist * (0.22 + rng() * 0.34);
    const fx = origin.x + Math.cos(forkAngle) * forkLen;
    const fy = origin.y + Math.sin(forkAngle) * forkLen;
    const fork = buildBoltPath(origin.x, origin.y, fx, fy, Math.max(3, SUBDIVISIONS - 1), forkLen * 0.28, rng);
    strokePlasma(fork, widthScale * 0.54, 0.78);
  }
}

function render(nowSec) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.drawImage(rigCanvas, 0, 0, width, height);

  const tick = Math.floor(nowSec * ARC_FPS);
  const rng = seededRand(tick * 7919 + 131);
  const pulse = 0.78 + 0.22 * Math.sin(nowSec * 42) + 0.12 * rng();

  if (kvReadout) {
    const kv = Math.round(412 + rng() * 34);
    kvReadout.textContent = `${kv} kV`;
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Pulsing electric aura around the aluminum toroid.
  const auraW = 460 * scale * (0.94 + pulse * 0.14);
  const auraH = 320 * scale * (0.94 + pulse * 0.14);
  ctx.globalAlpha = 0.52 * pulse;
  ctx.drawImage(plasmaGlow, coilX - auraW * 0.5, toroidY - auraH * 0.52, auraW, auraH);
  ctx.globalAlpha = 1;

  // Primary arc 1: Toroid left rim -> left grounding collector sphere.
  const startL = { x: coilX - toroidRx * 0.96, y: toroidY + (rng() - 0.5) * 14 * scale };
  drawArcWithBranches(startL.x, startL.y, leftNode.x, leftNode.y, 1.05, rng, 3);
  ctx.drawImage(nodeGlow, leftNode.x - 42 * scale, leftNode.y - 42 * scale, 84 * scale, 84 * scale);

  // Primary arc 2: Toroid right rim -> right grounding collector sphere.
  const startR = { x: coilX + toroidRx * 0.96, y: toroidY + (rng() - 0.5) * 14 * scale };
  drawArcWithBranches(startR.x, startR.y, rightNode.x, rightNode.y, 1.0, rng, 3);
  ctx.drawImage(nodeGlow, rightNode.x - 42 * scale, rightNode.y - 42 * scale, 84 * scale, 84 * scale);

  // Primary arc 3+: High-voltage free-air streamer whipping upward/outward into space.
  for (let i = 2; i < MAIN_ARCS; i++) {
    const sweepAngle = -Math.PI * 0.5 + Math.sin(nowSec * 2.1 + i * 2.4) * 0.85 + (rng() - 0.5) * 0.35;
    const sx = coilX + Math.cos(sweepAngle) * toroidRx * 0.85;
    const sy = toroidY + Math.sin(sweepAngle) * toroidRy * 0.9;
    const reach = (165 + rng() * 115) * scale;
    const ex = sx + Math.cos(sweepAngle) * reach;
    const ey = sy + Math.sin(sweepAngle) * reach;
    drawArcWithBranches(sx, sy, ex, ey, 0.92, rng, 4);
  }

  // Secondary corona needles cracking around the toroid circumference.
  for (let i = 0; i < CORONA_STREAMERS; i++) {
    const a = -Math.PI + rng() * Math.PI * 1.45;
    const sx = coilX + Math.cos(a) * toroidRx * 0.92;
    const sy = toroidY + Math.sin(a) * toroidRy * 0.92;
    const reach = (68 + rng() * 96) * scale;
    const ex = sx + Math.cos(a + (rng() - 0.5) * 0.4) * reach;
    const ey = sy + Math.sin(a + (rng() - 0.5) * 0.4) * reach;
    drawArcWithBranches(sx, sy, ex, ey, 0.56, rng, 2);
  }

  // Hot plasma breakout flares on the toroid rims.
  ctx.drawImage(nodeGlow, startL.x - 36 * scale, startL.y - 36 * scale, 72 * scale, 72 * scale);
  ctx.drawImage(nodeGlow, startR.x - 36 * scale, startR.y - 36 * scale, 72 * scale, 72 * scale);

  ctx.restore();
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const wide = width >= 900;
  scale = Math.max(0.66, Math.min(1.22, Math.min(width / 1280, height / 720)));
  coilX = wide ? width * 0.69 : width * 0.5;
  baseY = height * 0.84;
  toroidY = baseY - 335 * scale;
  toroidRx = 98 * scale;
  toroidRy = 29 * scale;
  leftNode = { x: coilX - 245 * scale, y: toroidY + 125 * scale };
  rightNode = { x: Math.min(width - 44 * scale, coilX + 235 * scale), y: toroidY - 58 * scale };

  paintStaticRig();
  render(performance.now() / 1000);
}

new ResizeObserver(layout).observe(hero);
layout();

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
