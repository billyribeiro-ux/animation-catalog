/**
 * Travel-time cartogram. A stylised country is drawn as a curvilinear lattice of districts
 * on canvas. One scrubbed ScrollTrigger drives progress; every lattice vertex interpolates
 * between its geographic position and a cartogram target where district area follows the
 * hours it costs to reach the starred capital: rail districts swell, the far coast thins,
 * and the original survey outline stays behind as a dashed ghost. The drawing is a pure
 * function of scroll progress, so every captured stop settles instantly.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 10; // district columns in the lattice
const ROWS = 7; // district rows in the lattice
const TRACK_VH = 520; // scroll track length, viewport heights
const RAIL_SPEED = 2.2; // speed multiplier on rail corridors; higher swells them more
const FAR_HOURS = 9.4; // travel hours clamped at the far coast
const LEGEND_FROM = 0.3; // scroll progress where the hours legend starts to appear
const LEGEND_TO = 0.8; // scroll progress where the legend is fully in
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const modeEl = document.querySelector('[data-mode]');
const warpEl = document.querySelector('[data-warp]');

const state = { p: 0 };

gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: true },
}).to(state, { p: 1, ease: 'none', duration: 1 }, 0);

// --- helpers ----------------------------------------------------------------------------------
const mulberry = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const smoothstep = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const hexRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mixRgb = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
const css = (c, a = 1) => `rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${a})`;

const INK = hexRgb('#463a24');
const RAMP_NEAR = hexRgb('#0d5a56');
const RAMP_FAR = hexRgb('#e8d5a2');
const GEO_FILL_A = hexRgb('#e7dcc0');
const GEO_FILL_B = hexRgb('#d9cba6');
const COAST = hexRgb('#4a3a20');
const GHOST = hexRgb('#a35432');
const RAIL = hexRgb('#20454a');

// --- geometry (unit space, mapped to the map box at draw time) ---------------------------------
const blobR = (a) => 1 + 0.1 * Math.cos(2 * a + 0.8) + 0.055 * Math.cos(3 * a + 2.0) + 0.045 * Math.sin(5 * a + 0.6);
const CAP_I = 5;
const CAP_J = 3;
const onRail = (i, j) => j === 2 || j === 4 || i === 3;

const geo = []; // geographic vertex grid
const carto = []; // cartogram vertex targets
const hours = []; // travel hours per district cell
const cellSeed = [];

(function build() {
  const rnd = mulberry(1218);
  for (let i = 0; i <= COLS; i++) {
    geo[i] = [];
    carto[i] = [];
    for (let j = 0; j <= ROWS; j++) {
      const u = i / COLS;
      const v = j / ROWS;
      const edge = i === 0 || i === COLS || j === 0 || j === ROWS;
      let x;
      let y;
      if (edge) {
        const a = Math.atan2(v - 0.5, u - 0.5);
        const r = blobR(a);
        x = 0.5 + Math.cos(a) * 0.46 * r;
        y = 0.5 + Math.sin(a) * 0.46 * r;
      } else {
        const near = Math.min(i, COLS - i, j, ROWS - j) <= 1 ? 0.4 : 1;
        x = u + (rnd() - 0.5) * 0.05 * near;
        y = v + (rnd() - 0.5) * 0.055 * near;
      }
      geo[i][j] = { x, y };
    }
  }

  const cap = geo[CAP_I][CAP_J];
  for (let i = 0; i < COLS; i++) {
    hours[i] = [];
    cellSeed[i] = [];
    for (let j = 0; j < ROWS; j++) {
      const cx = (geo[i][j].x + geo[i + 1][j].x + geo[i][j + 1].x + geo[i + 1][j + 1].x) / 4;
      const cy = (geo[i][j].y + geo[i + 1][j].y + geo[i][j + 1].y + geo[i + 1][j + 1].y) / 4;
      let h = 0.8 + Math.hypot(cx - cap.x, cy - cap.y) * 13;
      if (onRail(i, j)) h /= RAIL_SPEED;
      hours[i][j] = Math.max(0.6, Math.min(FAR_HOURS, h));
      cellSeed[i][j] = rnd();
    }
  }

  // Cartogram target per vertex: displacement from the capital keyed to journey hours.
  const raw = [];
  let minX = 1e9;
  let maxX = -1e9;
  let minY = 1e9;
  let maxY = -1e9;
  for (let i = 0; i <= COLS; i++) {
    raw[i] = [];
    for (let j = 0; j <= ROWS; j++) {
      let sum = 0;
      let n = 0;
      for (const [di, dj] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) {
        const ci = i + di;
        const cj = j + dj;
        if (ci >= 0 && ci < COLS && cj >= 0 && cj < ROWS) {
          sum += 1 / Math.pow(hours[ci][cj] + 0.5, 0.6);
          n++;
        }
      }
      const w = sum / n;
      const vx = cap.x + (geo[i][j].x - cap.x) * w;
      const vy = cap.y + (geo[i][j].y - cap.y) * w;
      raw[i][j] = { x: vx, y: vy };
      minX = Math.min(minX, vx);
      maxX = Math.max(maxX, vx);
      minY = Math.min(minY, vy);
      maxY = Math.max(maxY, vy);
    }
  }
  let gMinX = 1e9;
  let gMaxX = -1e9;
  let gMinY = 1e9;
  let gMaxY = -1e9;
  for (let i = 0; i <= COLS; i++) {
    for (let j = 0; j <= ROWS; j++) {
      gMinX = Math.min(gMinX, geo[i][j].x);
      gMaxX = Math.max(gMaxX, geo[i][j].x);
      gMinY = Math.min(gMinY, geo[i][j].y);
      gMaxY = Math.max(gMaxY, geo[i][j].y);
    }
  }
  const s = Math.min((gMaxX - gMinX) / (maxX - minX), (gMaxY - gMinY) / (maxY - minY)) * 0.99;
  const cxT = (minX + maxX) / 2;
  const cyT = (minY + maxY) / 2;
  const cxG = (gMinX + gMaxX) / 2;
  const cyG = (gMinY + gMaxY) / 2;
  for (let i = 0; i <= COLS; i++) {
    for (let j = 0; j <= ROWS; j++) {
      carto[i][j] = {
        x: cxG + (raw[i][j].x - cxT) * s,
        y: cyG + (raw[i][j].y - cyT) * s,
      };
    }
  }
})();

// Boundary ring in drawing order (the coastline).
const ring = [];
for (let i = 0; i <= COLS; i++) ring.push([i, 0]);
for (let j = 1; j <= ROWS; j++) ring.push([COLS, j]);
for (let i = COLS - 1; i >= 0; i--) ring.push([i, ROWS]);
for (let j = ROWS - 1; j >= 1; j--) ring.push([0, j]);

// City dots ride coastal lattice vertices, so each label always points at the drawn coast,
// in the geographic frame and in the warped cartogram alike.
const CITIES = [
  { name: 'PORTO VERDE', i: 1, j: ROWS, dx: 14, dy: -14 },
  { name: 'NAVEN', i: 1, j: 0, dx: 13, dy: -12 },
  { name: 'TYBR', i: 9, j: ROWS, dx: 14, dy: -12 },
];

// --- layout -----------------------------------------------------------------------------------
let W = 1;
let H = 1;
const box = { x: 0, y: 0, w: 1, h: 1 };

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  box.x = W * 0.375;
  box.w = W * 0.59;
  box.y = H * 0.075;
  box.h = H * 0.85;
}
window.addEventListener('resize', layout);
layout();

function vertAt(i, j, m) {
  const g = geo[i][j];
  const c = carto[i][j];
  return [box.x + lerp(g.x, c.x, m) * box.w, box.y + lerp(g.y, c.y, m) * box.h];
}

function cellCenter(i, j, m) {
  const a = vertAt(i, j, m);
  const b = vertAt(i + 1, j, m);
  const c = vertAt(i + 1, j + 1, m);
  const d = vertAt(i, j + 1, m);
  return [(a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + b[1] + c[1] + d[1]) / 4];
}

function tracePath(points) {
  ctx.beginPath();
  points.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
}

function label(text, x, y, font, color, align = 'left') {
  ctx.font = font;
  ctx.textAlign = align;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(238, 229, 206, 0.92)';
  ctx.lineWidth = 4;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function starPath(cx, cy, ro, ri, points, rot0) {
  ctx.beginPath();
  for (let k = 0; k < points * 2; k++) {
    const r = k % 2 ? ri : ro;
    const a = rot0 + (k * Math.PI) / points;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (k) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.closePath();
}

// --- draw -------------------------------------------------------------------------------------
let lastMode = '';
let lastWarp = '';

function draw(p) {
  const m = smoother(p);
  const ghostA = 0.55 * smoothstep(0.3, 0.7, p);
  const legendA = smoothstep(LEGEND_FROM, LEGEND_TO, p);
  const fillMix = smoother(clamp01((p - 0.12) / 0.76));

  ctx.fillStyle = '#ebe1cb';
  ctx.fillRect(0, 0, W, H);

  const ringPx = ring.map(([i, j]) => vertAt(i, j, m));

  // Country interior, clipped to the morphed coastline.
  ctx.save();
  tracePath(ringPx);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = '#e2d3b2';
  ctx.fill();

  for (let i = 0; i < COLS; i++) {
    for (let j = 0; j < ROWS; j++) {
      const a = vertAt(i, j, m);
      const b = vertAt(i + 1, j, m);
      const c = vertAt(i + 1, j + 1, m);
      const d = vertAt(i, j + 1, m);
      const t = Math.pow(clamp01((hours[i][j] - 0.6) / (FAR_HOURS - 0.6)), 0.85);
      const ramp = mixRgb(RAMP_NEAR, RAMP_FAR, t);
      const base = mixRgb(GEO_FILL_A, GEO_FILL_B, cellSeed[i][j]);
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.lineTo(c[0], c[1]);
      ctx.lineTo(d[0], d[1]);
      ctx.closePath();
      ctx.fillStyle = css(mixRgb(base, ramp, fillMix));
      ctx.fill();
      ctx.strokeStyle = css(INK, 0.5);
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
  }

  // Rail corridors: thin survey lines at rest, fat routes in the cartogram.
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const strokeRail = (pts) => {
    tracePath(pts);
    ctx.setLineDash([]);
    ctx.strokeStyle = css(RAIL, 0.95);
    ctx.lineWidth = lerp(2.2, 8.5, m);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(246, 240, 224, 0.9)';
    ctx.lineWidth = lerp(0.8, 2.2, m);
    ctx.setLineDash([lerp(5, 10, m), lerp(7, 13, m)]);
    ctx.stroke();
    ctx.setLineDash([]);
  };
  for (const r of [2, 4]) {
    const pts = [];
    for (let i = 0; i < COLS; i++) pts.push(cellCenter(i, r, m));
    strokeRail(pts);
  }
  {
    const pts = [];
    for (let j = 0; j < ROWS; j++) pts.push(cellCenter(3, j, m));
    strokeRail(pts);
  }
  ctx.restore();

  // Coastline of the morphed country.
  tracePath(ringPx);
  ctx.closePath();
  ctx.strokeStyle = css(COAST, 1);
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Ghost of the old survey outline, plus its caption.
  if (ghostA > 0.02) {
    ctx.save();
    ctx.setLineDash([7, 6]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = css(GHOST, ghostA);
    tracePath(ring.map(([i, j]) => vertAt(i, j, 0)));
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
    let topY = 1e9;
    let topX = 0;
    for (const [i, j] of ring) {
      const g = geo[i][j];
      if (g.y < topY) {
        topY = g.y;
        const px = vertAt(i, j, 0);
        topX = px[0];
      }
    }
    const gy = box.y + topY * box.h + 22;
    ctx.font = 'italic 500 12px Lora, Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = css(GHOST, ghostA);
    ctx.fillText('survey outline · 1936', topX, gy);
  }

  // Capital: fixed at its survey position, starred.
  const capPx = vertAt(CAP_I, CAP_J, m);
  ctx.beginPath();
  ctx.arc(capPx[0], capPx[1], 20, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(240, 232, 210, 0.55)';
  ctx.fill();
  starPath(capPx[0], capPx[1], 13, 5.5, 5, -Math.PI / 2);
  ctx.fillStyle = '#c9962a';
  ctx.fill();
  ctx.strokeStyle = '#6e4a12';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  label('CALDERA · CAPITAL', capPx[0] + 20, capPx[1] + 32, '700 13px Inter, sans-serif', '#3a2d16');

  for (const city of CITIES) {
    const [x, y] = vertAt(city.i, city.j, m);
    ctx.beginPath();
    ctx.arc(x, y, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = '#3a2d16';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, 6.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(58, 45, 22, 0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    label(city.name, x + city.dx, y + city.dy, '600 12.5px Inter, sans-serif', '#3a2d16');
  }

  // Hours legend, chromatic scale matching the district fills.
  if (legendA > 0.02) {
    const lw = 226;
    const lh = 64;
    const lx = box.x + box.w - lw - 14;
    const ly = box.y + box.h - lh - 12;
    ctx.globalAlpha = legendA;
    ctx.beginPath();
    ctx.roundRect(lx, ly, lw, lh, 8);
    ctx.fillStyle = 'rgba(245, 238, 221, 0.95)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(70, 56, 32, 0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#463a24';
    ctx.font = '600 10.5px Inter, sans-serif';
    ctx.textAlign = 'left';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1.5px';
    ctx.fillText('HOURS FROM CALDERA', lx + 12, ly + 19);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    const gx = lx + 12;
    const gy = ly + 27;
    const gw = lw - 72;
    const grad = ctx.createLinearGradient(gx, 0, gx + gw, 0);
    grad.addColorStop(0, css(RAMP_NEAR));
    grad.addColorStop(1, css(RAMP_FAR));
    ctx.fillStyle = grad;
    ctx.fillRect(gx, gy, gw, 7);
    ctx.strokeStyle = 'rgba(70, 56, 32, 0.45)';
    ctx.strokeRect(gx + 0.5, gy + 0.5, gw - 1, 6);
    ctx.font = '500 10.5px Inter, sans-serif';
    ctx.textAlign = 'center';
    for (const h of [1, 3, 6, 9]) {
      const tx = gx + gw * Math.pow(clamp01((h - 0.6) / (FAR_HOURS - 0.6)), 0.85);
      ctx.beginPath();
      ctx.moveTo(tx, gy + 8);
      ctx.lineTo(tx, gy + 12);
      ctx.strokeStyle = 'rgba(70, 56, 32, 0.6)';
      ctx.stroke();
      ctx.fillStyle = '#463a24';
      ctx.fillText(`${h}h`, tx, gy + 24);
    }
    ctx.globalAlpha = 1;
  }

  // Readouts, derived from the drawn state.
  const mode = p < 0.42 ? 'GEOGRAPHIC SURVEY' : p < 0.62 ? 'REPROJECTING' : 'TRAVEL-TIME GRID';
  const warp = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
  if (mode !== lastMode) {
    modeEl.textContent = mode;
    lastMode = mode;
  }
  if (warp !== lastWarp) {
    warpEl.textContent = warp;
    lastWarp = warp;
  }
}

function frame() {
  draw(state.p);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
