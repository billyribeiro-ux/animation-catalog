/**
 * Fractal tree wind sway: a recursive branching ink tree bends gracefully in layered
 * procedural wind with depth-tapered stroke weights, delicate blossom tips, and drifting petals.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MAX_DEPTH = 9; // recursive branching generations
const BASE_SPREAD = 0.42; // nominal fork half-angle in radians
const LENGTH_DECAY = 0.75; // child branch length ratio
const TRUNK_WIDTH = 15; // base trunk stroke width in CSS pixels
const WIND_STRENGTH = 0.14; // angular bend multiplier per generation
const WIND_SPEED = 1.65; // primary procedural gust frequency (rad/s)
const PETAL_COUNT = 34; // drifting fallen blossoms carried across the scene
const PAPER_BG = '#f6f1ea';
const INK_COLOR = '#241f1c';
const BLOSSOM_COLORS = ['#dc5b4e', '#e98479', '#f3b2a7'];
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const windEl = document.querySelector('[data-wind]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1280;
let height = 720;

// Precompute deterministic organic variations per branch node so the tree never jitters.
let seed = 3307;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const NODE_COUNT = 1 << (MAX_DEPTH + 1);
const nodeLenJitter = new Float32Array(NODE_COUNT);
const nodeAngJitter = new Float32Array(NODE_COUNT);
const nodeBlossomColor = new Uint8Array(NODE_COUNT);
for (let i = 0; i < NODE_COUNT; i++) {
  nodeLenJitter[i] = 0.88 + rand() * 0.24;
  nodeAngJitter[i] = (rand() - 0.5) * 0.22;
  nodeBlossomColor[i] = Math.floor(rand() * BLOSSOM_COLORS.length);
}

const petals = [];
for (let i = 0; i < PETAL_COUNT; i++) {
  petals.push({
    x0: 0.45 + rand() * 0.55,
    y0: 0.12 + rand() * 0.72,
    speedX: 0.045 + rand() * 0.055,
    speedY: 0.018 + rand() * 0.025,
    phase: rand() * Math.PI * 2,
    size: 2.6 + rand() * 3.4,
    spin: (rand() - 0.5) * 3.5,
    color: BLOSSOM_COLORS[i % BLOSSOM_COLORS.length],
  });
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function windAt(now, depth) {
  const lag = depth * 0.38;
  const gust =
    Math.sin(now * WIND_SPEED - lag) * 0.65 +
    Math.sin(now * WIND_SPEED * 1.9 - lag * 1.3 + 1.1) * 0.35 +
    0.22;
  return gust * WIND_STRENGTH * (0.28 + (depth / MAX_DEPTH) * 1.15);
}

function drawBranch(x, y, len, angle, depth, nodeId, now) {
  const bend = windAt(now, depth);
  const a = angle + bend;
  const x2 = x + Math.cos(a) * len;
  const y2 = y + Math.sin(a) * len;

  const progress = depth / MAX_DEPTH;
  const strokeW = Math.max(0.75, TRUNK_WIDTH * Math.pow(1 - progress * 0.88, 1.9));
  ctx.lineWidth = strokeW;
  ctx.strokeStyle = depth >= MAX_DEPTH - 1 ? '#4a3d38' : INK_COLOR;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  if (depth >= MAX_DEPTH) {
    // Blossom cluster at terminal twig tips.
    const r = 2.4 + (nodeId % 3) * 1.15;
    ctx.fillStyle = BLOSSOM_COLORS[nodeBlossomColor[nodeId]];
    ctx.beginPath();
    ctx.arc(x2, y2, r, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // Also sprinkle subtle mid-canopy blossoms on penultimate twigs for fullness.
  if (depth === MAX_DEPTH - 1 && nodeId % 3 === 0) {
    ctx.fillStyle = BLOSSOM_COLORS[nodeBlossomColor[nodeId]];
    ctx.beginPath();
    ctx.arc(x2, y2, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const leftId = nodeId * 2;
  const rightId = leftId + 1;
  const nextLen = len * LENGTH_DECAY;
  const spread = BASE_SPREAD * (0.94 + progress * 0.18);

  drawBranch(x2, y2, nextLen * nodeLenJitter[leftId], a - spread + nodeAngJitter[leftId], depth + 1, leftId, now);
  drawBranch(x2, y2, nextLen * nodeLenJitter[rightId], a + spread + nodeAngJitter[rightId], depth + 1, rightId, now);
}

function drawPetals(now) {
  for (let i = 0; i < petals.length; i++) {
    const p = petals[i];
    const px = ((p.x0 + now * p.speedX) % 1.12 - 0.06) * width;
    const py = ((p.y0 + now * p.speedY + Math.sin(now * 1.8 + p.phase) * 0.03) % 1.05) * height;
    const rot = p.phase + now * p.spin;

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.fillStyle = p.color;
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.size, p.size * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function render(now) {
  ctx.fillStyle = PAPER_BG;
  ctx.fillRect(0, 0, width, height);

  // Soft warm rising sun disc behind the canopy for editorial depth.
  const sunX = width >= 900 ? width * 0.67 : width * 0.56;
  const sunY = height * 0.44;
  const sunR = Math.min(width, height) * 0.26;
  ctx.fillStyle = 'rgba(232, 168, 148, 0.18)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();

  // Subtle horizon ink wash line near the base.
  const groundY = height * 0.92;
  ctx.strokeStyle = 'rgba(36, 31, 28, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(width * 0.42, groundY);
  ctx.lineTo(width * 0.94, groundY);
  ctx.stroke();

  ctx.lineCap = 'round';
  const rootX = width >= 900 ? width * 0.66 : width * 0.55;
  const trunkLen = Math.min(height * 0.24, width * 0.18);
  drawBranch(rootX, groundY, trunkLen, -Math.PI / 2 - 0.04, 0, 1, now);
  drawPetals(now);

  const gustKnots = Math.abs(Math.sin(now * WIND_SPEED) * 8.4 + Math.sin(now * WIND_SPEED * 1.9 + 1.1) * 4.1 + 5.2);
  windEl.textContent = `${gustKnots.toFixed(1)} kt`;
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
