/**
 * Basalt columns cooling crack. A jittered hexagonal lattice stands in for the prisms.
 * Scroll drives a cooling front down the sill: each cell darkens from ember to cold grey
 * as the front passes, cracks web in behind it, and late in the scroll every prism
 * shoulders up into an extruded column head with a shadowed gap between neighbours.
 * Every frame is a pure function of scroll progress.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SEED = 7;
const COLS = 15; // hexagonal columns across the frame
const COOL_EDGE = 0.1; // fraction of the sill already stiffened at scroll 0
const FRONT_SPAN = 0.95; // extra fraction of the height the front travels over the scroll
const CRACK_WINDOW = 0.3; // how far behind the front a cell's cracks finish
const EXTRUDE_AT = 0.58; // scroll progress where the prisms begin to shoulder up
const EMBER = [232, 96, 48]; // rgb of the fresh crust
const COLD = [57, 60, 66]; // rgb of the cooled basalt
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let R = 10;
let cells = [];
let warmSprite = null;

let seedN = SEED;
const rnd = () => {
  seedN = (seedN * 16807) % 2147483647;
  return seedN / 2147483647;
};
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (v) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

function buildGrid() {
  seedN = SEED;
  cells = [];
  R = W / (COLS * 1.732);
  const cols = Math.ceil(W / (1.732 * R)) + 1;
  const rows = Math.ceil(H / (1.5 * R)) + 1;
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const x = 1.732 * R * (i + (j % 2 ? 0.5 : 0)) + (rnd() - 0.5) * R * 0.5;
      const y = 1.5 * R * j + (rnd() - 0.5) * R * 0.5;
      const verts = [];
      for (let k = 0; k < 6; k++) {
        const a = Math.PI / 6 + (k * Math.PI) / 3 + (rnd() - 0.5) * 0.18;
        const rr = R * (0.95 + rnd() * 0.12);
        verts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
      }
      cells.push({
        x,
        y,
        verts,
        thr: rnd() * 0.5,
        shade: rnd(),
        jx: (rnd() - 0.5) * 9,
        jy: (rnd() - 0.5) * 9,
      });
    }
  }
}

function makeSprite(size, stops) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, col] of stops) grad.addColorStop(at, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function layout() {
  W = Math.max(1, stage.clientWidth);
  H = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildGrid();
}

function hexPath(c, scale, dx, dy) {
  ctx.beginPath();
  for (let k = 0; k < 6; k++) {
    const X = c.x + dx + c.verts[k][0] * scale;
    const Y = c.y + dy + c.verts[k][1] * scale;
    if (k) ctx.lineTo(X, Y);
    else ctx.moveTo(X, Y);
  }
  ctx.closePath();
}

function cellStyle(c, d, lift) {
  // ember → cold grey mixed in RGB space: a hue-space lerp from ember orange to cold
  // blue-grey sweeps straight through green, however low the crossover saturation is
  const jitter = c.shade * (1 - d) * 12 + (lift || 0) * 1.1;
  const r = Math.round(lerp(EMBER[0], COLD[0], d) + jitter);
  const g = Math.round(lerp(EMBER[1], COLD[1], d) + jitter);
  const b = Math.round(lerp(EMBER[2], COLD[2], d) + jitter);
  return `rgb(${r},${g},${b})`;
}

function blit(x, y, r, alpha) {
  ctx.globalAlpha = alpha;
  ctx.drawImage(warmSprite, x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}

function render(p) {
  const frontY = H * (COOL_EDGE + FRONT_SPAN * p);
  const ex = smooth((p - EXTRUDE_AT) / 0.42);
  const jig = Math.sin(Math.min(1, ex) * Math.PI);
  ctx.fillStyle = '#07090c';
  ctx.fillRect(0, 0, W, H);
  for (const c of cells) {
    const d = clamp01((frontY - c.y) / (H * 0.18));
    const dx = c.jx * jig;
    const dy = c.jy * jig;
    if (ex > 0.02) {
      hexPath(c, 1, dx + 3 * ex, dy + 8 * ex);
      ctx.fillStyle = `rgba(3,4,6,${0.65 * ex})`;
      ctx.fill();
      hexPath(c, 1, dx, dy);
      ctx.fillStyle = cellStyle(c, d, 0);
      ctx.fill();
      hexPath(c, 0.8, dx, dy);
      ctx.fillStyle = cellStyle(c, d, 9);
      ctx.fill();
      hexPath(c, 1, dx, dy);
      ctx.strokeStyle = 'rgba(8,7,6,0.9)';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      hexPath(c, 1, 0, 0);
      ctx.fillStyle = cellStyle(c, d, 0);
      ctx.fill();
      const crack = clamp01((d - c.thr) / CRACK_WINDOW);
      if (crack > 0) {
        hexPath(c, 1, 0, 0);
        ctx.strokeStyle = `rgba(10,8,6,${0.35 + 0.55 * crack})`;
        ctx.lineWidth = 1.4 + 1.6 * crack;
        ctx.stroke();
      }
      const heat = 1 - d;
      if (heat > 0.3) blit(c.x, c.y, R * 2.4, (heat - 0.3) * 0.3);
    }
  }
  const heatGlobal = clamp01(1 - p * 1.15);
  if (heatGlobal > 0.03) {
    ctx.fillStyle = '#ffcf9a';
    for (let k = 0; k < 34; k++) {
      const rise = (p * 2.4 + k * 0.618033) % 1;
      const sx = W * ((k * 0.357 + 0.08) % 1);
      const sy = frontY + H * 0.06 - rise * H * 0.3;
      ctx.globalAlpha = heatGlobal * (1 - rise) * 0.85;
      ctx.fillRect(sx, sy, 2.4, 2.4);
    }
    ctx.globalAlpha = 1;
  }
}

function frame() {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const p = clamp01(window.scrollY / max);
  render(p);
  readout.textContent = String(Math.round(p * 100)).padStart(3, '0');
  fill.style.transform = `scaleX(${p})`;
  requestAnimationFrame(frame);
}

window.addEventListener('resize', layout);
layout();
warmSprite = makeSprite(128, [[0, 'rgba(255,138,50,0.55)'], [0.5, 'rgba(255,110,40,0.16)'], [1, 'rgba(255,110,40,0)']]);
requestAnimationFrame(frame);
