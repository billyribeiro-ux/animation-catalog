/**
 * Quilling — paper filigree builds itself. Loose strips lie on the work table, roll into
 * tight coils, open into teardrops and marquises, then slide into a pinned rosette
 * medallion. Every frame is a pure function of the build clock (seconds since the fonts
 * are ready), so the page warms up and seeks without state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COIL_START = 0.98; // s before the first strip starts rolling
const COIL_STAGGER = 0.022; // s between successive strips
const COIL_DUR = 0.45; // s for one strip to roll into a coil
const SLIDE_DUR = 0.12; // s for a finished piece to slide into the medallion
const TURNS = 4.6; // turns in a tight coil
const STRIP_W = 9; // strip width in px at 720p
const SEED = 20261212;
const PALETTE = ['#d95a3b', '#2e7f74', '#d9a13b', '#5b7fa6', '#8d4a5b'];
// ---------------------------------------------------------------------------------------------

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let s = Math.imul(a ^ (a >>> 15), 1 | a);
    s = (s + Math.imul(s ^ (s >>> 7), 61 | s)) ^ s;
    return ((s ^ (s >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (v) => {
  const c = clamp01(v);
  return c * c * (3 - 2 * c);
};

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const elCoiled = document.querySelector('[data-v="coiled"]');
const elPlaced = document.querySelector('[data-v="placed"]');
const setv = (el, s) => {
  if (el && el.textContent !== s) el.textContent = s;
};

let W = 1;
let H = 1;
let cx = 0;
let cy = 0;
let Rout = 0;
let tableGrad = null;

// The 21 pieces of the medallion, laid out once with a seeded rng.
const rnd = mulberry32(SEED);
const shapes = [{ role: 'coil', ring: 0, at: -Math.PI / 2, col: 1, loose: 118, tail: 10 }];
for (let i = 0; i < 8; i++) {
  shapes.push({
    role: 'teardrop',
    ring: 0.46,
    at: -Math.PI / 2 + (i / 8) * Math.PI * 2 + (rnd() - 0.5) * 0.16,
    col: i % 2 ? 0 : 2,
    loose: 122,
    tail: 30,
  });
}
for (let i = 0; i < 12; i++) {
  shapes.push({
    role: 'marquise',
    ring: 1,
    at: -Math.PI / 2 + ((i + 0.5) / 12) * Math.PI * 2,
    col: [3, 4, 1, 0][i % 4],
    loose: 0,
    tail: 0,
  });
}
const SPIRAL_K = 44;
const N = shapes.length;
for (const s of shapes) {
  s.rot = s.role === 'marquise' ? s.at + Math.PI / 2 : s.at;
  s.size = s.role === 'coil' ? 38 : s.role === 'teardrop' ? 20 : 104;
  s.j1 = rnd();
  s.j2 = rnd();
  s.j3 = rnd();
  s.spi = [];
  for (let k = 0; k <= SPIRAL_K; k++) {
    const f = k / SPIRAL_K;
    const th = f * TURNS * Math.PI * 2;
    const rf = 1 - f;
    s.spi.push([Math.cos(th) * rf, Math.sin(th) * rf]);
  }
}

function layout() {
  const box = canvas.getBoundingClientRect();
  W = Math.max(1, box.width);
  H = Math.max(1, box.height);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cx = Math.max(W * 0.72, 560 + (W - 560) * 0.5);
  cy = H * 0.52;
  Rout = Math.max(60, Math.min(H * 0.34, W * 0.185, W - 40 - cx, cx - 620));
  tableGrad = ctx.createRadialGradient(cx, cy, Rout * 0.2, cx, cy, Math.max(W, H) * 0.85);
  tableGrad.addColorStop(0, '#f6eedd');
  tableGrad.addColorStop(1, '#e5d7b6');
  for (const s of shapes) {
    const ringR = s.ring * 0.86 * Rout;
    const jit = 58 + s.j1 * 95;
    const tang = (s.j2 - 0.5) * 165;
    s.dx = Math.cos(s.at) * ringR;
    s.dy = Math.sin(s.at) * ringR;
    let ax = cx + Math.cos(s.at) * (ringR + jit) - Math.sin(s.at) * tang;
    let ay = cy + Math.sin(s.at) * (ringR + jit) + Math.cos(s.at) * tang;
    ax = Math.max(656, Math.min(W - 42, ax));
    ay = Math.max(86, Math.min(H - 62, ay));
    s.sx = ax - cx;
    s.sy = ay - cy;
    s.rotS = s.j3 * Math.PI * 2;
  }
}

function drawCoil(s, x, y, p, rot, color) {
  const r = s.size * Math.min(1, p * 4);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.strokeStyle = color;
  ctx.lineWidth = STRIP_W;
  ctx.lineCap = 'round';
  const n = Math.max(1, Math.round(SPIRAL_K * p));
  ctx.beginPath();
  for (let k = 0; k <= n; k++) {
    const pt = s.spi[k];
    if (k === 0) ctx.moveTo(pt[0] * r, pt[1] * r);
    else ctx.lineTo(pt[0] * r, pt[1] * r);
  }
  const tail = s.loose * (1 - p) + s.tail * p;
  if (tail > 3) {
    ctx.moveTo(r, 0);
    ctx.lineTo(r + Math.cos(0.5) * tail, Math.sin(0.5) * tail);
  }
  ctx.stroke();
  ctx.restore();
}

function drawMarquise(x, y, len, f, rot, color) {
  const half = len / 2;
  const bulge = len * 0.3 * f;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.strokeStyle = color;
  ctx.lineWidth = STRIP_W;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-half, 0);
  ctx.quadraticCurveTo(0, -bulge, half, 0);
  ctx.moveTo(-half, 0);
  ctx.quadraticCurveTo(0, bulge, half, 0);
  ctx.stroke();
  ctx.restore();
}

function drawGuide() {
  ctx.save();
  ctx.strokeStyle = 'rgba(90, 70, 45, 0.3)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([7, 8]);
  ctx.beginPath();
  ctx.arc(cx, cy, Rout * 0.46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, Rout * 0.86, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(cx - 12, cy);
  ctx.lineTo(cx + 12, cy);
  ctx.moveTo(cx, cy - 12);
  ctx.lineTo(cx, cy + 12);
  ctx.stroke();
  ctx.restore();
}

function drawTool() {
  const x = Math.max(650, cx - Rout - 26);
  const y = Math.min(H - 52, cy + Rout + 26);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.06);
  ctx.fillStyle = 'rgba(94, 72, 48, 0.12)';
  ctx.beginPath();
  ctx.ellipse(34, 9, 62, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a5a34';
  ctx.beginPath();
  ctx.roundRect(0, -6, 62, 12, 6);
  ctx.fill();
  ctx.fillStyle = '#6e4626';
  ctx.beginPath();
  ctx.roundRect(0, -6, 62, 4, 2);
  ctx.fill();
  ctx.strokeStyle = '#59616c';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(62, 0);
  ctx.lineTo(122, 0);
  ctx.stroke();
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(122, 0);
  ctx.lineTo(134, -2.4);
  ctx.moveTo(122, 0);
  ctx.lineTo(134, 2.4);
  ctx.stroke();
  ctx.restore();
}

function draw(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = tableGrad;
  ctx.fillRect(0, 0, W, H);
  drawGuide();
  let coiled = 0;
  let placed = 0;
  for (let i = 0; i < N; i++) {
    const s = shapes[i];
    const start = COIL_START + i * COIL_STAGGER;
    const p = ease(clamp01((t - start) / COIL_DUR));
    const q = ease(clamp01((t - start - COIL_DUR) / SLIDE_DUR));
    // A strip counts as coiled once it visibly shows its curled form — the rolled pieces
    // (center coil, teardrops) once their spiral has wrapped about half a turn, the
    // marquises once the lens is visibly bowed. A strip still straight does not count.
    const coiledAt = s.role === 'marquise' ? 0.5 : 0.11;
    if (p >= coiledAt) coiled++;
    if (q >= 1) placed++;
    const x = cx + s.sx + (s.dx - s.sx) * q;
    const y = cy + s.sy + (s.dy - s.sy) * q;
    const rot = s.rotS + (s.rot - s.rotS) * q;
    const color = PALETTE[s.col];
    if (q > 0.03) {
      const rx = s.role === 'marquise' ? s.size * 0.52 : s.size * 1.15;
      ctx.fillStyle = 'rgba(94, 72, 48, ' + (0.14 * q).toFixed(3) + ')';
      ctx.beginPath();
      ctx.ellipse(x + 5, y + 9, rx, Math.max(4, s.size * 0.3), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (s.role === 'marquise') drawMarquise(x, y, s.size, p, rot, color);
    else drawCoil(s, x, y, p, rot, color);
    if (q >= 1) {
      const d = s.role === 'marquise' ? s.size * 0.34 + 12 : s.size + 24;
      ctx.fillStyle = '#7d6248';
      ctx.beginPath();
      ctx.arc(x + Math.cos(s.at) * d, y + Math.sin(s.at) * d, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  drawTool();
  setv(elCoiled, String(coiled).padStart(2, '0') + ' / ' + N);
  setv(elPlaced, String(placed).padStart(2, '0') + ' / ' + N);
}

new ResizeObserver(layout).observe(canvas);
layout();
draw(0);

let t0 = -1;
function frame(now) {
  if (t0 < 0) t0 = now;
  draw((now - t0) / 1000);
  requestAnimationFrame(frame);
}
document.fonts.ready.then(() => {
  t0 = performance.now();
  requestAnimationFrame(frame);
});
