/**
 * Pounce bag. A pricked cartoon lies over fresh plaster; scroll walks the pounce bag across
 * it in serpentine passes, dusting charcoal through the holes — the ledger counts the holes
 * the bag has actually passed. The lower sheet peels back to show the dotted outline, the
 * upper half is dusted under the paper, the flap lifts away into a roll, and the tones
 * develop between the contours, lower half first. Dust puffs ride with the bag; every frame
 * is a pure function of (progress, clock).
 */

// --- Tunables ---------------------------------------------------------------------------------
const WALL = { x0: 0.42, y0: 0.05, x1: 0.975, y1: 0.95 }; // the intonaco panel
const SHEET = { x0: 0.45, y0: 0.08, x1: 0.955, y1: 0.92 }; // the cartoon sheet on the wall
const DRAW = { x0: 0.475, y0: 0.16, x1: 0.93, y1: 0.84 }; // drawing box inside the sheet
const SWEEP_LOW = [0.13, 0.36]; // progress span of the bag's pass over the lower half
const SWEEP_UP = [0.46, 0.72]; // the pass over the upper half, under the paper
const PEEL = [0.36, 0.55]; // the lower sheet peels back, cover line bottom -> 0.52
const LIFT = [0.72, 0.8]; // the remaining flap lifts away into a roll
const TONE_LOW = [0.58, 0.84]; // tones develop, lower half first
const TONE_UP = [0.7, 0.96];
const ROWS_LOW = [0.7, 0.58, 0.46]; // bag rows, fraction of sheet height
const ROWS_UP = [0.34, 0.22, 0.1];
const HOLE_GAP = 13; // px between prick holes along a drawn line
const BAG_R = 34; // pounce bag radius
const DUST = '#38322c';
// ---------------------------------------------------------------------------------------------

