/**
 * Tensegrity float on an upward drag. Slab height is a pure function of the drag travel;
 * cable sag, tension, gap and every readout derive from that one height each frame, so the
 * drawing and the numbers can never disagree. The anchor points never move.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DRAG_RANGE = 288; // px of upward drag for the full lift
const REST_GAP = 38; // design px between slab and plinth at rest
const MAX_LIFT = 190; // extra rise at full float, design px
const GAP_MM0 = 18; // real gap the rest height stands for, mm
const TENSION_MAX = 240; // N at full float
const SLACK = 0.55; // extra cable length at rest, share of the span
// -----------------------------------------------------------------------------------------------

const studio = document.querySelector('[data-studio]');
const canvas = document.querySelector('[data-scene]');
const ctx = canvas.getContext('2d');
const outs = {
  tension: document.querySelector('[data-tension]'),
  gap: document.querySelector('[data-gap]'),
  taut: document.querySelector('[data-taut]'),
  state: document.querySelector('[data-state]'),
};
const hint = document.querySelector('[data-hint]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;

const clamp01 = (v) => Math.min(1, Math.max(0, v));

// Geometry in a 1280x720 design space.
const PLINTH = { x0: 660, x1: 1110, top: 540, faceH: 15, bottom: 664 };
const SLAB = { x0: 715, w: 340, h: 72 };
const ANCHORS = [[745, 547], [885, 541], [1025, 547]];
const ATTACH = [[717, 0], [889, -8], [1053, 0]]; // x, y-offset from the slab's bottom edge
const REST_Y = PLINTH.top - REST_GAP; // slab bottom edge at rest
const MX = 1155; // measure line for the gap

let seed = 7;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const slabDots = [];
for (let i = 0; i < 46; i++) slabDots.push({ u: rnd(), v: rnd(), r: 1 + rnd() * 2 });
const plinthDots = [];
for (let i = 0; i < 40; i++) plinthDots.push({ x: rnd(), y: rnd(), r: 1 + rnd() * 1.6 });

const span0 = ANCHORS.map((a, i) => Math.hypot(a[0] - ATTACH[i][0], a[1] - (REST_Y + ATTACH[i][1])));
const cableLen = span0.map((s) => s * (1 + SLACK));
const stretchMax = ANCHORS.reduce((total, a, i) => {
  const chord = Math.hypot(a[0] - ATTACH[i][0], a[1] - (REST_Y - MAX_LIFT + ATTACH[i][1]));
  return total + Math.max(0, chord - cableLen[i]);
}, 0);
const K = TENSION_MAX / stretchMax;

let p = 0;
let dragging = false;
let startY = 0;
let vw = 1;
let vh = 1;
let unit = 1;
let ox = 0;
let oy = 0;

function solve(height) {
  const cables = ANCHORS.map((a, i) => {
    const px = ATTACH[i][0];
    const py = height + ATTACH[i][1];
    const chord = Math.hypot(a[0] - px, a[1] - py);
    const sag = Math.max(0, cableLen[i] - chord);
    return { ax: a[0], ay: a[1], px, py, sag, stretch: Math.max(0, chord - cableLen[i]) };
  });
  const rawT = cables.reduce((s, c) => s + c.stretch, 0);
  const sagSum = cables.reduce((s, c) => s + c.sag, 0);
  return {
    height,
    cables,
    tension: Math.round(rawT * K),
    taut: cables.filter((c) => c.sag <= 0.8).length,
    sagSum,
  };
}

function resize() {
  vw = Math.max(1, studio.clientWidth);
  vh = Math.max(1, studio.clientHeight);
  canvas.width = Math.round(vw * DPR);
  canvas.height = Math.round(vh * DPR);
  unit = Math.min(vw / 1280, vh / 720);
  ox = (vw - 1280 * unit) / 2;
  oy = (vh - 720 * unit) / 2;
}

function ellipse(cx, cy, rx, ry, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
  ctx.fill();
}

function drawPlinth() {
  ellipse(885, 670, 240, 14, 'rgba(31,27,18,0.12)');
  ellipse(885, 670, 165, 9, 'rgba(31,27,18,0.09)');
  ctx.fillStyle = '#d9cdb7';
  ctx.fillRect(PLINTH.x0, PLINTH.top + PLINTH.faceH, PLINTH.x1 - PLINTH.x0, PLINTH.bottom - PLINTH.top - PLINTH.faceH);
  ctx.fillStyle = '#e8dec9';
  ctx.fillRect(PLINTH.x0, PLINTH.top, PLINTH.x1 - PLINTH.x0, PLINTH.faceH);
  ctx.fillStyle = 'rgba(122,108,82,0.5)';
  ctx.fillRect(PLINTH.x0, PLINTH.bottom - 3, PLINTH.x1 - PLINTH.x0, 3);
  ctx.strokeStyle = 'rgba(122, 108, 82, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(PLINTH.x0 + 0.5, PLINTH.top + 0.5, PLINTH.x1 - PLINTH.x0 - 1, PLINTH.bottom - PLINTH.top - 1);
  ctx.fillStyle = 'rgba(122,108,82,0.22)';
  for (const d of plinthDots) {
    ctx.fillRect(PLINTH.x0 + 12 + d.x * (PLINTH.x1 - PLINTH.x0 - 24), PLINTH.top + PLINTH.faceH + 6 + d.y * 96, d.r, d.r);
  }
}

function drawSlab(s) {
  const shW = 360 + 90 * p;
  ctx.fillStyle = `rgba(40, 34, 22, ${(0.4 - 0.24 * p).toFixed(3)})`;
  ctx.beginPath();
  ctx.roundRect(885 - shW / 2, PLINTH.top + 4, shW, 14, 7);
  ctx.fill();
  ctx.fillStyle = `rgba(40, 34, 22, ${(0.16 - 0.1 * p).toFixed(3)})`;
  ctx.beginPath();
  ctx.roundRect(885 - shW / 2 + 18, PLINTH.top + 6, Math.max(8, shW - 36), 10, 5);
  ctx.fill();

  for (const c of s.cables) {
    ctx.strokeStyle = '#2b2f36';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(c.ax, c.ay);
    if (c.sag > 0.8) ctx.quadraticCurveTo((c.ax + c.px) / 2, (c.ay + c.py) / 2 + c.sag * 1.35, c.px, c.py);
    else ctx.lineTo(c.px, c.py);
    ctx.stroke();
  }

  const x = SLAB.x0;
  const y = s.height - SLAB.h;
  const w = SLAB.w;
  const h = SLAB.h;
  const c = 12;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#5a606a');
  g.addColorStop(1, '#3e434b');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x + c, y);
  ctx.lineTo(x + w - c, y);
  ctx.lineTo(x + w, y + c);
  ctx.lineTo(x + w, y + h - c);
  ctx.lineTo(x + w - c, y + h);
  ctx.lineTo(x + c, y + h);
  ctx.lineTo(x, y + h - c);
  ctx.lineTo(x, y + c);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2b2f36';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.moveTo(x + c, y + 1);
  ctx.lineTo(x + w - c, y + 1);
  ctx.stroke();
  ctx.fillStyle = 'rgba(226,231,238,0.16)';
  for (const d of slabDots) ctx.fillRect(x + 8 + d.u * (w - 16), y + 6 + d.v * (h - 12), d.r, d.r);
}

function drawMeasure(s, mm) {
  ctx.strokeStyle = '#8d8471';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(MX, PLINTH.top + 3);
  ctx.lineTo(MX, s.height);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(MX - 6, PLINTH.top + 3);
  ctx.lineTo(MX + 6, PLINTH.top + 3);
  ctx.moveTo(MX - 6, s.height);
  ctx.lineTo(MX + 6, s.height);
  ctx.stroke();
  ctx.fillStyle = '#6d6455';
  ctx.font = '600 12px "Inter Var"';
  ctx.textAlign = 'left';
  ctx.fillText(`GAP ${String(mm).padStart(3, '0')} MM`, MX + 12, (PLINTH.top + 3 + s.height) / 2 + 4);
}

function setText(el, v) {
  if (el.textContent !== v) el.textContent = v;
}

function draw() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const bg = ctx.createLinearGradient(0, 0, 0, vh);
  bg.addColorStop(0, '#eae4d6');
  bg.addColorStop(0.55, '#d9d1bf');
  bg.addColorStop(1, '#b0a691');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, vw, vh);
  const vg = ctx.createRadialGradient(vw * 0.6, vh * 0.42, vh * 0.2, vw * 0.6, vh * 0.42, Math.max(vw, vh) * 0.85);
  vg.addColorStop(0, 'rgba(60,52,36,0)');
  vg.addColorStop(1, 'rgba(60,52,36,0.12)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, vw, vh);
  ctx.translate(ox, oy);
  ctx.scale(unit, unit);

  const s = solve(REST_Y - MAX_LIFT * p);
  const mm = Math.round((REST_GAP + MAX_LIFT * p) * (GAP_MM0 / REST_GAP));
  const state = s.sagSum > 1 ? 'SLACK' : p >= 0.985 ? 'AFLOAT' : 'TAUT';

  drawPlinth();
  drawSlab(s);
  drawMeasure(s, mm);

  setText(outs.tension, String(s.tension).padStart(3, '0'));
  setText(outs.gap, String(mm).padStart(3, '0'));
  setText(outs.taut, `${s.taut}/3`);
  setText(outs.state, state);
}

studio.addEventListener('pointerdown', (e) => {
  dragging = true;
  startY = e.clientY;
  studio.setPointerCapture(e.pointerId);
  e.preventDefault();
});
studio.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  p = clamp01((startY - e.clientY) / DRAG_RANGE);
  if (p > 0.02) hint.classList.add('gone');
});
const release = () => {
  dragging = false;
};
studio.addEventListener('pointerup', release);
studio.addEventListener('pointercancel', release);
window.addEventListener('resize', resize);

resize();
if (document.fonts && document.fonts.load) document.fonts.load('700 13px "Inter Var"').catch(() => {});

function frame() {
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
