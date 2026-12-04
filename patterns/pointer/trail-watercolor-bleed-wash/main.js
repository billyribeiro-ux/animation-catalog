/**
 * Watercolour bleed trail: the pointer deposits soft blooms of pigment along its stroke.
 * Each bloom keeps bleeding while it is wet — small translucent stamps of a radial
 * gradient laid down in multiply mode, growing outward with the pigment pooling darker at
 * the rim — then dries and stays on the sheet. The brush works one colour at a time and
 * picks the next pigment after a stretch of travel, so a long walk leaves a banded wash.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STAMP_DISTANCE = 56; // px of pointer travel between blooms
const BLOOM_RADIUS = [40, 92]; // px range of a full-grown bloom
const WET_TIME = [1.5, 2.3]; // seconds a bloom keeps bleeding
const STAMP_GAP = 0.09; // seconds between stamps of one bloom
const STAMP_ALPHA = 0.08; // ink per stamp; overlapping stamps pool the pigment
const STROKE_LENGTH = 300; // px of travel before the brush picks the next pigment
const PAPER = '#f4eee0'; // the colour of the cold-press sheet
const PALETTE = ['#b34a44', '#c68a2f', '#7a8f5a', '#48608e', '#8a4a70'];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-sheet]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let width = 1;
let height = 1;

const hexToRgb = (hex) => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];

// One unit-radius gradient per pigment: clear centre, pooled rim, soft edge. Drawn through
// a translate + scale so every stamp of the bloom reuses the same gradient at any size.
const gradients = new Map();
function gradientFor(hex) {
  if (!gradients.has(hex)) {
    const [r, g, b] = hexToRgb(hex);
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`);
    grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, 0.5)`);
    grad.addColorStop(0.72, `rgba(${r}, ${g}, ${b}, 1)`);
    grad.addColorStop(0.9, `rgba(${r}, ${g}, ${b}, 0.6)`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    gradients.set(hex, grad);
  }
  return gradients.get(hex);
}

function paintPaper() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, width, height);
}

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  paintPaper();
  blooms.length = 0;
}
new ResizeObserver(resize).observe(stage);

const rand = (min, max) => min + Math.random() * (max - min);
const blooms = [];
let last = null;
let travelled = 0;
let strokeUsed = 0;
let pigment = 0;
let lastFrameMs = performance.now();

function plantBloom(x, y) {
  blooms.push({
    x: x + rand(-14, 14),
    y: y + rand(-14, 14),
    r: rand(BLOOM_RADIUS[0], BLOOM_RADIUS[1]),
    color: PALETTE[pigment % PALETTE.length],
    born: performance.now() / 1000,
    wet: rand(WET_TIME[0], WET_TIME[1]),
    nextAt: performance.now() / 1000,
  });
  if (blooms.length > 80) blooms[0].born -= blooms[0].wet; // force the oldest to finish
}

function stamp(bloom, progress) {
  const r = bloom.r * (1 - Math.pow(1 - progress, 2.2));
  if (r < 2) return;
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.translate(bloom.x + rand(-3, 3), bloom.y + rand(-3, 3));
  ctx.scale(r, r);
  ctx.globalAlpha = STAMP_ALPHA * (1 - progress * 0.35);
  ctx.fillStyle = gradientFor(bloom.color);
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

window.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  if (last) {
    const leg = Math.hypot(x - last.x, y - last.y);
    travelled += leg;
    strokeUsed += leg;
  }
  last = { x, y };
  if (strokeUsed >= STROKE_LENGTH) {
    strokeUsed = 0;
    pigment += 1;
  }
  if (travelled >= STAMP_DISTANCE) {
    travelled = 0;
    plantBloom(x, y);
  }
});

function frame(nowMs) {
  const now = nowMs / 1000;
  for (let i = blooms.length - 1; i >= 0; i--) {
    const bloom = blooms[i];
    const age = now - bloom.born;
    if (age >= bloom.wet) {
      blooms.splice(i, 1);
      continue;
    }
    while (bloom.nextAt <= now && bloom.nextAt - bloom.born < bloom.wet) {
      stamp(bloom, (bloom.nextAt - bloom.born) / bloom.wet);
      bloom.nextAt += STAMP_GAP;
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
