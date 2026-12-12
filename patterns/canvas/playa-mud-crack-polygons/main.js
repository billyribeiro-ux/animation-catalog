/**
 * Playa mud cracks. An irregular quad grid stands in for the clay plates. Scroll dries the
 * playa in scattered order, never as a front: cracks start at each edge midpoint and race
 * outward (which makes the T-junctions) from starts scattered over the whole sheet, each
 * plate then dries to brown on its own clock and insets toward its centroid, lifting a pale
 * rim off the deep shadow gap. Nothing keys off a plate's height. Every frame is a pure
 * function of scroll progress.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SEED = 4;
const COLS = 9; // plate columns across the frame
const ROWS = 7; // plate rows down the frame
const CRACK_AT = 0.03; // scroll progress where the first crack starts opening
const CRACK_SPREAD = 0.58; // scatter of crack starts over the playa
const CRACK_SPAN = 0.22; // scroll distance over which one crack finishes opening
const DRY_AT = 0.12; // scroll progress where the first plate starts to dry
const DRY_SPREAD = 0.52; // scatter of plate drying starts
const DRY_SPAN = 0.16; // scroll distance over which one plate dries
const CURL_LAG = 0.1; // a plate starts curling this long after its drying begins
const CURL_SPAN = 0.22; // scroll distance over which one plate finishes curling
const GAP_INK = '#2e1d10'; // colour of the deep shadow gap under the plates
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let plates = [];
let edges = [];
let salts = [];
let whiteSprite = null;

let seedN = SEED;
const rnd = () => {
  seedN = (seedN * 16807) % 2147483647;
  return seedN / 2147483647;
};
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (v) => 1 - (1 - clamp01(v)) * (1 - clamp01(v));
// hsl → rgb, so wet and dry clay can be mixed in RGB space: a hue-space lerp from the
// sky's blue to the clay's tan would run straight through green on the way.
function hslRgb(h, s, l) {
  s /= 100;
  l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}

function buildGrid() {
  seedN = SEED;
  const pts = [];
  for (let j = 0; j <= ROWS; j++) {
    const row = [];
    for (let i = 0; i <= COLS; i++) {
      const jx = i === 0 || i === COLS ? 0 : (rnd() - 0.5) * W * 0.028;
      const jy = j === 0 || j === ROWS ? 0 : (rnd() - 0.5) * H * 0.05;
      row.push([(i / COLS) * W + jx, (j / ROWS) * H + jy]);
    }
    pts.push(row);
  }
  edges = [];
  const mkEdge = (a, b) => {
    const mx = (a[0] + b[0]) / 2;
    const my = (a[1] + b[1]) / 2;
    return { a, b, mx, my, thr: CRACK_AT + rnd() * CRACK_SPREAD };
  };
  for (let j = 0; j <= ROWS; j++) for (let i = 0; i < COLS; i++) edges.push(mkEdge(pts[j][i], pts[j][i + 1]));
  for (let j = 0; j < ROWS; j++) for (let i = 0; i <= COLS; i++) edges.push(mkEdge(pts[j][i], pts[j + 1][i]));
  plates = [];
  for (let j = 0; j < ROWS; j++) {
    for (let i = 0; i < COLS; i++) {
      const corners = [pts[j][i], pts[j][i + 1], pts[j + 1][i + 1], pts[j + 1][i]];
      let minX = 1e9;
      let maxX = -1e9;
      let minY = 1e9;
      let maxY = -1e9;
      let sx = 0;
      let sy = 0;
      for (const [x, y] of corners) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
        sx += x;
        sy += y;
      }
      const dry = hslRgb(33, 36 + rnd() * 8, 26 + rnd() * 13);
      plates.push({
        corners,
        dryS: DRY_AT + rnd() * DRY_SPREAD,
        cx: sx / 4,
        cy: sy / 4,
        w: maxX - minX,
        h: maxY - minY,
        shade: rnd(),
        thrC: rnd(),
        dryR: dry[0],
        dryG: dry[1],
        dryB: dry[2],
        specks: [
          [rnd(), rnd()],
          [rnd(), rnd()],
          [rnd(), rnd()],
        ],
      });
    }
  }
  salts = [];
  for (let i = 0; i < 46; i++) salts.push([rnd(), rnd() * 0.85, 1 + rnd() * 2, rnd()]);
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

function tracePlate(pl, inset) {
  const f = 1 - inset;
  ctx.beginPath();
  for (let k = 0; k < 4; k++) {
    const X = pl.cx + (pl.corners[k][0] - pl.cx) * f;
    const Y = pl.cy + (pl.corners[k][1] - pl.cy) * f;
    if (k) ctx.lineTo(X, Y);
    else ctx.moveTo(X, Y);
  }
  ctx.closePath();
}

function blit(x, y, rx, ry, alpha) {
  ctx.globalAlpha = alpha;
  ctx.drawImage(whiteSprite, x - rx, y - ry, rx * 2, ry * 2);
  ctx.globalAlpha = 1;
}

function render(p) {
  ctx.fillStyle = GAP_INK;
  ctx.fillRect(0, 0, W, H);
  for (const pl of plates) {
    const d = clamp01((p - pl.dryS) / DRY_SPAN);
    const curl = clamp01((p - pl.dryS - CURL_LAG - pl.thrC * 0.08) / CURL_SPAN);
    const inset = curl * 0.06;
    const wet = 1 - d;
    // sky above, sun glare below: the reflection climbs from blue-grey to warm cream
    const wf = pl.cy / H;
    const wr = 111 + 113 * wf;
    const wgn = 132 + 90 * wf;
    const wb = 150 + 54 * wf;
    const r = Math.round(lerp(wr, pl.dryR, d));
    const g = Math.round(lerp(wgn, pl.dryG, d));
    const b = Math.round(lerp(wb, pl.dryB, d));
    tracePlate(pl, inset);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fill();
    if (d > 0.4) {
      ctx.fillStyle = `rgba(60,38,18,${(d - 0.4) * 0.5})`;
      for (const [sx, sy] of pl.specks) {
        ctx.fillRect(pl.cx + (sx - 0.5) * pl.w * 0.7, pl.cy + (sy - 0.5) * pl.h * 0.7, 2.2, 2.2);
      }
    }
    if (wet > 0.3) {
      tracePlate(pl, inset);
      ctx.strokeStyle = `rgba(72,96,102,${0.14 * wet})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    if (curl > 0.02) {
      tracePlate(pl, inset);
      ctx.strokeStyle = `rgba(30,18,8,${0.35 * curl})`;
      ctx.lineWidth = 5;
      ctx.stroke();
      tracePlate(pl, inset);
      ctx.strokeStyle = `rgba(240,222,184,${0.5 * curl})`;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
  }
  ctx.lineCap = 'round';
  for (const e of edges) {
    const reveal = clamp01((p - e.thr) / CRACK_SPAN);
    if (reveal <= 0) continue;
    const t = easeOut(reveal);
    ctx.strokeStyle = `rgba(40,26,13,${0.5 + 0.45 * reveal})`;
    ctx.lineWidth = 1.6 + 2.4 * reveal;
    ctx.beginPath();
    ctx.moveTo(e.mx - (e.mx - e.a[0]) * t, e.my - (e.my - e.a[1]) * t);
    ctx.lineTo(e.mx + (e.b[0] - e.mx) * t, e.my + (e.b[1] - e.my) * t);
    ctx.stroke();
  }
  const flood = clamp01(1 - p * 2.4);
  if (flood > 0.02) {
    blit(W * 0.35, H * 0.22, W * 0.3, H * 0.05, flood * 0.3);
    blit(W * 0.55, H * 0.45, W * 0.32, H * 0.05, flood * 0.24);
    blit(W * 0.6, H * 0.78, W * 0.28, H * 0.12, flood * 0.5);
  }
  const late = clamp01((p - 0.72) / 0.28);
  if (late > 0.02) {
    ctx.fillStyle = `rgba(246,240,226,${0.6 * late})`;
    for (const [sx, sy, sr, st] of salts) {
      if (st < late) ctx.fillRect(sx * W, sy * H, sr, sr);
    }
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
whiteSprite = makeSprite(128, [[0, 'rgba(255,255,255,0.85)'], [0.5, 'rgba(255,255,255,0.25)'], [1, 'rgba(255,255,255,0)']]);
requestAnimationFrame(frame);
