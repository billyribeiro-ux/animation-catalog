/**
 * Ice harvest block ramp.
 *
 * Scroll works a pond harvest: the scorer opens the grid keel by keel, bars groan the
 * blocks free, and the belt carries them up into the icehouse on shavings and straw.
 * The scene is a pure function of scroll progress; at the end the pond is a chessboard
 * of open black water and the store is packed solid.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 6; // blocks across the pond
const ROWS = 4; // blocks deep
const CUT_OPEN = 2.6; // keel lengths already cut when the page opens
const CUT_BY = 0.3; // progress by which the whole grid is cut
const OUT_FROM = 0.34; // progress where the first block leaves the ice
const OUT_SPAN = 0.62; // progress taken to clear every block
const ON_BELT = 2; // blocks shown riding the belt during the float
// ----------------------------------------------------------------------------------------------

const BLOCKS = COLS * ROWS;
const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const headEl = document.querySelector('[data-head]');
const subEl = document.querySelector('[data-sub]');

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

let W = 2;
let H = 2;
function layout() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(2, stage.clientWidth);
  H = Math.max(2, stage.clientHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function line(x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function quad(pts, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < 4; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fill();
}

// The pond: a big ice quad in perspective.
const POND = { nl: [0.035, 0.965], nr: [0.745, 0.965], fr: [0.615, 0.375], fl: [0.235, 0.375] };
function pondPoint(u, v) {
  const ax = lerp(POND.nl[0], POND.nr[0], u);
  const ay = lerp(POND.nl[1], POND.nr[1], u);
  const bx = lerp(POND.fl[0], POND.fr[0], u);
  const by = lerp(POND.fl[1], POND.fr[1], u);
  return [lerp(ax, bx, v) * W, lerp(ay, by, v) * H];
}

// Keels: the three long cuts first, then the cross cuts.
const KEELS = [];
for (let j = 1; j < ROWS; j++) KEELS.push({ across: true, k: j });
for (let i = 1; i < COLS; i++) KEELS.push({ across: false, k: i });
const KEEL_TOTAL = KEELS.length;
function keelEnds(keel) {
  return keel.across
    ? [pondPoint(0, keel.k / ROWS), pondPoint(1, keel.k / ROWS)]
    : [pondPoint(keel.k / COLS, 0), pondPoint(keel.k / COLS, 1)];
}
const cutDone = (p) => CUT_OPEN + clamp01(p / CUT_BY) * (KEEL_TOTAL - CUT_OPEN);
const removed = (p) => Math.floor(clamp01((p - OUT_FROM) / OUT_SPAN) * BLOCKS);

function drawWorker(x, y, hgt, pose) {
  ctx.strokeStyle = '#1d2a32';
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(2, hgt * 0.16);
  const hipY = y - hgt * 0.44;
  const lean = pose === 'push' ? hgt * 0.16 : 0;
  const stride = pose === 'walk' ? hgt * 0.16 : hgt * 0.07;
  line(x - stride * 0.7, hipY, x - stride, y);
  line(x + stride * 0.7, hipY, x + stride, y);
  line(x, hipY + 1, x + lean, hipY - hgt * 0.3);
  ctx.fillStyle = '#1d2a32';
  ctx.beginPath();
  ctx.arc(x + lean + hgt * 0.02, hipY - hgt * 0.4, Math.max(2.5, hgt * 0.1), 0, Math.PI * 2);
  ctx.fill();
  if (pose === 'pry') {
    ctx.strokeStyle = '#54422c';
    ctx.lineWidth = Math.max(2, hgt * 0.07);
    line(x - hgt * 0.15, y - hgt * 0.05, x + hgt * 0.5, y - hgt * 0.42);
  }
}

function drawScorer(A, B, q, persp) {
  const d = [B[0] - A[0], B[1] - A[1]];
  const t0 = Math.max(0, q - 0.2);
  const t1 = Math.min(1, q + 0.1);
  const P0 = [A[0] + d[0] * t0, A[1] + d[1] * t0];
  const P1 = [A[0] + d[0] * t1, A[1] + d[1] * t1];
  const beamW = Math.max(4, 9 * persp);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#5d4228';
  ctx.lineWidth = beamW;
  line(P0[0], P0[1] - 3, P1[0], P1[1] - 3);
  ctx.strokeStyle = '#242a30';
  ctx.lineWidth = Math.max(2, beamW * 0.4);
  line(P0[0], P0[1] + 2, P1[0], P1[1] + 2);
  const handleH = 26 * persp;
  ctx.strokeStyle = '#3f2e1a';
  ctx.lineWidth = Math.max(2, 4 * persp);
  line(P0[0], P0[1] - 6, P0[0], P0[1] - 6 - handleH);
  line(P1[0], P1[1] - 6, P1[0], P1[1] - 6 - handleH);
  ctx.lineWidth = Math.max(2, 3.5 * persp);
  line(P0[0], P0[1] - 6 - handleH, P1[0], P1[1] - 6 - handleH);
}

function iceBlock(x, y, w, h, rot) {
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  ctx.fillStyle = '#e2edf2';
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2;
  line(-w / 2, -h / 2, w / 2, -h / 2);
  line(-w / 2, -h / 2, -w / 2, h / 2);
  ctx.strokeStyle = 'rgba(96, 128, 146, 0.6)';
  line(w / 2, h / 2, w / 2, -h / 2);
  line(w / 2, h / 2, -w / 2, h / 2);
  ctx.restore();
}

const STRAW = [
  [0.08, -0.6, 26], [0.16, 0.5, 18], [0.27, -0.3, 30], [0.36, 0.6, 20],
  [0.47, -0.55, 24], [0.58, 0.35, 28], [0.68, -0.4, 18], [0.78, 0.55, 26], [0.9, -0.5, 20],
];

function draw() {
  const p = progress();
  const cut = cutDone(p);
  const n = removed(p);
  const beltN = n < BLOCKS ? Math.min(ON_BELT, n) : 0;
  const shedN = n - beltN;

  // Winter sky, snow ground, spruce line.
  const sky = ctx.createLinearGradient(0, 0, 0, 0.26 * H);
  sky.addColorStop(0, '#d6e2ea');
  sky.addColorStop(1, '#eef3f6');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, 0.26 * H + 1);
  ctx.fillStyle = '#edf2f5';
  ctx.fillRect(0, 0.24 * H, W, H - 0.24 * H);
  ctx.fillStyle = 'rgba(175, 190, 200, 0.45)';
  ctx.fillRect(0, 0.25 * H, W, 0.035 * H);
  ctx.fillStyle = '#243a40';
  for (let i = 0; i < 26; i++) {
    const tx = (0.01 + ((i * 137.5) % 100) / 100 * 0.98) * W;
    const th = (0.05 + ((i * 53) % 7) / 7 * 0.075) * H;
    const tw = th * 0.42;
    ctx.beginPath();
    ctx.moveTo(tx, 0.26 * H - th);
    ctx.lineTo(tx - tw / 2, 0.26 * H);
    ctx.lineTo(tx + tw / 2, 0.26 * H);
    ctx.closePath();
    ctx.fill();
  }

  // Pond ice with faint current streaks.
  quad([pondPoint(0, 0), pondPoint(1, 0), pondPoint(1, 1), pondPoint(0, 1)], '#dbe6ec');
  ctx.strokeStyle = 'rgba(157, 180, 192, 0.35)';
  ctx.lineWidth = 2;
  for (const [u0, u1, v] of [[0.05, 0.4, 0.2], [0.5, 0.95, 0.35], [0.15, 0.6, 0.62], [0.6, 0.98, 0.8]]) {
    const a = pondPoint(u0, v);
    const b = pondPoint(u1, v);
    line(a[0], a[1], b[0], b[1]);
  }

  // Cells: intact ice, a groaned-loose block, or open black water.
  for (let ri = 0; ri < ROWS; ri++) {
    for (let ci = 0; ci < COLS; ci++) {
      const c = [
        pondPoint(ci / COLS, ri / ROWS),
        pondPoint((ci + 1) / COLS, ri / ROWS),
        pondPoint((ci + 1) / COLS, (ri + 1) / ROWS),
        pondPoint(ci / COLS, (ri + 1) / ROWS),
      ];
      const order = (ROWS - 1 - ri) * COLS + ci;
      const cxm = (c[0][0] + c[1][0] + c[2][0] + c[3][0]) / 4;
      const cym = (c[0][1] + c[1][1] + c[2][1] + c[3][1]) / 4;
      const inset = c.map(([x, y]) => [x + (cxm - x) * 0.14, y + (cym - y) * 0.14]);
      if (order < n) {
        quad(inset, '#0e1e29');
        quad([inset[0], inset[1],
          [lerp(inset[1][0], inset[2][0], 0.28), lerp(inset[1][1], inset[2][1], 0.28)],
          [lerp(inset[0][0], inset[3][0], 0.28), lerp(inset[0][1], inset[3][1], 0.28)]], 'rgba(86, 122, 138, 0.55)');
        ctx.fillStyle = 'rgba(240, 248, 250, 0.5)';
        ctx.fillRect(cxm - (cxm - inset[0][0]) * 0.3, cym + (inset[3][1] - cym) * 0.35, 5, 3);
        ctx.fillRect(cxm + (inset[1][0] - cxm) * 0.3, cym + (inset[3][1] - cym) * 0.15, 4, 3);
      } else {
        const loose = n > 0 && order < n + COLS;
        if (loose) quad(inset, 'rgba(24, 38, 46, 0.55)');
        const dx = loose ? -(c[1][0] - c[0][0]) * 0.15 : 0;
        const dy = loose ? (c[3][1] - c[0][1]) * 0.17 : 0;
        const q = inset.map(([x, y]) => [x + dx, y + dy]);
        quad(q, ['#e2ecf1', '#d9e6ed', '#e8f1f4'][(ci + ri) % 3]);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.lineWidth = 1.5;
        line(q[0][0], q[0][1], q[1][0], q[1][1]);
        line(q[0][0], q[0][1], q[3][0], q[3][1]);
        ctx.strokeStyle = 'rgba(96, 128, 146, 0.6)';
        line(q[2][0], q[2][1], q[1][0], q[1][1]);
        line(q[2][0], q[2][1], q[3][0], q[3][1]);
      }
    }
  }

  // Pond rim.
  ctx.strokeStyle = 'rgba(120, 150, 165, 0.6)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(...pondPoint(0, 0));
  ctx.lineTo(...pondPoint(1, 0));
  ctx.lineTo(...pondPoint(1, 1));
  ctx.lineTo(...pondPoint(0, 1));
  ctx.closePath();
  ctx.stroke();

  // Cut keels, dark in the ice, with shavings at the blade.
  for (let k = 0; k < KEEL_TOTAL; k++) {
    const f = clamp01(cut - k);
    if (f <= 0) continue;
    const [A, B] = keelEnds(KEELS[k]);
    const vMid = KEELS[k].across ? KEELS[k].k / ROWS : 0.5;
    const P = [lerp(A[0], B[0], f), lerp(A[1], B[1], f)];
    ctx.strokeStyle = 'rgba(30, 46, 56, 0.85)';
    ctx.lineWidth = lerp(5, 2.2, vMid);
    ctx.lineCap = 'round';
    line(A[0], A[1], P[0], P[1]);
    if (f < 1) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      for (let s = 0; s < 5; s++) ctx.fillRect(P[0] - 14 + s * 6, P[1] - 8 - (s % 3) * 5, 4, 3);
    }
  }

  // The scorer: riding the keel it is cutting, then parked on the bank.
  const activeK = KEELS.findIndex((_, k) => clamp01(cut - k) < 1);
  if (activeK >= 0 && cut < KEEL_TOTAL + 0.001) {
    const [A, B] = keelEnds(KEELS[activeK]);
    const q = clamp01(cut - activeK);
    const vMid = KEELS[activeK].across ? KEELS[activeK].k / ROWS : 0.5;
    drawScorer(A, B, q, lerp(1, 0.5, vMid));
    const d = [B[0] - A[0], B[1] - A[1]];
    const P0 = [A[0] + d[0] * Math.max(0, q - 0.2), A[1] + d[1] * Math.max(0, q - 0.2)];
    const P1 = [A[0] + d[0] * Math.min(1, q + 0.1), A[1] + d[1] * Math.min(1, q + 0.1)];
    drawWorker(P0[0] + 8, P0[1] + 10, 0.078 * H, 'push');
    drawWorker(P1[0] + 8, P1[1] + 10, 0.078 * H, 'push');
  } else {
    ctx.save();
    ctx.translate(0.085 * W, 0.52 * H);
    ctx.rotate(-0.5);
    ctx.strokeStyle = '#5d4228';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    line(0, 0, 0.15 * W, 0);
    ctx.strokeStyle = '#242a30';
    ctx.lineWidth = 3;
    line(0, 4, 0.15 * W, 4);
    ctx.restore();
  }

  // Bars at the loose row while the float is on.
  if (n > 0 && n < BLOCKS) {
    const ri = ROWS - 1 - Math.floor(n / COLS);
    const cA = pondPoint(0.3 / COLS, Math.max(0, ri) / ROWS);
    drawWorker(cA[0] + 0.02 * W, cA[1] + 0.03 * H, 0.08 * H, 'pry');
  }

  // The belt: slatted chute on legs, dressed with straw and shavings.
  const A = pondPoint(0.92, 0.3);
  const B = [0.792 * W, 0.545 * H];
  const d = [B[0] - A[0], B[1] - A[1]];
  const dLen = Math.max(1, Math.hypot(d[0], d[1]));
  const dirU = [d[0] / dLen, d[1] / dLen];
  const perp = [-dirU[1], dirU[0]];
  const beltAngle = Math.atan2(d[1], d[0]);
  ctx.fillStyle = '#6b4f33';
  ctx.beginPath();
  const wA = 15;
  const wB = 9;
  ctx.moveTo(A[0] + perp[0] * wA, A[1] + perp[1] * wA);
  ctx.lineTo(B[0] + perp[0] * wB, B[1] + perp[1] * wB);
  ctx.lineTo(B[0] - perp[0] * wB, B[1] - perp[1] * wB);
  ctx.lineTo(A[0] - perp[0] * wA, A[1] - perp[1] * wA);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#4a3620';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(A[0] + perp[0] * wA, A[1] + perp[1] * wA);
  ctx.lineTo(B[0] + perp[0] * wB, B[1] + perp[1] * wB);
  ctx.moveTo(A[0] - perp[0] * wA, A[1] - perp[1] * wA);
  ctx.lineTo(B[0] - perp[0] * wB, B[1] - perp[1] * wB);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(40, 28, 16, 0.55)';
  ctx.lineWidth = 3;
  for (let t = 0.06; t < 0.97; t += 0.07) {
    const px = A[0] + d[0] * t;
    const py = A[1] + d[1] * t;
    const hw = lerp(wA, wB, t);
    line(px + perp[0] * hw, py + perp[1] * hw, px - perp[0] * hw, py - perp[1] * hw);
  }
  ctx.strokeStyle = '#3c2c1c';
  ctx.lineWidth = 4;
  for (const lt of [0.3, 0.62]) {
    const px = A[0] + d[0] * lt;
    const py = A[1] + d[1] * lt;
    line(px, py, px - 12, 0.86 * H);
    line(px, py, px + 12, 0.86 * H);
  }
  ctx.strokeStyle = '#d9b56a';
  ctx.lineWidth = 2;
  for (const [t, o, len] of STRAW) {
    const px = A[0] + d[0] * t + perp[0] * o * wA;
    const py = A[1] + d[1] * t + perp[1] * o * wA;
    line(px, py, px + dirU[0] * len, py + dirU[1] * len);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (const [t, o] of [[0.12, 0.3], [0.33, -0.4], [0.52, 0.45], [0.72, -0.25], [0.86, 0.35]]) {
    ctx.fillRect(A[0] + d[0] * t + perp[0] * o * wA, A[1] + d[1] * t + perp[1] * o * wA, 4, 3);
  }

  // Blocks riding the belt.
  for (let j = 0; j < beltN; j++) {
    const q = 0.4 + j * 0.34;
    const px = A[0] + d[0] * q;
    const py = A[1] + d[1] * q - lerp(15, 10, q);
    const s = lerp(46, 30, q);
    iceBlock(px, py, s, s * 0.62, beltAngle);
  }

  // The icehouse: plank walls, gable with snow, and the packed store.
  ctx.fillStyle = '#5a4632';
  ctx.fillRect(0.775 * W, 0.3 * H, 0.21 * W, 0.555 * H);
  ctx.strokeStyle = 'rgba(30, 22, 14, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 10; i++) line((0.775 + i * 0.021) * W, 0.3 * H, (0.775 + i * 0.021) * W, 0.855 * H);
  ctx.fillStyle = '#4a3826';
  ctx.beginPath();
  ctx.moveTo(0.755 * W, 0.3 * H);
  ctx.lineTo(1.005 * W, 0.3 * H);
  ctx.lineTo(0.88 * W, 0.185 * H);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#e8eef2';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(0.762 * W, 0.293 * H);
  ctx.lineTo(0.88 * W, 0.19 * H);
  ctx.lineTo(0.998 * W, 0.293 * H);
  ctx.stroke();
  ctx.font = `700 ${Math.round(0.048 * H)}px Inter, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8dfc8';
  ctx.fillText('ICE', 0.885 * W, 0.275 * H);
  // door opening and the stacked store
  const ox0 = 0.8 * W;
  const ox1 = 0.962 * W;
  const oy0 = 0.445 * H;
  const oy1 = 0.855 * H;
  ctx.fillStyle = '#141110';
  ctx.fillRect(ox0, oy0, ox1 - ox0, oy1 - oy0);
  const bw = (ox1 - ox0) / 8;
  const bh = (oy1 - oy0) / 3;
  for (let k = 0; k < shedN; k++) {
    const row = Math.floor(k / 8);
    const col = k % 8;
    iceBlock(ox0 + col * bw + bw / 2, oy1 - (row + 1) * bh + bh / 2, bw - 5, bh - 5, 0);
  }
  ctx.strokeStyle = '#2c2118';
  ctx.lineWidth = 5;
  ctx.strokeRect(ox0, oy0, ox1 - ox0, oy1 - oy0);
}

function updateDOM(p) {
  const cut = cutDone(p);
  const n = removed(p);
  if (cut < KEEL_TOTAL) {
    headEl.textContent = `CUTTING · KEEL ${Math.min(KEEL_TOTAL, Math.floor(cut) + 1)} OF ${KEEL_TOTAL}`;
    subEl.textContent = 'ice 22 cm — the grid opens keel by keel';
  } else if (n < BLOCKS) {
    const belt = Math.min(ON_BELT, n);
    headEl.textContent = `FLOATING · ${n} OF ${BLOCKS} OUT`;
    subEl.textContent = n > 0 ? `${n - belt} in the shed · ${belt} on the belt` : 'grid cut — the bars go in';
  } else {
    headEl.textContent = `HARVEST DONE · ${BLOCKS} IN STORE`;
    subEl.textContent = 'pond open to black water — the store is packed';
  }
}

function progress() {
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  return clamp01((window.scrollY || document.documentElement.scrollTop || 0) / max);
}

let lastP = -1;
function frame() {
  const p = progress();
  if (p !== lastP) {
    lastP = p;
    draw();
    updateDOM(p);
  }
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  layout();
  lastP = -1;
});
layout();
requestAnimationFrame(frame);
