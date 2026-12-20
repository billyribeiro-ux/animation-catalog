/**
 * Ishihara plate with a hidden numeral, driven by a dragged dial.
 *
 * The plate is built the way the real test is: for each of three lightness tiers,
 * the numeral's warm shades and the field's cool shades sit on the same
 * deuteranopia confusion line, so under the deuteranopia projection every shade in
 * a tier lands on one shared khaki. Dragging anywhere on the plate turns the dial
 * and blends every dot toward that khaki, so the figure melts into the field
 * exactly as the deficiency deepens — never by moving a dot.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DRAG_RANGE = 320; // px of leftward drag that walks trichromacy → deuteranopia
const DOT_TARGET = 2600; // dots packed into the plate
const GLYPH_HEIGHT = 0.6; // numeral cap height, as a share of the plate diameter
const GLYPH_WIDTH = 0.78; // widest the numeral block may run, share of the diameter
const CONDENSE = 0.8; // horizontal squeeze on the numeral glyphs
const SEED = 11; // dot layout seed
const TIER_WEIGHTS = [0.3, 0.4, 0.3]; // dark / mid / light shade mix
// Deuteranopia composite (Viénot), applied to sRGB 0..1. Rank 2: one null direction.
const VISION_NAMES = [
  [0.18, 'Normal trichromacy'],
  [0.55, 'Anomalous trichromacy'],
  [0.85, 'Marked deuteranomaly'],
  [1.01, 'Deuteranopia'],
];
// Per tier: warm shades (the numeral), cool shades (the field), and the shared
// khaki (0–255) every shade in the tier projects onto under deuteranopia.
const TIERS = [
  {
    warm: ['#df2725', '#bf3524', '#9f4223'],
    cool: ['#605c21', '#406a20', '#217720'],
    blind: [107, 91, 35],
  },
  {
    warm: ['#df532f', '#bf602e', '#a06d2d'],
    cool: ['#807b2c', '#60882b', '#40952a'],
    blind: [143, 120, 46],
  },
  {
    warm: ['#df7f3c', '#bf8c3b'],
    cool: ['#80a639', '#60b438', '#40c137'],
    blind: [177, 150, 61],
  },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const needle = document.querySelector('[data-needle]');
const visionEl = document.querySelector('[data-vision]');
const pctEl = document.querySelector('[data-pct]');

const hexToRgb = (hex) => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];

let W = 1;
let H = 1;
let CX = 0;
let CY = 0;
let R = 40;
let dots = [];
let mask = null;
let maskSize = 0;
let maskSS = 2;
let p = 0; // 0 = full trichromacy, 1 = deuteranopia

function buildMask() {
  const size = Math.max(16, Math.round(2 * R));
  maskSS = size > 700 ? 1 : 2;
  const g = document.createElement('canvas');
  g.width = size * maskSS;
  g.height = size * maskSS;
  const gc = g.getContext('2d', { willReadFrequently: true });
  gc.setTransform(maskSS, 0, 0, maskSS, 0, 0);
  gc.translate(size / 2, size / 2);
  gc.scale(CONDENSE, 1);
  gc.textAlign = 'center';
  gc.textBaseline = 'alphabetic';
  const font = (fs) => `900 ${fs}px "Mona Sans Var", "Inter Var", sans-serif`;
  let fs = (GLYPH_HEIGHT * 2 * R) / 0.72;
  gc.font = font(fs);
  const probe = gc.measureText('74');
  const cap = probe.actualBoundingBoxAscent || fs * 0.72;
  fs *= (GLYPH_HEIGHT * 2 * R) / cap;
  gc.font = font(fs);
  const w0 = gc.measureText('74').width;
  if (w0 > GLYPH_WIDTH * 2 * R) fs *= (GLYPH_WIDTH * 2 * R) / w0;
  gc.font = font(fs);
  const cap2 = gc.measureText('74').actualBoundingBoxAscent;
  gc.fillText('74', 0, cap2 / 2);
  mask = gc.getImageData(0, 0, g.width, g.height).data;
  maskSize = g.width;
}

function inNumeral(dx, dy) {
  const px = Math.round((dx + R) * maskSS);
  const py = Math.round((dy + R) * maskSS);
  if (px < 0 || py < 0 || px >= maskSize || py >= maskSize) return false;
  return mask[(py * maskSize + px) * 4 + 3] > 110;
}

function buildDots() {
  dots = [];
  let s = SEED;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const tier = () => {
    const u = rand();
    return u < TIER_WEIGHTS[0] ? 0 : u < TIER_WEIGHTS[0] + TIER_WEIGHTS[1] ? 1 : 2;
  };
  const CELL = 18;
  const grid = new Map();
  const key = (ix, iy) => ix + ',' + iy;
  let tries = 0;
  while (dots.length < DOT_TARGET && tries < 90000) {
    tries++;
    const f = dots.length / DOT_TARGET;
    const rMax = R * 0.048 * (1 - f) + R * 0.01 * f;
    const rMin = R * 0.015 * (1 - f) + R * 0.006 * f;
    const r = rMin + (rMax - rMin) * rand() * rand();
    const a = rand() * Math.PI * 2;
    const rr = Math.sqrt(rand()) * Math.max(0, R - r - 2);
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    const gx = Math.floor(x / CELL);
    const gy = Math.floor(y / CELL);
    let ok = true;
    for (let ix = gx - 1; ix <= gx + 1 && ok; ix++) {
      for (let iy = gy - 1; iy <= gy + 1 && ok; iy++) {
        const cell = grid.get(key(ix, iy));
        if (!cell) continue;
        for (const d of cell) {
          const ddx = d.x - x;
          const ddy = d.y - y;
          const gap = d.r + r + 0.7;
          if (ddx * ddx + ddy * ddy < gap * gap) {
            ok = false;
            break;
          }
        }
      }
    }
    if (!ok) continue;
    const t = tier();
    const list = inNumeral(x, y) ? TIERS[t].warm : TIERS[t].cool;
    const c = hexToRgb(list[Math.floor(rand() * list.length)]);
    const dot = { x, y, r, c, t: TIERS[t].blind.slice() };
    dots.push(dot);
    const k = key(gx, gy);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(dot);
  }
}

function visionName() {
  for (const [limit, name] of VISION_NAMES) if (p < limit) return name;
  return VISION_NAMES[VISION_NAMES.length - 1][1];
}

function render() {
  ctx.clearRect(0, 0, W, H);
  // soft printed-plate shadow, then the plate disc, then the dots
  const shadow = ctx.createRadialGradient(CX, CY + 6, R * 0.85, CX, CY + 6, R + 26);
  shadow.addColorStop(0, 'rgba(74,58,32,0.12)');
  shadow.addColorStop(1, 'rgba(74,58,32,0)');
  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.arc(CX, CY + 6, R + 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(CX, CY, R, 0, Math.PI * 2);
  ctx.fillStyle = '#eae0c3';
  ctx.fill();
  const k = p;
  for (const d of dots) {
    const cr = Math.round(d.c[0] + (d.t[0] - d.c[0]) * k);
    const cg = Math.round(d.c[1] + (d.t[1] - d.c[1]) * k);
    const cb = Math.round(d.c[2] + (d.t[2] - d.c[2]) * k);
    ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
    ctx.beginPath();
    ctx.arc(CX + d.x, CY + d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(CX, CY, R - 1, 0, Math.PI * 2);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(46,36,22,0.4)';
  ctx.stroke();
  needle.setAttribute('transform', `rotate(${(-120 + 240 * p).toFixed(2)} 84 84)`);
  pctEl.textContent = Math.round(p * 100) + '%';
  visionEl.textContent = visionName();
}

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const compact = W < 561;
  CX = W * (compact ? 0.6 : 0.5);
  CY = H * 0.5;
  R = Math.max(40, Math.min(W * 0.285, H * 0.415));
  buildMask();
  buildDots();
  render();
}

// Dragging anywhere on the plate turns the dial: the value is read straight off the
// pointer, so the melt is always exactly where the drag is, live while it moves.
let dragging = false;
let pressX = 0;
let pressP = 0;
let pending = false;
function schedule() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => {
    pending = false;
    render();
  });
}
function onDown(x) {
  dragging = true;
  pressX = x;
  pressP = p;
  schedule();
}
function onMove(x) {
  if (!dragging) return;
  p = Math.max(0, Math.min(1, pressP + (pressX - x) / DRAG_RANGE));
  schedule();
}
function onUp() {
  dragging = false;
}

stage.addEventListener('pointerdown', (e) => onDown(e.clientX));
window.addEventListener('pointermove', (e) => onMove(e.clientX));
window.addEventListener('pointerup', onUp);
window.addEventListener('pointercancel', onUp);
stage.addEventListener('mousedown', (e) => {
  if (!dragging) onDown(e.clientX);
});
window.addEventListener('mousemove', (e) => onMove(e.clientX));
window.addEventListener('mouseup', onUp);

layout();
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(layout);
}
window.addEventListener('resize', layout);
