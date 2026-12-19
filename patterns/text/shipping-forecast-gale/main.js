/**
 * The shipping forecast reads itself off a dark synoptic chart. Sea areas light up in litany
 * order while their wind and visibility lines type onto a teleprinter panel; when the litany
 * closes, two red GALE 8 stamps slam down and turn Rockall and Fastnet crimson. Every frame
 * is a pure function of the seconds since the fonts settled.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LITANY_T0 = 1.6; // seconds before the first sea area lights up
const LITANY_GAP = 0.158; // seconds between sea areas in the litany
const TYPE_CPS = 46; // teleprinter characters per second
const GALE_CPS = 70; // characters per second on the warning line
const GALE_AT = [3.6, 3.82]; // seconds each gale stamp slams down
const PREAMBLE_AT = 0.4; // seconds before the standing line types on
const GALE_LINE_AT = 3.55; // seconds before the warning line types on

// Sea areas in litany order, charted on a 1280 x 720 reference frame.
const AREAS = [
  { name: 'VIKING', x: 1010, y: 140 },
  { name: 'ROCKALL', x: 270, y: 240, gale: true },
  { name: 'MALIN', x: 445, y: 320 },
  { name: 'HEBRIDES', x: 610, y: 240 },
  { name: 'BAILEY', x: 900, y: 225 },
  { name: 'FAIR ISLE', x: 930, y: 330 },
  { name: 'DOGGER', x: 1030, y: 410 },
  { name: 'HUMBER', x: 950, y: 480 },
  { name: 'THAMES', x: 1080, y: 558 },
  { name: 'PLYMOUTH', x: 610, y: 590 },
  { name: 'BISCAY', x: 790, y: 632 },
  { name: 'FASTNET', x: 385, y: 425, gale: true },
];

const LINES = [
  'VIKING — NORTH 5 TO 7, OCCASIONALLY GALE 8. GOOD',
  'ROCKALL — SOUTH-WEST GALE 8 TO STORM 10. VERY ROUGH',
  'MALIN — SOUTH-WEST GALE 8, DECREASING 6. ROUGH',
  'HEBRIDES — SOUTH-WEST 6 TO 8. ROUGH, RAIN',
  'BAILEY — SOUTH-WEST 6 TO GALE 8. MODERATE',
  'FAIR ISLE — SOUTH-WEST 5 TO 7. MODERATE OR GOOD',
  'DOGGER — SOUTH-WEST 5 TO 7. MODERATE',
  'HUMBER — SOUTH-WEST 4 TO 6. GOOD',
  'THAMES — SOUTH-WEST 4 OR 5. GOOD',
  'PLYMOUTH — SOUTH 5, VEERING SOUTH-WEST 6. FAIR',
  'BISCAY — SOUTH-WEST 6 TO 8, DECREASING 5. ROUGH',
  'FASTNET — SOUTH-WEST GALE 8 TO STORM 10. VERY ROUGH',
];

const BRITAIN = [
  [760, 148], [806, 178], [826, 236], [838, 300], [818, 352], [846, 412], [852, 470],
  [826, 520], [768, 542], [716, 520], [688, 538], [658, 548], [646, 534], [676, 500],
  [676, 458], [652, 430], [668, 392], [690, 352], [700, 300], [712, 238], [736, 180],
];
const IRELAND = [
  [498, 340], [540, 352], [558, 396], [552, 444], [522, 486], [482, 492], [452, 462],
  [444, 414], [458, 368],
];
const FRANCE = [
  [900, 690], [950, 640], [1020, 610], [1100, 626], [1180, 600], [1280, 612], [1280, 720],
  [900, 720],
];
const ISLETS = [
  [770, 80, 4], [792, 128, 4], [814, 96, 5], [660, 196, 4], [646, 172, 3], [668, 168, 3],
];
// ----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');
const slots = [...document.querySelectorAll('.tl')];

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const mod = (a, n) => ((a % n) + n) % n;
const pad = (n) => String(n).padStart(2, '0');

const LITANY_END = LITANY_T0 + LITANY_GAP * AREAS.length;

// The teleprinter copy: one standing line, one per sea area, then the warning line.
const LINES_ALL = [
  { at: PREAMBLE_AT, cps: TYPE_CPS, text: 'FORECAST FOR SHIPPING, ISSUE 0512.' },
  ...AREAS.map((a, i) => ({ at: LITANY_T0 + i * LITANY_GAP + 0.06, cps: TYPE_CPS, text: LINES[i], gale: !!a.gale })),
  { at: GALE_LINE_AT, cps: GALE_CPS, text: 'GALE WARNINGS — ROCKALL, FASTNET.', gale: true },
];

let W = 1;
let H = 1;
let u = 1;
let ox = 0;
let oy = 0;
let t0 = -1;

function layout() {
  W = Math.max(320, hero.clientWidth);
  H = Math.max(240, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  u = Math.min(W / 1280, H / 720);
  ox = (W - 1280 * u) / 2;
  oy = (H - 720 * u) / 2;
}

function tracePoly(pts) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.closePath();
}

const inLand = (x, y) =>
  (x > 636 && x < 860 && y > 140 && y < 555) ||
  (x > 438 && x < 564 && y > 330 && y < 500) ||
  (x > 895 && y > 595);

function drawGrid() {
  ctx.strokeStyle = 'rgba(150, 190, 230, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let y = 60; y < 720; y += 100) {
    ctx.moveTo(0, y);
    ctx.lineTo(1280, y);
  }
  for (let x = 80; x < 1280; x += 130) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 720);
  }
  ctx.stroke();
}

function drawWaves(t) {
  ctx.strokeStyle = 'rgba(157, 184, 212, 0.18)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 42; i++) {
    const x = mod(i * 167.7 + 40, 1280);
    const y = 55 + mod(i * 93.7, 610);
    if (inLand(x, y)) continue;
    const dx = Math.sin(t * 0.7 + i * 1.7) * 7;
    ctx.moveTo(x + dx - 7, y);
    ctx.arc(x + dx, y, 7, Math.PI * 1.15, Math.PI * 1.85);
    ctx.moveTo(x + dx + 16 - 5, y + 3);
    ctx.arc(x + dx + 16, y + 3, 5, Math.PI * 1.15, Math.PI * 1.85);
  }
  ctx.stroke();
}

function drawCoasts() {
  ctx.strokeStyle = 'rgba(110, 160, 210, 0.12)';
  ctx.lineWidth = 16;
  tracePoly(BRITAIN);
  ctx.stroke();
  tracePoly(IRELAND);
  ctx.stroke();
  ctx.fillStyle = '#1e3a55';
  tracePoly(BRITAIN);
  ctx.fill();
  tracePoly(IRELAND);
  ctx.fill();
  tracePoly(FRANCE);
  ctx.fill();
  ISLETS.forEach(([x, y, r]) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.strokeStyle = 'rgba(150, 190, 225, 0.55)';
  ctx.lineWidth = 1.5;
  tracePoly(BRITAIN);
  ctx.stroke();
  tracePoly(IRELAND);
  ctx.stroke();
  tracePoly(FRANCE);
  ctx.stroke();
  ISLETS.forEach(([x, y, r]) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  });
}

function drawStamp(x, y, e) {
  const p = Math.min(1, e / 0.16);
  const eo = 1 - Math.pow(1 - p, 3);
  const sc = 1 + 0.9 * (1 - eo);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.12);
  ctx.scale(sc, sc);
  ctx.globalAlpha = p;
  ctx.beginPath();
  ctx.roundRect(-64, -23, 128, 46, 6);
  ctx.fillStyle = 'rgba(180, 40, 32, 0.2)';
  ctx.fill();
  ctx.strokeStyle = '#e8564a';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-57, -16, 114, 32, 4);
  ctx.strokeStyle = 'rgba(232, 86, 74, 0.8)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.font = '800 21px Inter, sans-serif';
  ctx.letterSpacing = '3px';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ff7263';
  ctx.fillText('GALE 8', 1.5, 1);
  ctx.letterSpacing = '0px';
  ctx.restore();
}

function drawAreas(t) {
  const running = t >= LITANY_T0 && t < LITANY_END;
  const cur = running ? Math.min(AREAS.length - 1, Math.floor((t - LITANY_T0) / LITANY_GAP)) : -1;
  let galeN = 0;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  AREAS.forEach((a, i) => {
    const at = LITANY_T0 + i * LITANY_GAP;
    const lit = t >= at;
    const isCur = i === cur;
    const stampAt = a.gale ? GALE_AT[galeN++] : null;
    const galed = a.gale && t >= stampAt;

    ctx.beginPath();
    ctx.ellipse(a.x, a.y, 84, 46, 0, 0, Math.PI * 2);
    ctx.setLineDash([5, 6]);
    ctx.strokeStyle = isCur ? 'rgba(255, 214, 150, 0.4)' : 'rgba(150, 190, 230, 0.15)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.setLineDash([]);

    if (galed) {
      ctx.beginPath();
      ctx.ellipse(a.x, a.y, 84, 46, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(186, 44, 36, 0.38)';
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(235, 100, 85, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let k = -6; k <= 6; k++) {
        ctx.moveTo(a.x - 90 + k * 16, a.y + 48);
        ctx.lineTo(a.x - 90 + k * 16 + 96, a.y - 48);
      }
      ctx.stroke();
      ctx.restore();
    } else if (lit) {
      ctx.beginPath();
      ctx.ellipse(a.x, a.y, 84, 46, 0, 0, Math.PI * 2);
      ctx.fillStyle = isCur ? 'rgba(255, 208, 130, 0.3)' : 'rgba(255, 208, 130, 0.11)';
      ctx.fill();
    }

    if (isCur) {
      const w = Math.sin(t * 5.2);
      ctx.beginPath();
      ctx.ellipse(a.x, a.y, 66 + w * 7, 38 + w * 5, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 214, 150, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    if (galed) drawStamp(a.x, a.y + 40, t - stampAt);

    ctx.font = '700 14px Inter, sans-serif';
    ctx.letterSpacing = '2px';
    ctx.fillStyle = galed ? '#ff9d92' : isCur ? '#ffdf9e' : lit ? '#b7c5d3' : '#4f6f8e';
    ctx.fillText(a.name, a.x, a.y);
    ctx.letterSpacing = '0px';
  });
}

function drawCompass() {
  ctx.save();
  ctx.translate(1165, 160);
  ctx.strokeStyle = 'rgba(170, 205, 240, 0.4)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(0, 30);
  ctx.moveTo(-30, 0);
  ctx.lineTo(30, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -30);
  ctx.lineTo(-6, -2);
  ctx.lineTo(6, -2);
  ctx.closePath();
  ctx.fillStyle = 'rgba(230, 240, 250, 0.85)';
  ctx.fill();
  ctx.font = '700 11px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#cfe0ef';
  ctx.fillText('N', 0, -42);
  ctx.restore();
}

function updatePanel(t) {
  const shown = LINES_ALL.reduce((n, l) => n + (t >= l.at ? 1 : 0), 0);
  const base = Math.max(0, Math.min(shown - 6, LINES_ALL.length - 6));
  slots.forEach((slot, j) => {
    const line = LINES_ALL[base + j];
    if (!line || t < line.at) {
      slot.textContent = '';
      slot.className = 'tl';
      return;
    }
    const n = Math.min(line.text.length, Math.floor((t - line.at) * line.cps));
    slot.textContent = line.text.slice(0, n);
    const typing = n < line.text.length;
    slot.className = 'tl' + (line.gale ? ' gale' : '') + (typing ? ' now' : '');
  });
  const count = t < LITANY_T0 ? 0 : Math.min(AREAS.length, Math.floor((t - LITANY_T0) / LITANY_GAP) + 1);
  const mm = 12 + Math.floor(t / 60);
  const text = `AREA ${pad(count)} / 12 · 05:${pad(mm)}:${pad(Math.floor(t) % 60)} UT`;
  if (countEl.textContent !== text) countEl.textContent = text;
}

function render(t) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sea = ctx.createLinearGradient(0, 0, 0, H);
  sea.addColorStop(0, '#0e2137');
  sea.addColorStop(1, '#0a1728');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(u, u);
  drawGrid();
  drawWaves(t);
  drawCoasts();
  drawAreas(t);
  drawCompass();
  ctx.restore();
  updatePanel(t);
}

function frame(now) {
  render(t0 < 0 ? 0 : (now - t0) / 1000);
  requestAnimationFrame(frame);
}

layout();
requestAnimationFrame(frame);
document.fonts.ready.then(() => {
  t0 = performance.now() + 16;
});
new ResizeObserver(layout).observe(hero);
