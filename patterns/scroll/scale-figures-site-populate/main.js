/**
 * Site plan populated to true scale.
 *
 * A drafting sheet holds a bare plan: boundary, drives, courts and a street. As you scroll,
 * figures enter at true size — a person, a bicycle, a 12 m bus, a fire engine — each stamped
 * with its footprint, each court checked off as it proves itself, and the sheet ends with a
 * swept R 12.0 m turning circle around the largest vehicle. Everything is a pure function of
 * scroll progress, so the page settles the instant the scroll lands.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PERSON_WINDOW = [0.02, 0.17]; // scroll span of the person's walk-in
const BIKE_WINDOW = [0.21, 0.36]; // scroll span of the bicycle
const BUS_WINDOW = [0.41, 0.61]; // scroll span of the bus
const ENGINE_WINDOW = [0.65, 0.85]; // scroll span of the fire engine
const CIRCLE_FROM = 0.88; // the turning circle starts sweeping
const CIRCLE_TO = 0.97; // the turning circle closes
const CHECK_A = 0.4; // court A proves itself
const CHECK_B = 0.65; // court B proves itself
const CHECK_C = 0.9; // apron C proves itself
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const INK = '#20242b';
const INK_SOFT = 'rgba(32, 36, 43, 0.55)';
const RED = '#c8442a';
const PAPER = '#f1eee7';
const SANS = '"Inter Var", system-ui, sans-serif';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const panel = document.querySelector('.panel');
const stageEls = Array.from(document.querySelectorAll('[data-stage]'));
const placedEl = document.querySelector('[data-placed]');
const railEl = document.querySelector('[data-rail]');
const readoutEl = document.querySelector('[data-readout]');

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeOut = (t) => 1 - (1 - t) ** 3;

// Plan geometry in metres; the site is 28 x 22 m with the street along its south edge.
const SITE_W = 28;
const SITE_D = 22;
const PERSON_PATH = [
  [16.6, 23.6],
  [16.6, 15.2],
  [8.2, 11.5],
];
const BIKE_PATH = [
  [15.9, 23.6],
  [15.9, 14.6],
  [4.5, 12.8],
];
const BUS_PATH = [
  [-2, 18.5],
  [8, 18.5],
];
const ENGINE_PATH = [
  [26.05, 23.6],
  [26.05, 12],
  [19.75, 12],
];
const SCHEDULE = [
  { path: PERSON_PATH, window: PERSON_WINDOW, pre: 0.3, draw: drawPerson },
  { path: BIKE_PATH, window: BIKE_WINDOW, pre: 0, draw: drawBike },
  { path: BUS_PATH, window: BUS_WINDOW, pre: 0, draw: drawBus },
  { path: ENGINE_PATH, window: ENGINE_WINDOW, pre: 0, draw: drawEngine },
];

let W = 2;
let H = 2;
let U = 1;
let s = 20;
let siteX = 0;
let siteY = 0;
let region = { x0: 36, x1: 800, y0: 56, y1: 690 };
let progress = 0;
let needsDraw = true;

const M = (x, y) => [siteX + x * s, siteY + y * s];

function layout() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(2, window.innerWidth);
  H = Math.max(2, window.innerHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  U = Math.max(0.6, Math.min(W / 1280, H / 720));
  const box = panel.getBoundingClientRect();
  region = {
    x0: 36,
    x1: Math.max(500, box.left - 36),
    y0: 56,
    y1: H - 30,
  };
  s = Math.min((region.x1 - region.x0) / (SITE_W + 9), (region.y1 - region.y0) / (SITE_D + 7));
  siteX = region.x0 + (region.x1 - region.x0 - SITE_W * s) / 2;
  siteY = region.y0 + 26;
  needsDraw = true;
}

function pathPoint(path, t) {
  const segs = [];
  let total = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const l = Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]);
    segs.push(l);
    total += l;
  }
  if (total <= 0) {
    const last = path[path.length - 1];
    return { x: last[0], y: last[1], ang: 0 };
  }
  let remain = clamp01(t) * total;
  for (let i = 0; i < segs.length; i++) {
    const k = segs[i] > 0 ? Math.min(1, remain / segs[i]) : 1;
    if (remain <= segs[i] || i === segs.length - 1) {
      const ax = path[i][0];
      const ay = path[i][1];
      const bx = path[i + 1][0];
      const by = path[i + 1][1];
      return { x: ax + (bx - ax) * k, y: ay + (by - ay) * k, ang: Math.atan2(by - ay, bx - ax) };
    }
    remain -= segs[i];
  }
  const last = path[path.length - 1];
  const prev = path[path.length - 2];
  return { x: last[0], y: last[1], ang: Math.atan2(last[1] - prev[1], last[0] - prev[0]) };
}

// Stroke an open polyline up to a fraction t of its length.
function strokePartial(pts, t) {
  const n = pts.length;
  if (n < 2 || t <= 0) return;
  const segs = [];
  let total = 0;
  for (let i = 0; i < n - 1; i++) {
    const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    segs.push(l);
    total += l;
  }
  if (total <= 0) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  let remain = clamp01(t) * total;
  for (let i = 0; i < n - 1; i++) {
    const l = segs[i];
    if (remain >= l) {
      ctx.lineTo(pts[i + 1][0], pts[i + 1][1]);
      remain -= l;
    } else {
      const k = l > 0 ? remain / l : 0;
      ctx.lineTo(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k);
      remain = 0;
    }
  }
  ctx.stroke();
}

function drawGrid() {
  ctx.lineWidth = 1;
  for (let k = -7; k <= SITE_W + 8; k++) {
    const x = siteX + k * s;
    if (x < region.x0 - 4 || x > region.x1 + 4) continue;
    ctx.strokeStyle = k % 5 === 0 ? 'rgba(32, 36, 43, 0.1)' : 'rgba(32, 36, 43, 0.045)';
    ctx.beginPath();
    ctx.moveTo(x, region.y0);
    ctx.lineTo(x, region.y1);
    ctx.stroke();
  }
  for (let k = -7; k <= SITE_D + 8; k++) {
    const y = siteY + k * s;
    if (y < region.y0 - 4 || y > region.y1 + 4) continue;
    ctx.strokeStyle = k % 5 === 0 ? 'rgba(32, 36, 43, 0.1)' : 'rgba(32, 36, 43, 0.045)';
    ctx.beginPath();
    ctx.moveTo(region.x0, y);
    ctx.lineTo(region.x1, y);
    ctx.stroke();
  }
}

function drawStreet() {
  const y0 = siteY + SITE_D * s;
  const y1 = siteY + (SITE_D + 2.2) * s;
  ctx.fillStyle = '#e6e3da';
  ctx.fillRect(region.x0 + 4, y0, region.x1 - region.x0 - 8, y1 - y0);
  ctx.strokeStyle = 'rgba(32, 36, 43, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(region.x0 + 4, y1);
  ctx.lineTo(region.x1 - 4, y1);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(32, 36, 43, 0.3)';
  ctx.setLineDash([10 * U, 8 * U]);
  ctx.beginPath();
  ctx.moveTo(region.x0 + 12, y0 + (y1 - y0) * 0.42);
  ctx.lineTo(region.x1 - 12, y0 + (y1 - y0) * 0.42);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(32, 36, 43, 0.5)';
  ctx.font = `500 ${Math.round(9.5 * U)}px ${MONO}`;
  ctx.letterSpacing = `${(3 * U).toFixed(1)}px`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const c = M(14, SITE_D + 1.5);
  ctx.fillText('RUE DES TILLEULS', c[0], c[1]);
  ctx.letterSpacing = '0px';
}

function drawDrives() {
  const bands = [
    { x0: 3, x1: 6.5, y0: 16, y1: SITE_D, cxm: 4.75 },
    { x0: 24.6, x1: 27.5, y0: 9.5, y1: SITE_D, cxm: 26.05 },
  ];
  bands.forEach((b) => {
    const a = M(b.x0, b.y0);
    const d = M(b.x1, b.y1);
    ctx.fillStyle = 'rgba(32, 36, 43, 0.05)';
    ctx.fillRect(a[0], a[1], d[0] - a[0], d[1] - a[1]);
    ctx.strokeStyle = 'rgba(32, 36, 43, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(a[0] + 0.5, a[1] + 0.5, d[0] - a[0] - 1, d[1] - a[1] - 1);
    const c0 = M(b.cxm, b.y0);
    const c1 = M(b.cxm, b.y1);
    ctx.setLineDash([6 * U, 7 * U]);
    ctx.beginPath();
    ctx.moveTo(c0[0], c0[1]);
    ctx.lineTo(c1[0], c1[1]);
    ctx.stroke();
    ctx.setLineDash([]);
  });
}

function drawBoundary() {
  const x = siteX;
  const y = siteY;
  const w = SITE_W * s;
  const h = SITE_D * s;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  // north, west, east
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.moveTo(x, y);
  ctx.lineTo(x, M(0, 16.2)[1]);
  ctx.moveTo(x, M(0, 20.8)[1]);
  ctx.lineTo(x, y + h);
  ctx.moveTo(x + w, y);
  ctx.lineTo(x + w, y + h);
  // south edge with the three entrances left open
  const gaps = [
    [2.9, 6.6],
    [15.4, 17.1],
    [24.4, 27.7],
  ];
  let cursor = 0;
  gaps.forEach((g) => {
    const a = M(cursor, SITE_D);
    const b = M(g[0], SITE_D);
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    cursor = g[1];
  });
  const tail = M(cursor, SITE_D);
  const end = M(SITE_W, SITE_D);
  ctx.moveTo(tail[0], tail[1]);
  ctx.lineTo(end[0], end[1]);
  ctx.stroke();
  // inner face line, south side open at the entrances
  ctx.strokeStyle = 'rgba(32, 36, 43, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 4, y + h - 9);
  ctx.lineTo(x + 4, M(0, 20.8)[1] + 3);
  ctx.moveTo(x + 4, M(0, 16.2)[1] - 3);
  ctx.lineTo(x + 4, y + 4);
  ctx.lineTo(x + w - 4, y + 4);
  ctx.lineTo(x + w - 4, y + h - 9);
  ctx.stroke();
}

function drawBuildings() {
  const a = M(1, 1);
  const b = M(13, 7);
  ctx.save();
  ctx.fillStyle = 'rgba(32, 36, 43, 0.06)';
  ctx.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
  ctx.beginPath();
  ctx.rect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
  ctx.clip();
  ctx.strokeStyle = 'rgba(32, 36, 43, 0.22)';
  ctx.lineWidth = 1;
  const hgt = b[1] - a[1];
  for (let off = -hgt; off < b[0] - a[0]; off += 7 * U) {
    ctx.beginPath();
    ctx.moveTo(a[0] + off, b[1]);
    ctx.lineTo(a[0] + off + hgt, a[1]);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
}

function drawCourts() {
  const courts = [
    { x0: 2, y0: 8.5, x1: 17, y1: 14, fill: 'rgba(32, 36, 43, 0.035)' },
    { x0: 1.5, y0: 16, x1: 14.5, y1: 21, fill: 'rgba(32, 36, 43, 0.035)' },
    { x0: 14, y0: 8.5, x1: 24.5, y1: 14, fill: 'rgba(32, 36, 43, 0.035)' },
  ];
  courts.forEach((c) => {
    const a = M(c.x0, c.y0);
    const b = M(c.x1, c.y1);
    ctx.fillStyle = c.fill;
    ctx.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
    ctx.strokeStyle = 'rgba(32, 36, 43, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
  });
}

function drawTree(xm, ym, rm) {
  const c = M(xm, ym);
  const r = rm * s;
  ctx.strokeStyle = 'rgba(32, 36, 43, 0.75)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(c[0], c[1], r, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    ctx.moveTo(c[0] + Math.cos(a) * r * 0.72, c[1] + Math.sin(a) * r * 0.72);
    ctx.lineTo(c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(32, 36, 43, 0.55)';
  ctx.beginPath();
  ctx.arc(c[0], c[1], 0.1 * s, 0, TAU);
  ctx.fill();
}

function drawShrub(xm, ym) {
  const c = M(xm, ym);
  ctx.strokeStyle = 'rgba(32, 36, 43, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(c[0], c[1], 0.4 * s, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = 'rgba(32, 36, 43, 0.4)';
  ctx.beginPath();
  ctx.arc(c[0], c[1], 0.08 * s, 0, TAU);
  ctx.fill();
}

function drawRacks() {
  ctx.strokeStyle = 'rgba(32, 36, 43, 0.7)';
  ctx.lineWidth = 1.4;
  [12.1, 12.8, 13.5].forEach((ym) => {
    const a = M(2.3, ym);
    const b = M(2.9, ym);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  });
}

function entryArrows(xm) {
  const x = M(xm, 0)[0];
  ctx.strokeStyle = 'rgba(32, 36, 43, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    const y = siteY + (21.0 + i * 0.55) * s;
    ctx.beginPath();
    ctx.moveTo(x - 5 * U, y + 4 * U);
    ctx.lineTo(x, y - 2 * U);
    ctx.lineTo(x + 5 * U, y + 4 * U);
    ctx.stroke();
  }
}

function drawSheet() {
  // North arrow.
  const nx = siteX - 42;
  const ny = siteY + 34;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(nx, ny, 15 * U, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(nx, ny - 11 * U);
  ctx.lineTo(nx + 4.5 * U, ny + 5 * U);
  ctx.lineTo(nx, ny + 2 * U);
  ctx.lineTo(nx - 4.5 * U, ny + 5 * U);
  ctx.closePath();
  ctx.fill();
  ctx.font = `600 ${Math.round(10 * U)}px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', nx, ny - 24 * U);
  // Title block.
  const bx = region.x0 + 6;
  const by = region.y1 - 84;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(bx, by, 264 * U, 74 * U);
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = `600 ${Math.round(11 * U)}px ${SANS}`;
  ctx.letterSpacing = `${(2 * U).toFixed(1)}px`;
  ctx.fillText('SP-04 · CLEARANCE STUDY', bx + 14 * U, by + 26 * U);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = INK_SOFT;
  ctx.font = `400 ${Math.round(9.5 * U)}px ${SANS}`;
  ctx.fillText('FIGURES AT TRUE SCALE · GRID 1 m', bx + 14 * U, by + 44 * U);
  // Scale bar: 2 + 3 + 5 metres.
  const sbY = by + 56 * U;
  const segs = [
    [2, 1],
    [3, 0],
    [5, 1],
  ];
  let sx = bx + 14 * U;
  ctx.fillStyle = INK;
  segs.forEach((seg) => {
    const wpx = seg[0] * s;
    if (seg[1]) ctx.fillRect(sx, sbY, wpx, 6 * U);
    sx += wpx;
  });
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.strokeRect(bx + 14 * U, sbY, 10 * s, 6 * U);
  ctx.fillStyle = INK_SOFT;
  ctx.font = `500 ${Math.round(8.5 * U)}px ${MONO}`;
  ctx.fillText('0', bx + 14 * U, sbY + 16 * U);
  ctx.fillText('10 m', bx + 14 * U + 10 * s, sbY + 16 * U);
}

function route(path, t, fade) {
  if (t <= 0 || fade <= 0) return;
  const pts = path.map((m2) => M(m2[0], m2[1]));
  ctx.save();
  ctx.globalAlpha = 0.4 * fade;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.1;
  ctx.setLineDash([4 * U, 5 * U]);
  strokePartial(pts, t);
  ctx.setLineDash([]);
  const pos = pathPoint(path, t);
  const px = M(pos.x, pos.y);
  const ang = pos.ang;
  ctx.beginPath();
  ctx.moveTo(px[0] - Math.cos(ang - 0.5) * 8 * U, px[1] - Math.sin(ang - 0.5) * 8 * U);
  ctx.lineTo(px[0], px[1]);
  ctx.lineTo(px[0] - Math.cos(ang + 0.5) * 8 * U, px[1] - Math.sin(ang + 0.5) * 8 * U);
  ctx.stroke();
  ctx.restore();
}

function drawPerson(pt) {
  ctx.save();
  ctx.translate(pt.x, pt.y);
  ctx.rotate(pt.ang);
  ctx.fillStyle = 'rgba(32, 36, 43, 0.14)';
  ctx.beginPath();
  ctx.ellipse(-2 * U, 1.5 * U, 0.3 * s, 0.14 * s, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 0, 0.24 * s, 0.16 * s, 0, 0, TAU);
  ctx.fillStyle = PAPER;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0.06 * s, 0, 0.105 * s, 0, TAU);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.restore();
}

function drawBike(pt) {
  ctx.save();
  ctx.translate(pt.x, pt.y);
  ctx.rotate(pt.ang);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  [-0.55, 0.55].forEach((dx) => {
    ctx.beginPath();
    ctx.arc(dx * s, 0, 0.34 * s, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(dx * s, 0, 0.05 * s, 0, TAU);
    ctx.fill();
  });
  ctx.beginPath();
  ctx.moveTo(-0.55 * s, 0);
  ctx.lineTo(-0.12 * s, 0.02 * s);
  ctx.lineTo(0.1 * s, 0);
  ctx.lineTo(0.55 * s, 0);
  ctx.moveTo(-0.15 * s, 0);
  ctx.lineTo(-0.22 * s, -0.14 * s);
  ctx.moveTo(0.44 * s, 0);
  ctx.lineTo(0.44 * s, -0.18 * s);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0.28 * s, -0.22 * s);
  ctx.lineTo(0.6 * s, -0.22 * s);
  ctx.stroke();
  ctx.restore();
}

function drawBus(pt) {
  const L = 12 * s;
  const Wd = 2.55 * s;
  ctx.save();
  ctx.translate(pt.x, pt.y);
  ctx.rotate(pt.ang);
  ctx.fillStyle = 'rgba(32, 36, 43, 0.12)';
  ctx.beginPath();
  ctx.ellipse(-0.2 * s, 0.12 * s, L * 0.52, Wd * 0.6, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-L / 2, -Wd / 2, L, Wd, 0.45 * s);
  ctx.fillStyle = '#e9e7e0';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(32, 36, 43, 0.75)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(4.1 * s, -Wd / 2 + 2);
  ctx.lineTo(4.1 * s, Wd / 2 - 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-L / 2 + 1.1 * s, -Wd / 2 + 2);
  ctx.lineTo(-L / 2 + 1.1 * s, Wd / 2 - 2);
  ctx.stroke();
  ctx.strokeRect(-1.4 * s, -0.7 * s, 1.8 * s, 1.4 * s);
  ctx.strokeRect(-1.2 * s, -0.5 * s, 1.4 * s, 1.0 * s);
  ctx.strokeRect(3.0 * s, -Wd / 2 + 1, 0.8 * s, 0.7 * s);
  ctx.restore();
}

function drawEngine(pt) {
  const L = 10.5 * s;
  const Wd = 2.5 * s;
  ctx.save();
  ctx.translate(pt.x, pt.y);
  ctx.rotate(pt.ang);
  ctx.fillStyle = 'rgba(32, 36, 43, 0.12)';
  ctx.beginPath();
  ctx.ellipse(-0.3 * s, 0.15 * s, L * 0.52, Wd * 0.62, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-L / 2, -Wd / 2, L * 0.72, Wd, 0.3 * s);
  ctx.fillStyle = '#e4e1d8';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  const cabX = -L / 2 + L * 0.72 - 2;
  ctx.beginPath();
  ctx.roundRect(cabX, -Wd / 2, L * 0.28 + 2, Wd, 0.5 * s);
  ctx.fillStyle = '#d8d4c8';
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(32, 36, 43, 0.75)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(L / 2 - 0.75 * s, -Wd / 2 + 2);
  ctx.lineTo(L / 2 - 0.75 * s, Wd / 2 - 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-L * 0.42, -0.28 * s);
  ctx.lineTo(cabX - 0.1 * s, -0.28 * s);
  ctx.moveTo(-L * 0.42, 0.28 * s);
  ctx.lineTo(cabX - 0.1 * s, 0.28 * s);
  ctx.stroke();
  for (let x = -L * 0.4; x < cabX - 0.2 * s; x += 0.62 * s) {
    ctx.beginPath();
    ctx.moveTo(x, -0.28 * s);
    ctx.lineTo(x, 0.28 * s);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(-L * 0.36, 0, 0.42 * s, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = RED;
  ctx.beginPath();
  ctx.arc(cabX + 0.55 * s, 0, 0.2 * s, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function footprint(x0m, y0m, x1m, y1m, txt, xm, ym, align, t) {
  if (t <= 0) return;
  const a = M(x0m, y0m);
  const b = M(x1m, y1m);
  const c = M(xm, ym);
  ctx.save();
  ctx.globalAlpha = t;
  ctx.strokeStyle = RED;
  ctx.lineWidth = 1.3;
  ctx.setLineDash([5 * U, 4 * U]);
  ctx.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
  ctx.setLineDash([]);
  ctx.fillStyle = RED;
  ctx.font = `600 ${Math.round(10.5 * U)}px ${SANS}`;
  ctx.letterSpacing = `${(1.2 * U).toFixed(1)}px`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(txt, c[0], c[1]);
  ctx.letterSpacing = '0px';
  ctx.restore();
}

function courtLabel(txt, xm, ym, t, checkT) {
  if (t <= 0) return;
  const c = M(xm, ym);
  ctx.save();
  ctx.globalAlpha = t;
  ctx.fillStyle = INK;
  ctx.font = `600 ${Math.round(10 * U)}px ${SANS}`;
  ctx.letterSpacing = `${(1.5 * U).toFixed(1)}px`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(txt, c[0], c[1]);
  const w = ctx.measureText(txt).width;
  if (checkT > 0) {
    const x = c[0] + w / 2 + 9 * U;
    ctx.globalAlpha = checkT;
    ctx.strokeStyle = RED;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const k = 4.5 * U;
    ctx.beginPath();
    ctx.moveTo(x - k, c[1]);
    ctx.lineTo(x - k * 0.15, c[1] + k * 0.85);
    ctx.lineTo(x + k * 1.1, c[1] - k * 0.9);
    ctx.stroke();
  }
  ctx.letterSpacing = '0px';
  ctx.restore();
}

function drawCircle(p) {
  const tc = smooth(CIRCLE_FROM, CIRCLE_TO, p);
  if (tc <= 0) return;
  const c = M(19.75, 12);
  const r = 12 * s;
  const ae = -Math.PI / 2 + TAU * easeOut(tc);
  ctx.save();
  ctx.strokeStyle = RED;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([10 * U, 8 * U]);
  ctx.beginPath();
  ctx.arc(c[0], c[1], r, -Math.PI / 2, ae);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(200, 68, 42, 0.7)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(c[0], c[1]);
  ctx.lineTo(c[0] + Math.cos(ae) * r, c[1] + Math.sin(ae) * r);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(c[0] - 5 * U, c[1]);
  ctx.lineTo(c[0] + 5 * U, c[1]);
  ctx.moveTo(c[0], c[1] - 5 * U);
  ctx.lineTo(c[0], c[1] + 5 * U);
  ctx.stroke();
  ctx.restore();
  const tl = smooth(0.93, 0.98, p);
  if (tl > 0) {
    ctx.save();
    ctx.globalAlpha = tl;
    ctx.fillStyle = RED;
    ctx.font = `600 ${Math.round(11 * U)}px ${SANS}`;
    ctx.letterSpacing = `${(1.5 * U).toFixed(1)}px`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TURNING CIRCLE · R = 12.0 m', c[0], c[1] - r - 14 * U);
    ctx.letterSpacing = '0px';
    ctx.restore();
  }
}

let lastPlaced = '';
let lastPct = -1;

function updateDom(p) {
  const bands = [
    [-0.2, 0.4],
    [0.4, 0.7],
    [0.7, 1.2],
  ];
  const f = 0.045;
  stageEls.forEach((el, i) => {
    const ain = i === 0 ? 1 : smooth(bands[i][0], bands[i][0] + f, p);
    const aout = i === stageEls.length - 1 ? 1 : 1 - smooth(bands[i][1] - f, bands[i][1], p);
    const al = Math.min(ain, aout);
    el.style.opacity = al.toFixed(3);
    el.style.visibility = al > 0.02 ? 'visible' : 'hidden';
    el.style.transform = `translateY(${(((1 - ain) * 16 + (1 - aout) * -12)).toFixed(1)}px)`;
  });
  const placed = SCHEDULE.filter((fig) => p >= fig.window[1]).length;
  const placedTxt = `${placed}/4`;
  if (placedTxt !== lastPlaced) {
    lastPlaced = placedTxt;
    placedEl.textContent = placedTxt;
  }
  railEl.style.transform = `scaleX(${p.toFixed(4)})`;
  const pct = Math.round(p * 100);
  if (pct !== lastPct) {
    lastPct = pct;
    readoutEl.textContent = String(pct).padStart(3, '0');
  }
}

function render(p) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  drawGrid();
  drawStreet();
  drawDrives();
  drawBoundary();
  drawBuildings();
  drawCourts();
  drawRacks();
  drawTree(15.2, 4.2, 0.9);
  drawTree(23.4, 7.4, 0.8);
  drawShrub(2.7, 9.0);
  drawShrub(13.5, 13.5);
  entryArrows(4.75);
  entryArrows(16.25);
  entryArrows(26.05);
  drawSheet();
  SCHEDULE.forEach((fig) => {
    const t = fig.pre + (1 - fig.pre) * smooth(fig.window[0], fig.window[1], p);
    const fade = 1 - smooth(fig.window[1], fig.window[1] + 0.06, p);
    route(fig.path, t, fade);
    if (t > 0) {
      const pos = pathPoint(fig.path, t);
      const px = M(pos.x, pos.y);
      fig.draw({ x: px[0], y: px[1], ang: pos.ang });
    }
  });
  footprint(7.75, 11.05, 8.65, 11.95, 'FIGURE · 1.8 m', 9.15, 11.5, 'left', smooth(0.19, 0.25, p));
  footprint(3.45, 12.3, 5.55, 13.3, 'BICYCLE · 1.8 m', 5.95, 12.8, 'left', smooth(0.385, 0.445, p));
  footprint(1.75, 16.95, 14.25, 20.05, 'BUS · 12.0 m', 8, 16.5, 'center', smooth(0.63, 0.69, p));
  footprint(14.25, 10.45, 25.25, 13.55, 'ENGINE · 10.5 m', 19.75, 10.1, 'center', smooth(0.87, 0.93, p));
  courtLabel('COURT A · 15 × 5.5 m', 9.5, 9.4, smooth(-0.05, 0.02, p), smooth(CHECK_A, CHECK_A + 0.05, p));
  courtLabel('COURT B · 13 × 5 m', 8, 20.4, smooth(-0.05, 0.02, p), smooth(CHECK_B, CHECK_B + 0.05, p));
  courtLabel('APRON C · 10.5 × 6 m', 19.75, 9.1, smooth(-0.05, 0.02, p), smooth(CHECK_C, CHECK_C + 0.05, p));
  drawCircle(p);
  updateDom(p);
}

function onScroll() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  progress = max > 0 ? clamp01(window.scrollY / max) : 0;
  needsDraw = true;
}

window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', layout);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => (needsDraw = true));

layout();
onScroll();
render(progress);

(function frame() {
  if (needsDraw) {
    needsDraw = false;
    render(progress);
  }
  requestAnimationFrame(frame);
})();