// The cartoon: a classical profile, drawn in fractions of the drawing box.
const PATHS = {
  profile: [
    [0.318, 0.205], [0.302, 0.268], [0.294, 0.33], [0.3, 0.362], [0.285, 0.373],
    [0.247, 0.448], [0.23, 0.481], [0.254, 0.504], [0.263, 0.521], [0.253, 0.544],
    [0.263, 0.571], [0.284, 0.614], [0.302, 0.645], [0.352, 0.668], [0.422, 0.683],
    [0.5, 0.688], [0.575, 0.672], [0.618, 0.632],
  ],
  hair: [
    [0.318, 0.205], [0.332, 0.152], [0.418, 0.116], [0.52, 0.098], [0.615, 0.126],
    [0.692, 0.196], [0.732, 0.3], [0.726, 0.418], [0.69, 0.518], [0.652, 0.608],
    [0.626, 0.66],
  ],
  strand1: [[0.52, 0.118], [0.582, 0.22], [0.602, 0.34]],
  strand2: [[0.452, 0.138], [0.52, 0.26], [0.552, 0.4]],
  strand3: [[0.632, 0.198], [0.662, 0.32], [0.642, 0.46]],
  brow: [[0.326, 0.366], [0.362, 0.354], [0.424, 0.35]],
  eye: [[0.336, 0.398], [0.396, 0.392], [0.416, 0.402]],
  nostril: [[0.262, 0.492], [0.276, 0.5]],
  lips: [[0.263, 0.544], [0.3, 0.542]],
  ear: [[0.586, 0.442], [0.616, 0.428], [0.626, 0.468], [0.6, 0.504], [0.578, 0.49]],
  neckF: [[0.352, 0.668], [0.376, 0.718], [0.396, 0.778]],
  neckB: [[0.626, 0.66], [0.638, 0.718], [0.648, 0.778]],
  shF: [[0.396, 0.778], [0.33, 0.822], [0.24, 0.856], [0.148, 0.878]],
  shB: [[0.648, 0.778], [0.72, 0.816], [0.822, 0.846], [0.922, 0.868]],
  fold1: [[0.42, 0.802], [0.452, 0.862], [0.432, 0.922]],
  fold2: [[0.52, 0.812], [0.552, 0.872], [0.542, 0.932]],
  fold3: [[0.62, 0.802], [0.662, 0.862], [0.652, 0.922]],
};
const SKIN = [
  [0.318, 0.205], [0.302, 0.268], [0.294, 0.33], [0.3, 0.362], [0.285, 0.373],
  [0.247, 0.448], [0.23, 0.481], [0.254, 0.504], [0.263, 0.521], [0.253, 0.544],
  [0.263, 0.571], [0.284, 0.614], [0.302, 0.645], [0.352, 0.668], [0.376, 0.718],
  [0.396, 0.778], [0.46, 0.84], [0.52, 0.8], [0.58, 0.84], [0.648, 0.778],
  [0.638, 0.718], [0.626, 0.66], [0.618, 0.632], [0.6, 0.55], [0.575, 0.44],
  [0.56, 0.34], [0.52, 0.26], [0.46, 0.19], [0.4, 0.162], [0.345, 0.175],
];
const HAIR = [
  [0.318, 0.205], [0.332, 0.152], [0.418, 0.116], [0.52, 0.098], [0.615, 0.126],
  [0.692, 0.196], [0.732, 0.3], [0.726, 0.418], [0.69, 0.518], [0.652, 0.608],
  [0.626, 0.66], [0.618, 0.632], [0.6, 0.55], [0.575, 0.44], [0.56, 0.34],
  [0.52, 0.26], [0.46, 0.19], [0.4, 0.162], [0.345, 0.175],
];
const DRAPE = [
  [0.1, 0.9], [0.148, 0.878], [0.24, 0.856], [0.33, 0.822], [0.396, 0.778],
  [0.46, 0.84], [0.52, 0.8], [0.58, 0.84], [0.648, 0.778], [0.72, 0.816],
  [0.822, 0.846], [0.922, 0.868], [0.96, 0.9],
];

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const prickedEl = document.querySelector('[data-pricked]');
const dustedEl = document.querySelector('[data-dusted]');
const tonesEl = document.querySelector('[data-tones]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 2;
let H = 2;
let wallC, sheetC, dustC, devC;
let holes = [];
let sweepLow, sweepUp;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => {
  t = clamp(t);
  return t * t * (3 - 2 * t);
};
const frac = (v) => v - Math.floor(v);
const inSpan = (p, span) => p >= span[0] && p <= span[1];
const spanU = (p, span) => clamp((p - span[0]) / (span[1] - span[0]));

function progress() {
  const doc = document.documentElement;
  return clamp(window.scrollY / Math.max(1, doc.scrollHeight - window.innerHeight));
}

// drawing-box fraction -> px
const px = (f) => [DRAW.x0 * W + f[0] * (DRAW.x1 - DRAW.x0) * W, DRAW.y0 * H + f[1] * (DRAW.y1 - DRAW.y0) * H];

function trace(c, pts) {
  c.beginPath();
  pts.forEach((f, i) => {
    const [x, y] = px(f);
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  });
}

function fillPoly(c, pts, color) {
  c.fillStyle = color;
  trace(c, pts);
  c.closePath();
  c.fill();
}

function layer() {
  const off = document.createElement('canvas');
  off.width = Math.max(2, Math.round(W));
  off.height = Math.max(2, Math.round(H));
  return off;
}

function buildWall() {
  wallC = layer();
  const c = wallC.getContext('2d');
  let s = 911;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  c.fillStyle = '#ece1cc';
  c.fillRect(0, 0, W, H);
  const wx = WALL.x0 * W;
  const wy = WALL.y0 * H;
  const ww = (WALL.x1 - WALL.x0) * W;
  const wh = (WALL.y1 - WALL.y0) * H;
  c.fillStyle = '#e9dcc0';
  c.fillRect(wx, wy, ww, wh);
  for (let i = 0; i < 420; i++) {
    c.globalAlpha = 0.03;
    c.fillStyle = rnd() > 0.5 ? '#d6c6a2' : '#f4ead4';
    c.beginPath();
    c.arc(wx + rnd() * ww, wy + rnd() * wh, 6 + rnd() * 22, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
  const shade = c.createLinearGradient(0, wy, 0, wy + 46);
  shade.addColorStop(0, 'rgba(120, 96, 60, 0.10)');
  shade.addColorStop(1, 'rgba(120, 96, 60, 0)');
  c.fillStyle = shade;
  c.fillRect(wx, wy, ww, 46);
  c.strokeStyle = '#c3ad82';
  c.lineWidth = 2;
  c.strokeRect(wx + 1, wy + 1, ww - 2, wh - 2);
}

function buildSheet() {
  sheetC = layer();
  const c = sheetC.getContext('2d');
  const sx = SHEET.x0 * W;
  const sy = SHEET.y0 * H;
  const sw = (SHEET.x1 - SHEET.x0) * W;
  const sh = (SHEET.y1 - SHEET.y0) * H;

  c.fillStyle = 'rgba(246, 238, 221, 0.93)';
  c.fillRect(sx, sy, sw, sh);
  c.strokeStyle = 'rgba(150, 122, 78, 0.5)';
  c.lineWidth = 1.5;
  c.strokeRect(sx + 1, sy + 1, sw - 2, sh - 2);

  // paste marks at the corners
  c.fillStyle = 'rgba(138, 111, 74, 0.14)';
  [
    [sx + 14, sy + 14, -0.18],
    [sx + sw - 44, sy + 14, 0.22],
    [sx + 14, sy + sh - 34, 0.16],
    [sx + sw - 44, sy + sh - 34, -0.24],
  ].forEach(([x, y, a]) => {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.fillRect(0, 0, 30, 20);
    c.restore();
  });

  // the drawn lines of the cartoon
  c.strokeStyle = 'rgba(107, 74, 44, 0.85)';
  c.lineWidth = 1.5;
  Object.values(PATHS).forEach((pts) => {
    trace(c, pts);
    c.stroke();
  });

  // prick holes along every line
  holes.forEach((h) => {
    c.fillStyle = '#e7dabf';
    c.beginPath();
    c.arc(h.x, h.y, 2.1, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(96, 74, 44, 0.55)';
    c.lineWidth = 1;
    c.beginPath();
    c.arc(h.x, h.y, 2.1, 0, Math.PI * 2);
    c.stroke();
  });
}

function buildDust() {
  dustC = layer();
  const c = dustC.getContext('2d');
  let s = 313;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  holes.forEach((h) => {
    const g = c.createRadialGradient(h.x, h.y, 0, h.x, h.y, 3.4);
    g.addColorStop(0, 'rgba(56, 50, 44, 0.92)');
    g.addColorStop(1, 'rgba(56, 50, 44, 0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(h.x, h.y, 3.4, 0, Math.PI * 2);
    c.fill();
    for (let k = 0; k < 2; k++) {
      const a = rnd() * Math.PI * 2;
      const d = 3 + rnd() * 5;
      c.globalAlpha = 0.5;
      c.fillStyle = DUST;
      c.beginPath();
      c.arc(h.x + Math.cos(a) * d, h.y + Math.sin(a) * d, 0.6 + rnd() * 0.7, 0, Math.PI * 2);
      c.fill();
    }
  });
  c.globalAlpha = 1;
}

function buildDeveloped() {
  devC = layer();
  const c = devC.getContext('2d');
  const dx0 = DRAW.x0 * W;
  const dy0 = DRAW.y0 * H;
  const dw = (DRAW.x1 - DRAW.x0) * W;
  const dh = (DRAW.y1 - DRAW.y0) * H;

  // painted ground panel behind the whole figure, so no hard edge crosses the face
  c.fillStyle = 'rgba(201, 177, 132, 0.35)';
  c.fillRect(dx0 - 14, dy0 - 20, dw + 28, dh + 44);
  c.strokeStyle = 'rgba(150, 122, 78, 0.2)';
  c.lineWidth = 2;
  c.strokeRect(dx0 - 14, dy0 - 20, dw + 28, dh + 44);

  // tone fills, plaster-washed
  fillPoly(c, SKIN, 'rgba(217, 168, 119, 0.92)');
  fillPoly(c, HAIR, 'rgba(74, 48, 32, 0.94)');
  fillPoly(c, DRAPE, 'rgba(138, 53, 36, 0.9)');
  c.strokeStyle = 'rgba(106, 36, 24, 0.6)';
  c.lineWidth = 6;
  [PATHS.fold1, PATHS.fold2, PATHS.fold3].forEach((pts) => {
    trace(c, pts);
    c.stroke();
  });
  c.strokeStyle = 'rgba(164, 76, 48, 0.6)';
  c.lineWidth = 2;
  [PATHS.fold1, PATHS.fold2, PATHS.fold3].forEach((pts) => {
    trace(c, pts);
    c.stroke();
  });

  // shading, clipped to the skin
  c.save();
  trace(c, SKIN);
  c.closePath();
  c.clip();
  let sh = c.createRadialGradient(...px([0.33, 0.46]), 8, ...px([0.33, 0.46]), 78);
  sh.addColorStop(0, 'rgba(192, 138, 90, 0.32)');
  sh.addColorStop(1, 'rgba(192, 138, 90, 0)');
  c.fillStyle = sh;
  c.fillRect(dx0, dy0, dw, dh);
  sh = c.createRadialGradient(...px([0.42, 0.71]), 8, ...px([0.42, 0.71]), 88);
  sh.addColorStop(0, 'rgba(138, 90, 50, 0.3)');
  sh.addColorStop(1, 'rgba(138, 90, 50, 0)');
  c.fillStyle = sh;
  c.fillRect(dx0, dy0, dw, dh);
  c.strokeStyle = 'rgba(138, 90, 50, 0.32)';
  c.lineWidth = 3;
  c.beginPath();
  const [nsx, nsy] = px([0.298, 0.375]);
  const [nex, ney] = px([0.288, 0.472]);
  c.moveTo(nsx, nsy);
  c.lineTo(nex, ney);
  c.stroke();
  c.restore();

  // hair shine
  c.save();
  trace(c, HAIR);
  c.closePath();
  c.clip();
  c.strokeStyle = 'rgba(109, 75, 46, 0.5)';
  c.lineWidth = 5;
  [PATHS.strand1, PATHS.strand2, PATHS.strand3].forEach((pts) => {
    trace(c, pts);
    c.stroke();
  });
  c.restore();

  // details: eye, brow, nostril, lips, ear
  const [ix, iy] = px([0.375, 0.398]);
  c.fillStyle = '#2b1c12';
  c.beginPath();
  c.arc(ix, iy, 4.5, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#3a2a1c';
  c.lineWidth = 2.4;
  [PATHS.brow, PATHS.nostril, PATHS.lips, PATHS.ear].forEach((pts) => {
    trace(c, pts);
    c.stroke();
  });

  // contours over the fills
  c.strokeStyle = 'rgba(58, 42, 28, 0.82)';
  c.lineWidth = 1.8;
  [PATHS.profile, PATHS.hair, PATHS.neckF, PATHS.neckB, PATHS.shF, PATHS.shB].forEach((pts) => {
    trace(c, pts);
    c.stroke();
  });
}

function buildSweep(rows) {
  const margin = (SHEET.x1 - SHEET.x0) * W * 0.03;
  const x0 = SHEET.x0 * W + margin;
  const x1 = SHEET.x1 * W - margin;
  const rowW = x1 - x0;
  const turn = (SHEET.y1 - SHEET.y0) * H * 0.12;
  const segs = [];
  let total = 0;
  rows.forEach((rf, i) => {
    const y = SHEET.y0 * H + rf * (SHEET.y1 - SHEET.y0) * H;
    const a = i % 2 === 0 ? x0 : x1;
    const b = i % 2 === 0 ? x1 : x0;
    segs.push({ ax: a, ay: y, bx: b, by: y, len: rowW, at: total });
    total += rowW;
    if (i < rows.length - 1) {
      const y2 = SHEET.y0 * H + rows[i + 1] * (SHEET.y1 - SHEET.y0) * H;
      segs.push({ ax: b, ay: y, bx: b, by: y2, len: turn, at: total });
      total += turn;
    }
  });
  return { segs, total, rowW, turn, x0, x1 };
}

function posAt(sw, s) {
  s = clamp(s, 0, sw.total - 0.001);
  let seg = sw.segs[0];
  for (const g of sw.segs) {
    if (s >= g.at) seg = g;
    else break;
  }
  const u = (s - seg.at) / seg.len;
  return { x: seg.ax + (seg.bx - seg.ax) * u, y: seg.ay + (seg.by - seg.ay) * u };
}

function collectHoles() {
  holes = [];
  let s = 77;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  Object.values(PATHS).forEach((pts) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = px(pts[i]);
      const [bx, by] = px(pts[i + 1]);
      const len = Math.hypot(bx - ax, by - ay);
      const n = Math.max(1, Math.round(len / HOLE_GAP));
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) / n;
        holes.push({
          x: ax + (bx - ax) * u + (rnd() - 0.5) * 1.6,
          y: ay + (by - ay) * u + (rnd() - 0.5) * 1.6,
        });
      }
    }
  });
  const lowY = ROWS_LOW.map((rf) => SHEET.y0 * H + rf * (SHEET.y1 - SHEET.y0) * H);
  const upY = ROWS_UP.map((rf) => SHEET.y0 * H + rf * (SHEET.y1 - SHEET.y0) * H);
  holes.forEach((h) => {
    const dLow = Math.min(...lowY.map((y) => Math.abs(y - h.y)));
    const dUp = Math.min(...upY.map((y) => Math.abs(y - h.y)));
    const inLow = dLow <= dUp;
    const rows = inLow ? lowY : upY;
    const sw = inLow ? sweepLow : sweepUp;
    let ri = 0;
    rows.forEach((y, i) => {
      if (Math.abs(y - h.y) < Math.abs(rows[ri] - h.y)) ri = i;
    });
    const dir = ri % 2 === 0 ? 1 : -1;
    const along = dir === 1 ? h.x - sw.x0 : sw.x1 - h.x;
    h.region = inLow ? 'L' : 'U';
    h.sHole = ri * (sw.rowW + sw.turn) + clamp(along, 0, sw.rowW) - 14;
  });
}

function isDusted(h, p) {
  const span = h.region === 'L' ? SWEEP_LOW : SWEEP_UP;
  if (p < span[0]) return false;
  const sw = h.region === 'L' ? sweepLow : sweepUp;
  return spanU(p, span) * sw.total >= h.sHole;
}

function layout() {
  W = Math.max(320, window.innerWidth);
  H = Math.max(240, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  sweepLow = buildSweep(ROWS_LOW);
  sweepUp = buildSweep(ROWS_UP);
  buildWall();
  collectHoles();
  buildSheet();
  buildDust();
  buildDeveloped();
}

function curlAt(c, x, y, w) {
  const sh = c.createLinearGradient(0, y, 0, y + 30);
  sh.addColorStop(0, 'rgba(50, 34, 16, 0.2)');
  sh.addColorStop(1, 'rgba(50, 34, 16, 0)');
  c.fillStyle = sh;
  c.fillRect(x, y, w, 30);
  const g = c.createLinearGradient(0, y - 16, 0, y);
  g.addColorStop(0, '#f6eeda');
  g.addColorStop(1, '#cdbb97');
  c.fillStyle = g;
  c.fillRect(x, y - 16, w, 16);
  c.strokeStyle = 'rgba(120, 92, 52, 0.45)';
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x + w, y);
  c.stroke();
}

function bagAt(p) {
  const rest = { x: W * 0.94, y: H * 0.865 };
  if (p < SWEEP_LOW[0]) return rest;
  if (inSpan(p, SWEEP_LOW)) return posAt(sweepLow, spanU(p, SWEEP_LOW) * sweepLow.total);
  if (p < SWEEP_UP[0]) {
    const u = smooth((p - SWEEP_LOW[1]) / (SWEEP_UP[0] - SWEEP_LOW[1]));
    const from = posAt(sweepLow, sweepLow.total);
    const to = posAt(sweepUp, 0);
    return { x: lerp(from.x, to.x, u), y: lerp(from.y, to.y, u) - Math.sin(u * Math.PI) * 46 };
  }
  if (inSpan(p, SWEEP_UP)) return posAt(sweepUp, spanU(p, SWEEP_UP) * sweepUp.total);
  const u = smooth((p - SWEEP_UP[1]) / 0.1);
  const from = posAt(sweepUp, sweepUp.total);
  return { x: lerp(from.x, rest.x, Math.min(1, u)), y: lerp(from.y, rest.y, Math.min(1, u)) };
}

function drawPuff(pos, t) {
  const hz = ctx.createRadialGradient(pos.x, pos.y - 10, 6, pos.x, pos.y - 10, 95);
  hz.addColorStop(0, 'rgba(64, 56, 48, 0.2)');
  hz.addColorStop(1, 'rgba(64, 56, 48, 0)');
  ctx.fillStyle = hz;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y - 10, 95, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 46; i++) {
    const sd = frac(Math.sin(i * 127.1) * 43758.5453);
    const sd2 = frac(Math.sin(i * 311.7) * 12543.21);
    const ph = frac(t * (0.25 + sd * 0.4) + sd2);
    const ang = sd * Math.PI * 2;
    const dist = 14 + sd2 * 70;
    ctx.globalAlpha = (1 - ph) * 0.55;
    ctx.fillStyle = DUST;
    ctx.beginPath();
    ctx.arc(
      pos.x + Math.cos(ang) * dist + (ph - 0.5) * (sd - 0.5) * 120,
      pos.y - 12 + Math.sin(ang) * dist * 0.55 - ph * 34,
      0.8 + sd * 1.5,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawBag(pos, t, p) {
  const sweeping = inSpan(p, SWEEP_LOW) || inSpan(p, SWEEP_UP) || (p > SWEEP_LOW[1] && p < SWEEP_UP[0]);
  const bob = sweeping ? Math.sin(t * 7.3) * 2.2 : Math.sin(t * 1.4) * 0.8;
  const squash = sweeping ? 1 + 0.06 * Math.sin(t * 9) : 1;
  ctx.fillStyle = 'rgba(50, 34, 16, 0.16)';
  ctx.beginPath();
  ctx.ellipse(pos.x, pos.y + BAG_R * 0.95, BAG_R * 0.8, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(pos.x, pos.y + bob);
  ctx.rotate(Math.sin(pos.x * 0.02) * 0.1);
  ctx.scale(1, squash);
  const g = ctx.createRadialGradient(-BAG_R * 0.3, -BAG_R * 0.35, 4, 0, 0, BAG_R * 1.15);
  g.addColorStop(0, '#57504a');
  g.addColorStop(0.55, '#3d3733');
  g.addColorStop(1, '#26211e');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-BAG_R, BAG_R * 0.25);
  ctx.bezierCurveTo(-BAG_R * 1.05, -BAG_R * 0.55, -BAG_R * 0.5, -BAG_R * 0.9, 0, -BAG_R * 0.8);
  ctx.bezierCurveTo(BAG_R * 0.55, -BAG_R * 0.88, BAG_R * 1.05, -BAG_R * 0.5, BAG_R, BAG_R * 0.2);
  ctx.bezierCurveTo(BAG_R * 0.9, BAG_R * 0.75, BAG_R * 0.3, BAG_R * 0.95, 0, BAG_R * 0.92);
  ctx.bezierCurveTo(-BAG_R * 0.4, BAG_R * 0.95, -BAG_R * 0.9, BAG_R * 0.7, -BAG_R, BAG_R * 0.25);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-BAG_R * 0.4, -BAG_R * 0.5);
  ctx.quadraticCurveTo(-BAG_R * 0.1, 0, -BAG_R * 0.3, BAG_R * 0.7);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(BAG_R * 0.35, -BAG_R * 0.45);
  ctx.quadraticCurveTo(BAG_R * 0.15, BAG_R * 0.1, BAG_R * 0.3, BAG_R * 0.72);
  ctx.stroke();
  ctx.fillStyle = '#2c2622';
  ctx.beginPath();
  ctx.moveTo(-7, -BAG_R * 0.78);
  ctx.lineTo(7, -BAG_R * 0.78);
  ctx.lineTo(3.5, -BAG_R * 1.02);
  ctx.lineTo(-3.5, -BAG_R * 1.02);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8a6f3f';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-7, -BAG_R * 0.8);
  ctx.lineTo(7, -BAG_R * 0.8);
  ctx.stroke();
  ctx.fillStyle = '#4a4038';
  ctx.beginPath();
  ctx.arc(0, -BAG_R * 1.1, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (sweeping) drawPuff(pos, t);
}

function drawRoll(alpha) {
  const x = W * 0.935;
  const yTop = H * 0.3;
  const len = H * 0.3;
  const rw = 26;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(50, 34, 16, 0.14)';
  ctx.beginPath();
  ctx.ellipse(x + 8, yTop + len + 8, rw * 0.9, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(x - rw / 2, 0, x + rw / 2, 0);
  g.addColorStop(0, '#e8dcc0');
  g.addColorStop(0.5, '#f6eeda');
  g.addColorStop(1, '#c9b78f');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x - rw / 2, yTop, rw, len, 12);
  ctx.fill();
  ctx.strokeStyle = '#a8905f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let a = 0; a < 4.2; a += 0.15) {
    const r = 2 + a * 2.6;
    const x2 = x + Math.cos(a) * r;
    const y2 = yTop + 14 + Math.sin(a) * r;
    if (a === 0) ctx.moveTo(x2, y2);
    else ctx.lineTo(x2, y2);
  }
  ctx.stroke();
  ctx.strokeStyle = '#8a6f3f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - rw / 2 - 2, yTop + len * 0.55);
  ctx.lineTo(x + rw / 2 + 2, yTop + len * 0.55);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawMotes(t, alpha) {
  for (let i = 0; i < 16; i++) {
    const sd = frac(Math.sin(i * 91.3) * 43758.5);
    const x = W * (0.47 + sd * 0.46);
    const y = H * 0.22 + frac(sd * 7.7) * H * 0.6 + ((t * (6 + sd * 10)) % (H * 0.6));
    ctx.globalAlpha = alpha * (0.25 + 0.15 * Math.sin(t * 1.3 + i));
    ctx.fillStyle = DUST;
    ctx.beginPath();
    ctx.arc(x, y, 1 + sd, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function render(nowMs) {
  const t = nowMs / 1000;
  const p = progress();
  const sheetPx = {
    x: SHEET.x0 * W,
    y: SHEET.y0 * H,
    w: (SHEET.x1 - SHEET.x0) * W,
    h: (SHEET.y1 - SHEET.y0) * H,
  };
  const peelU = smooth((p - PEEL[0]) / (PEEL[1] - PEEL[0]));
  const liftU = smooth((p - LIFT[0]) / (LIFT[1] - LIFT[0]));
  const revealFrac = p < PEEL[0] ? 1 : p < LIFT[0] ? lerp(1, 0.52, peelU) : lerp(0.52, 0, liftU);
  const cutY = sheetPx.y + revealFrac * sheetPx.h;

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(wallC, 0, 0, W, H);

  // charcoal through the holes, revealed wherever the sheet has left
  if (revealFrac < 0.999) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(sheetPx.x, cutY, sheetPx.w, sheetPx.y + sheetPx.h - cutY);
    ctx.clip();
    ctx.drawImage(dustC, 0, 0, W, H);
    ctx.restore();
  }

  // tones develop between the outlines, lower half first
  const aLow = clamp((p - TONE_LOW[0]) / (TONE_LOW[1] - TONE_LOW[0]));
  const aUp = clamp((p - TONE_UP[0]) / (TONE_UP[1] - TONE_UP[0]));
  const midY = DRAW.y0 * H + (DRAW.y1 - DRAW.y0) * H * 0.52;
  if (aLow > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, midY, W, H - midY);
    ctx.clip();
    ctx.globalAlpha = aLow;
    ctx.drawImage(devC, 0, 0, W, H);
    ctx.restore();
  }
  if (aUp > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, midY);
    ctx.clip();
    ctx.globalAlpha = aUp;
    ctx.drawImage(devC, 0, 0, W, H);
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // the cartoon sheet, flat above the cover line, curling at it
  if (p < LIFT[1] && revealFrac > 0.001) {
    const lx = liftU * W * 0.42;
    const ly = -liftU * H * 0.1;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.globalAlpha = 1 - liftU;
    ctx.fillStyle = 'rgba(60, 42, 20, 0.12)';
    ctx.fillRect(sheetPx.x + 10, sheetPx.y + 12, sheetPx.w, Math.max(0, cutY - sheetPx.y));
    const flatH = Math.max(0, cutY - sheetPx.y);
    if (flatH > 0) ctx.drawImage(sheetC, 0, 0, W, cutY, 0, 0, W, cutY);
    if (flatH > 18) curlAt(ctx, sheetPx.x, cutY, sheetPx.w);
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  const rollA = clamp((p - LIFT[1]) / 0.06);
  if (rollA > 0) drawRoll(rollA);

  drawBag(bagAt(p), t, p);
  if (p > 0.9) drawMotes(t, clamp((p - 0.9) / 0.1));

  const dusted = holes.reduce((n, h) => n + (isDusted(h, p) ? 1 : 0), 0);
  prickedEl.textContent = String(holes.length);
  dustedEl.textContent = `${dusted}/${holes.length}`;
  tonesEl.textContent = `${Math.round(100 * clamp((p - TONE_LOW[0]) / (TONE_UP[1] - TONE_LOW[0])))}%`;
}

function frameLoop(now) {
  render(now);
  requestAnimationFrame(frameLoop);
}

layout();
render(performance.now());
requestAnimationFrame(frameLoop);
window.addEventListener('resize', layout);
