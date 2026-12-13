/**
 * Papercut lightbox depth.
 *
 * Six cut-paper sheets sit in a backlit box. Scroll first slides the stack apart while every
 * layer's letter aperture stays in register — the headline reads as one continuous cut through
 * six depths — then the sheets drift, rotate and fall out of register until the headline breaks
 * into noise. Each layer is painted into its own offscreen buffer (sheet colour, lit cut edge,
 * letter hole punched out) and composited back to front, so the tunnel of light is honest.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DEPTHS = 6;          // paper layers in the stack
const FAN_GAP = 24;        // px per depth while the apertures stay aligned
const BASE_GAP = 26;       // px the frontmost sheet moves before the fan begins
const SCATTER = 150;       // px the sheets drift when they misalign
const HOLE_SCATTER = 110;  // px the apertures drift out of register
const TRACK_VH = 520;      // scroll track height in viewport heights
const TOP_WORD = 'PAPER';
const BOTTOM_WORD = 'LIGHT';
const FAN_DIR = { x: 0.8, y: 0.6 };
const SCATTER_DIRS = [[0.9, -0.35], [-0.8, -0.6], [0.55, 0.85], [-0.6, 0.75], [1, 0.3], [-0.35, -0.95]];
const HOLE_DIRS = [[-1, -0.2], [0.85, -0.5], [-0.7, 0.5], [0.9, 0.45], [-0.9, 0.15], [0.4, -0.9]];
const ROTS = [2.6, -3.4, 3.0, -2.2, 3.8, -3.0]; // degrees at full noise, one per layer
// -----------------------------------------------------------------------------------------------

const hero = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const statusOut = document.querySelector('[data-status]');

let W = 2, H = 2;
const A = { x: 0, y: 0, w: 0, h: 0 };
let bufs = [], bctxs = [], sheetFills = [];
let headFont = '', y1 = 0, y2 = 0, hx = 0;
let roomGrad = null, frameGrad = null;
let lastP = -1, lastStatus = '';

function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (shift) => Math.round(((pa >> shift) & 255) + (((pb >> shift) & 255) - ((pa >> shift) & 255)) * t);
  return `rgb(${ch(16)}, ${ch(8)}, ${ch(0)})`;
}

function layout() {
  W = Math.max(2, hero.clientWidth);
  H = Math.max(2, hero.clientHeight);
  canvas.width = W;
  canvas.height = H;

  A.x = Math.round(W * 0.06);
  A.y = Math.round(H * 0.12);
  A.w = Math.round(W * 0.88);
  A.h = Math.round(H * 0.76);
  const s = Math.max(0.55, Math.min(1.3, Math.min(A.w / 1120, A.h / 545)));
  headFont = `900 ${Math.round(150 * s)}px "Mona Sans Var"`;
  hx = A.w / 2;
  y1 = A.h / 2 - 40 * s;
  y2 = A.h / 2 + 116 * s;

  bufs = [];
  bctxs = [];
  sheetFills = [];
  const t = DEPTHS - 1;
  for (let d = 0; d < DEPTHS; d++) {
    const b = document.createElement('canvas');
    b.width = A.w;
    b.height = A.h;
    bufs.push(b);
    const c = b.getContext('2d');
    bctxs.push(c);
    const g = c.createLinearGradient(0, 0, 0, A.h);
    g.addColorStop(0, mix('#f7efdf', '#cf9f60', d / t));
    g.addColorStop(1, mix('#eee0c4', '#b8894c', d / t));
    sheetFills.push(g);
  }

  roomGrad = ctx.createLinearGradient(0, 0, 0, H);
  roomGrad.addColorStop(0, '#181310');
  roomGrad.addColorStop(1, '#0c0906');
  frameGrad = ctx.createLinearGradient(A.x, A.y, A.x, A.y + A.h);
  frameGrad.addColorStop(0, '#8a7a5e');
  frameGrad.addColorStop(0.5, '#3d3327');
  frameGrad.addColorStop(0.75, '#877855');
  frameGrad.addColorStop(1, '#4a3f2f');
}

function smooth(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function sheetOffset(d, spread, scatter) {
  const base = (BASE_GAP + d * FAN_GAP) * spread;
  const jitter = 0.55 + 0.45 * (((d * 37) % 13) / 13);
  const extra = SCATTER * jitter * scatter;
  return { x: FAN_DIR.x * base + SCATTER_DIRS[d][0] * extra, y: FAN_DIR.y * base + SCATTER_DIRS[d][1] * extra };
}

function holeOffset(d, scatter) {
  const m = HOLE_SCATTER * (0.6 + 0.4 * (((d * 53) % 11) / 11)) * scatter;
  return { x: HOLE_DIRS[d][0] * m, y: HOLE_DIRS[d][1] * m };
}

function paintLayer(d, spread, scatter) {
  const c = bctxs[d];
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, A.w, A.h);

  // the sheet
  c.beginPath();
  c.roundRect(0.5, 0.5, A.w - 1, A.h - 1, 8);
  c.fillStyle = sheetFills[d];
  c.fill();

  // aperture position: compensated so the holes land back on the headline
  const o = sheetOffset(d, spread, scatter);
  const h = holeOffset(d, scatter);
  const qx = hx - o.x - h.x;
  const qy1 = y1 - o.y - h.y;
  const qy2 = y2 - o.y - h.y;

  // lit cut edge: stroke the letters, then punch — the outer half stays as a rim
  c.font = headFont;
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.lineWidth = 3.5;
  c.strokeStyle = 'rgba(255, 186, 110, 0.5)';
  c.strokeText(TOP_WORD, qx, qy1);
  c.strokeText(BOTTOM_WORD, qx, qy2);
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = '#000';
  c.fillText(TOP_WORD, qx, qy1);
  c.fillText(BOTTOM_WORD, qx, qy2);
  c.globalCompositeOperation = 'source-over';
}

function draw(p) {
  const spread = smooth(0.05, 0.36, p);
  const light = 0.3 + 0.7 * smooth(0.04, 0.3, p);
  const scatter = smooth(0.56, 0.94, p);

  for (let d = 0; d < DEPTHS; d++) paintLayer(d, spread, scatter);

  ctx.fillStyle = roomGrad;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(A.x, A.y, A.w, A.h, 10);
  ctx.clip();

  // the LED wash behind the stack
  const glow = ctx.createRadialGradient(A.x + A.w / 2, A.y + A.h * 0.46, 30, A.x + A.w / 2, A.y + A.h / 2, Math.max(A.w, A.h) * 0.62);
  glow.addColorStop(0, `rgba(255, 221, 158, ${0.95 * light})`);
  glow.addColorStop(0.45, `rgba(255, 158, 74, ${0.6 * light})`);
  glow.addColorStop(1, `rgba(122, 52, 12, ${0.35 * light})`);
  ctx.fillStyle = glow;
  ctx.fillRect(A.x, A.y, A.w, A.h);

  // sheets, back to front
  for (let d = DEPTHS - 1; d >= 0; d--) {
    const o = sheetOffset(d, spread, scatter);
    ctx.save();
    ctx.translate(A.x + A.w / 2 + o.x, A.y + A.h / 2 + o.y);
    const r = ROTS[d] * Math.PI / 180 * scatter;
    if (r) ctx.rotate(r);
    ctx.drawImage(bufs[d], -A.w / 2, -A.h / 2);
    ctx.restore();
  }

  // nested stack edges while the stack is still closed
  if (spread < 0.12) {
    ctx.strokeStyle = `rgba(96, 62, 28, ${0.4 * (1 - spread / 0.12)})`;
    ctx.lineWidth = 1.5;
    for (let k = 1; k <= 4; k++) {
      ctx.beginPath();
      ctx.roundRect(A.x + 6 + k * 3, A.y + 6 + k * 3, A.w - 12 - k * 6, A.h - 12 - k * 6, 9);
      ctx.stroke();
    }
  }

  // box depth: inner shadow around the aperture
  ctx.strokeStyle = 'rgba(24, 12, 4, 0.4)';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.roundRect(A.x + 3, A.y + 3, A.w - 6, A.h - 6, 8);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(24, 12, 4, 0.5)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(A.x + 8, A.y + 8, A.w - 16, A.h - 16, 7);
  ctx.stroke();
  ctx.restore();

  // brass frame
  ctx.lineWidth = 3;
  ctx.strokeStyle = frameGrad;
  ctx.beginPath();
  ctx.roundRect(A.x - 2, A.y - 2, A.w + 4, A.h + 4, 12);
  ctx.stroke();
  const pts = [
    [A.x + 14, A.y + 14],
    [A.x + A.w - 14, A.y + 14],
    [A.x + 14, A.y + A.h - 14],
    [A.x + A.w - 14, A.y + A.h - 14],
  ];
  for (const [px, py] of pts) {
    ctx.beginPath();
    ctx.arc(px, py, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#241d14';
    ctx.fill();
    ctx.strokeStyle = '#9b8a68';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px - 2.6, py - 2.6);
    ctx.lineTo(px + 2.6, py + 2.6);
    ctx.strokeStyle = '#6f614a';
    ctx.stroke();
  }

  const st = p < 0.18 ? 'closed stack' : p < 0.6 ? 'aligned — glow through six depths' : 'misaligned — noise';
  if (st !== lastStatus) {
    statusOut.textContent = st;
    lastStatus = st;
  }
}

function progress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
}

function frame() {
  const p = progress();
  if (Math.abs(p - lastP) > 0.0004) {
    lastP = p;
    draw(p);
  }
  requestAnimationFrame(frame);
}

layout();
draw(0);
lastP = 0;
requestAnimationFrame(frame);
document.fonts.load('900 150px "Mona Sans Var"').then(() => {
  layout();
  lastP = -1;
});
new ResizeObserver(() => {
  layout();
  lastP = -1;
}).observe(hero);
