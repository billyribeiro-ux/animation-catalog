/**
 * Zen rake.
 *
 * The sand bed is painted once (warm gradient, grain from noise.png, sunlight, vignette)
 * with two faint pre-raked rings around the main stone. Pointer travel is stamped in short
 * segments: each stamp draws the rake's tines perpendicular to the direction of travel — a
 * wide light mound pass, a groove pass, a dark core and two thin ridge highlights — so
 * parallel furrows follow the hand and stay put. A translucent rake ghost tracks the
 * smoothed pointer on a top layer. Stones sit on their own persistent canvas above the
 * sand, so furrows slide underneath them.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TINES = 5;            // tines on the rake
const TINE_GAP = 23;        // px between tine centres
const GROOVE_W = 7.5;       // width of the dark furrow
const STEP = 8;             // px between stamps along the pointer path
const PRE_RINGS = [96, 142]; // radii of the faint pre-raked rings around the main stone
const PRE_ALPHA = 0.45;     // faintness of the pre-raked rings
const GHOST_LAG = 0.3;      // smoothing of the rake ghost, per frame
// ---------------------------------------------------------------------------------------------

const STONES = [
  { fx: 0.545, fy: 0.47, r: 44, hi: '#6b5e4d', lo: '#2f2820' },
  { fx: 0.635, fy: 0.62, r: 25, hi: '#7a6a55', lo: '#3a3128' },
  { fx: 0.448, fy: 0.635, r: 18, hi: '#5d5142', lo: '#272119' },
];

const scene = document.querySelector('.scene');
const sand = document.querySelector('[data-sand]');
const stones = document.querySelector('[data-stones]');
const fx = document.querySelector('[data-fx]');
const sctx = sand.getContext('2d');
const octx = stones.getContext('2d');
const xctx = fx.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let w = 1;
let h = 1;
let noiseReady = false;
let touched = false;

const noise = new Image();
noise.src = '/assets/noise.png';
noise.addEventListener('load', () => {
  noiseReady = true;
  if (!touched) renderBase();
});

function seg(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

// One rake stamp: every tine gets a mound, a furrow, a dark core and two ridge highlights.
function groove(x1, y1, x2, y2, a) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 0.008) return;
  const nx = -dy / len;
  const ny = dx / len;
  const half = (TINES - 1) / 2;
  const e = GROOVE_W / 2 + 1.7;
  sctx.lineCap = 'round';
  sctx.lineJoin = 'round';
  for (let i = 0; i < TINES; i++) {
    const o = (i - half) * TINE_GAP;
    const ax = x1 + nx * o;
    const ay = y1 + ny * o;
    const bx = x2 + nx * o;
    const by = y2 + ny * o;
    sctx.strokeStyle = `rgba(252,240,211,${0.3 * a})`;
    sctx.lineWidth = GROOVE_W + 5;
    seg(sctx, ax, ay, bx, by);
    sctx.strokeStyle = `rgba(122,89,45,${0.22 * a})`;
    sctx.lineWidth = GROOVE_W;
    seg(sctx, ax, ay, bx, by);
    sctx.strokeStyle = `rgba(88,58,25,${0.2 * a})`;
    sctx.lineWidth = 3;
    seg(sctx, ax, ay, bx, by);
    sctx.strokeStyle = `rgba(255,247,224,${0.3 * a})`;
    sctx.lineWidth = 1.4;
    seg(sctx, ax + nx * e, ay + ny * e, bx + nx * e, by + ny * e);
    seg(sctx, ax - nx * e, ay - ny * e, bx - nx * e, by - ny * e);
  }
}

function stampArc(cx, cy, radius) {
  const steps = Math.max(48, Math.ceil((Math.PI * 2 * radius) / STEP));
  let px = cx + radius;
  let py = cy;
  for (let i = 1; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const x = cx + Math.cos(a) * radius;
    const y = cy + Math.sin(a) * radius;
    groove(px, py, x, y, PRE_ALPHA);
    px = x;
    py = y;
  }
}

function renderBase() {
  sctx.globalCompositeOperation = 'source-over';
  sctx.clearRect(0, 0, w, h);
  const g = sctx.createLinearGradient(0, 0, w * 0.3, h);
  g.addColorStop(0, '#eedaae');
  g.addColorStop(0.55, '#dfc592');
  g.addColorStop(1, '#d2b37c');
  sctx.fillStyle = g;
  sctx.fillRect(0, 0, w, h);
  if (noiseReady) {
    sctx.globalAlpha = 0.15;
    sctx.drawImage(noise, 0, 0, w, h);
    sctx.globalAlpha = 0.1;
    sctx.drawImage(noise, w * 0.2, -h * 0.2, w * 1.3, h * 1.3);
    sctx.globalAlpha = 1;
  }
  const sun = sctx.createRadialGradient(w * 0.16, h * 0.08, 0, w * 0.16, h * 0.08, Math.max(w, h) * 0.85);
  sun.addColorStop(0, 'rgba(255,249,226,0.3)');
  sun.addColorStop(1, 'rgba(255,249,226,0)');
  sctx.fillStyle = sun;
  sctx.fillRect(0, 0, w, h);
  const vig = sctx.createRadialGradient(w * 0.5, h * 0.48, Math.min(w, h) * 0.35, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
  vig.addColorStop(0, 'rgba(96,64,26,0)');
  vig.addColorStop(1, 'rgba(96,64,26,0.22)');
  sctx.fillStyle = vig;
  sctx.fillRect(0, 0, w, h);
  const mx = STONES[0].fx * w;
  const my = STONES[0].fy * h;
  for (const r of PRE_RINGS) stampArc(mx, my, r);
}

function renderStones() {
  octx.clearRect(0, 0, w, h);
  for (const s of STONES) {
    const x = s.fx * w;
    const y = s.fy * h;
    octx.fillStyle = 'rgba(90,58,22,0.28)';
    octx.beginPath();
    octx.ellipse(x + s.r * 0.42, y + s.r * 0.34, s.r * 1.3, s.r * 0.62, 0.32, 0, Math.PI * 2);
    octx.fill();
    const g = octx.createRadialGradient(x - s.r * 0.42, y - s.r * 0.55, s.r * 0.12, x, y, s.r * 1.05);
    g.addColorStop(0, s.hi);
    g.addColorStop(1, s.lo);
    octx.fillStyle = g;
    octx.beginPath();
    octx.ellipse(x, y, s.r, s.r * 0.84, -0.12, 0, Math.PI * 2);
    octx.fill();
    octx.strokeStyle = 'rgba(255,248,230,0.25)';
    octx.lineWidth = 1.6;
    octx.beginPath();
    octx.ellipse(x - s.r * 0.05, y - s.r * 0.08, s.r * 0.72, s.r * 0.52, -0.2, Math.PI * 1.05, Math.PI * 1.75);
    octx.stroke();
  }
}

// --- Pointer raking ---------------------------------------------------------------------------
let last = null;
let tx = 0;
let ty = 0;
let gx = 0;
let gy = 0;
let seen = false;
let lastAng = -0.5;

window.addEventListener('pointermove', (e) => {
  const r = scene.getBoundingClientRect();
  const x = e.clientX - r.left;
  const y = e.clientY - r.top;
  tx = x;
  ty = y;
  seen = true;
  touched = true;
  if (!last) {
    last = { x, y };
    return;
  }
  const d = Math.hypot(x - last.x, y - last.y);
  if (d > 1) lastAng = Math.atan2(y - last.y, x - last.x);
  const steps = Math.max(1, Math.ceil(d / STEP));
  const ps = { x: last.x, y: last.y };
  for (let i = 1; i <= steps; i++) {
    const k = i / steps;
    const q = { x: last.x + (x - last.x) * k, y: last.y + (y - last.y) * k };
    groove(ps.x, ps.y, q.x, q.y, 1);
    ps.x = q.x;
    ps.y = q.y;
  }
  last = { x, y };
});

function drawGhost() {
  const nx = -Math.sin(lastAng);
  const ny = Math.cos(lastAng);
  const half = ((TINES - 1) / 2) * TINE_GAP + 4;
  xctx.save();
  xctx.translate(gx, gy);
  xctx.lineCap = 'round';
  xctx.strokeStyle = 'rgba(90,58,22,0.1)';
  xctx.lineWidth = 12;
  seg(xctx, nx * -half + 3, ny * -half + 5, nx * half + 3, ny * half + 5);
  xctx.strokeStyle = 'rgba(104,72,36,0.5)';
  xctx.lineWidth = 3.5;
  seg(xctx, nx * -half, ny * -half, nx * half, ny * half);
  for (let i = 0; i < TINES; i++) {
    const o = (i - (TINES - 1) / 2) * TINE_GAP;
    const px = nx * o;
    const py = ny * o;
    xctx.fillStyle = 'rgba(74,48,20,0.6)';
    xctx.beginPath();
    xctx.arc(px, py, 1.9, 0, Math.PI * 2);
    xctx.fill();
    xctx.fillStyle = 'rgba(255,246,220,0.5)';
    xctx.beginPath();
    xctx.arc(px - 0.6, py - 0.6, 0.7, 0, Math.PI * 2);
    xctx.fill();
  }
  xctx.strokeStyle = 'rgba(104,72,36,0.5)';
  xctx.lineWidth = 4.5;
  seg(xctx, 4, -6, 26, -40);
  xctx.strokeStyle = 'rgba(168,126,74,0.45)';
  xctx.lineWidth = 1.6;
  seg(xctx, 4, -7, 26, -41);
  xctx.restore();
}

function resize() {
  w = Math.max(1, scene.clientWidth);
  h = Math.max(1, scene.clientHeight);
  for (const c of [sand, stones, fx]) {
    c.width = Math.round(w * DPR);
    c.height = Math.round(h * DPR);
  }
  sctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  octx.setTransform(DPR, 0, 0, DPR, 0, 0);
  xctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  last = null;
  renderBase();
  renderStones();
}
new ResizeObserver(resize).observe(scene);
resize();

let prev = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - prev) / 1000);
  prev = now;
  const k = 1 - Math.exp(-GHOST_LAG * dt * 60);
  gx += (tx - gx) * k;
  gy += (ty - gy) * k;
  xctx.clearRect(0, 0, w, h);
  if (seen) drawGhost();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
