/**
 * Kelvin-style tide-predicting machine.
 *
 * Every moving part is a pure function of one progress value p (0..1): one turn of the crank.
 * Each harmonic constituent drives a dial needle, a pulley and a wire; the six wires sum at
 * the pen carriage, whose stylus draws the predicted tide across the cream chart. A pointer
 * drag sets a target progress that the mechanism chases with a short exponential settle, so
 * the needles, pulleys, wires and pen all move live while the pointer moves.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DESIGN_W = 1280;
const DESIGN_H = 720;
const DRAG_PX = 320; // screen px of pointer travel for one full crank lap
const CHART_DAYS = 22; // days of tide the chart spans
const CHART_X0 = 112; // first day on the chart, design px
const CHART_X1 = 740; // last day on the chart, design px
const MEAN_Y = 600; // mean-water line on the chart, design px
const SUM_SCALE = 34; // chart px per metre of predicted tide
const MEAN_LEVEL = 1.2; // metres of mean water
const WIRE_GAIN = 14; // max pulley travel of the largest constituent, px
const SMOOTH = 200; // the crank is direct drive: the works follow the pointer with ~5 ms of settle
const REST_WINDOW = 0.01; // lap fraction over which the mechanism glides onto its exact rest state
const CRANK_X = 935;
const CRANK_Y = 322;
const CRANK_R = 76;
const ARM_R = 60;
const START_ANGLE = -115; // degrees; one lap returns the handle here
const CONSTITUENTS = [
  { name: 'M2', amp: 1.1, cycles: 26 },
  { name: 'S2', amp: 0.52, cycles: 27 },
  { name: 'N2', amp: 0.24, cycles: 23 },
  { name: 'K1', amp: 0.31, cycles: 13 },
  { name: 'O1', amp: 0.22, cycles: 12 },
  { name: 'P1', amp: 0.1, cycles: 14 },
];
// ----------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const SANS = "'Inter Var', Inter, sans-serif";
const DIAL_Y = 324;
const dialX = (i) => 130 + i * 132;

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const bg = document.createElement('canvas');
const bctx = bg.getContext('2d');
const plate = document.querySelector('[data-plate]');
const crankHit = document.querySelector('[data-crank]');
const dayOut = document.querySelector('[data-day]');
const heightOut = document.querySelector('[data-height]');
const crankOut = document.querySelector('[data-crank-out]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let u = 1;
let ox = 0;
let oy = 0;
let vw = 1;
let vh = 1;

let target = 0;
let p = 0;
let dragging = false;
let dragX0 = 0;
let dragP0 = 0;
let last = null;

let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const sumAt = (t) => {
  let s = 0;
  for (const c of CONSTITUENTS) s += c.amp * Math.sin(TAU * c.cycles * t);
  return s;
};
const designSpace = (c) => c.setTransform(DPR * u, 0, 0, DPR * u, DPR * ox, DPR * oy);
const ext = () => ({
  l: -ox / u - 4,
  r: DESIGN_W + ox / u + 4,
  t: -oy / u - 4,
  b: DESIGN_H + oy / u + 4,
});

function layout() {
  vw = Math.max(320, window.innerWidth);
  vh = Math.max(240, window.innerHeight);
  u = Math.max(0.16, Math.min(1.5, Math.min(vw / DESIGN_W, vh / DESIGN_H)));
  document.documentElement.style.setProperty('--u', u.toFixed(4));
  ox = (vw - DESIGN_W * u) / 2;
  oy = (vh - DESIGN_H * u) / 2;
  canvas.width = Math.round(vw * DPR);
  canvas.height = Math.round(vh * DPR);
  canvas.style.width = vw + 'px';
  canvas.style.height = vh + 'px';
  bg.width = canvas.width;
  bg.height = canvas.height;
  plate.style.left = Math.round(ox + 952 * u) + 'px';
  plate.style.top = Math.round(oy + 56 * u) + 'px';
  plate.style.width = Math.round(296 * u) + 'px';
  crankHit.style.left = Math.round(ox + (CRANK_X - 105) * u) + 'px';
  crankHit.style.top = Math.round(oy + (CRANK_Y - 105) * u) + 'px';
  crankHit.style.width = Math.round(210 * u) + 'px';
  crankHit.style.height = Math.round(210 * u) + 'px';
  buildBg();
}

/* Static scene: cream wall, mahogany bench, the machine backboard with its dials, the rail,
   the chart sheet with its printed grid, and the crank bracket. Drawn once per layout. */
function buildBg() {
  seed = 11;
  bctx.setTransform(1, 0, 0, 1, 0, 0);
  bctx.fillStyle = '#ece1cb';
  bctx.fillRect(0, 0, bg.width, bg.height);
  designSpace(bctx);
  const e = ext();

  // warm machine-room light
  const lamp = bctx.createRadialGradient(620, 150, 60, 620, 150, 900);
  lamp.addColorStop(0, 'rgba(255, 241, 214, 0.16)');
  lamp.addColorStop(1, 'rgba(255, 241, 214, 0)');
  bctx.fillStyle = lamp;
  bctx.fillRect(e.l, e.t, e.r - e.l, e.b - e.t);

  // mahogany bench
  bctx.fillStyle = '#452818';
  bctx.fillRect(e.l, 482, e.r - e.l, e.b - 482);
  bctx.strokeStyle = 'rgba(28, 14, 6, 0.32)';
  bctx.lineWidth = 1.6;
  for (let i = 0; i < 30; i++) {
    const y = 496 + rnd() * (e.b - 496);
    bctx.beginPath();
    bctx.moveTo(e.l, y);
    bctx.bezierCurveTo(e.l + (e.r - e.l) * 0.3, y + rnd() * 8 - 4, e.l + (e.r - e.l) * 0.7, y + rnd() * 8 - 4, e.r, y);
    bctx.stroke();
  }
  bctx.fillStyle = '#7c4c30';
  bctx.fillRect(e.l, 462, e.r - e.l, 20);
  bctx.fillStyle = '#a06a44';
  bctx.fillRect(e.l, 462, e.r - e.l, 3);
  bctx.fillStyle = 'rgba(30, 16, 8, 0.5)';
  bctx.fillRect(e.l, 479, e.r - e.l, 3);

  // machine backboard
  bctx.fillStyle = '#3a2318';
  bctx.fillRect(66, 280, 1000, 116);
  bctx.strokeStyle = '#a97e3f';
  bctx.lineWidth = 2;
  bctx.strokeRect(72, 286, 988, 104);
  for (const [bx, by] of [[78, 292], [1054, 292], [78, 384], [1054, 384]]) {
    bctx.beginPath();
    bctx.arc(bx, by, 3.5, 0, TAU);
    bctx.fillStyle = '#d2a24a';
    bctx.fill();
    bctx.strokeStyle = '#5a3c1a';
    bctx.lineWidth = 1;
    bctx.stroke();
  }

  // engraved name strip under the dials
  bctx.fillStyle = '#b28544';
  bctx.fillRect(96, 362, 748, 20);
  bctx.fillStyle = 'rgba(60, 40, 16, 0.35)';
  bctx.fillRect(96, 362, 748, 2);
  bctx.font = `600 12px ${SANS}`;
  bctx.textAlign = 'center';
  bctx.textBaseline = 'middle';
  bctx.fillStyle = '#4a3416';
  CONSTITUENTS.forEach((c, i) => bctx.fillText(c.name, dialX(i), 373));

  // constituent dials (faces and ticks are static; needles move)
  CONSTITUENTS.forEach((c, i) => {
    const x = dialX(i);
    const y = DIAL_Y;
    bctx.beginPath();
    bctx.arc(x, y, 34, 0, TAU);
    bctx.fillStyle = '#c39754';
    bctx.fill();
    bctx.strokeStyle = '#6b4a22';
    bctx.lineWidth = 1.5;
    bctx.stroke();
    bctx.beginPath();
    bctx.arc(x, y, 28, 0, TAU);
    bctx.fillStyle = '#f4ecd7';
    bctx.fill();
    bctx.strokeStyle = '#8a6430';
    bctx.lineWidth = 1.2;
    bctx.stroke();
    for (let k = 0; k < 12; k++) {
      const a = (k * TAU) / 12;
      const r0 = k % 3 === 0 ? 21.5 : 24;
      bctx.beginPath();
      bctx.moveTo(x + Math.sin(a) * r0, y - Math.cos(a) * r0);
      bctx.lineTo(x + Math.sin(a) * 27, y - Math.cos(a) * 27);
      bctx.strokeStyle = '#6b5a3e';
      bctx.lineWidth = k % 3 === 0 ? 2 : 1;
      bctx.stroke();
    }
  });

  // summing rail
  bctx.fillStyle = '#b28544';
  bctx.fillRect(92, 450, 664, 6);
  bctx.fillStyle = '#e0b678';
  bctx.fillRect(92, 450, 664, 1.5);
  bctx.fillStyle = '#8a6430';
  bctx.fillRect(92, 444, 8, 18);
  bctx.fillRect(748, 444, 8, 18);

  // cream chart sheet, pinned to the bench front
  bctx.fillStyle = 'rgba(28, 14, 6, 0.35)';
  bctx.fillRect(86, 494, 680, 218);
  bctx.fillStyle = '#f7f0dc';
  bctx.fillRect(80, 486, 680, 220);
  bctx.strokeStyle = '#d8cba8';
  bctx.lineWidth = 1;
  bctx.strokeRect(80.5, 486.5, 679, 219);
  for (const [px, py] of [[94, 498], [746, 498]]) {
    bctx.beginPath();
    bctx.arc(px, py, 4, 0, TAU);
    bctx.fillStyle = '#b28544';
    bctx.fill();
    bctx.strokeStyle = '#5a3c1a';
    bctx.stroke();
  }

  // printed grid: day columns, height rows, mean-water line
  bctx.strokeStyle = 'rgba(150, 168, 186, 0.5)';
  bctx.lineWidth = 1;
  for (let k = 0; k <= 11; k++) {
    const x = CHART_X0 + (k * (CHART_X1 - CHART_X0)) / 11;
    bctx.beginPath();
    bctx.moveTo(x, 498);
    bctx.lineTo(x, 688);
    bctx.stroke();
  }
  for (const v of [2, 1, -1, -2]) {
    const y = MEAN_Y - v * SUM_SCALE;
    bctx.strokeStyle = 'rgba(150, 168, 186, 0.42)';
    bctx.beginPath();
    bctx.moveTo(92, y);
    bctx.lineTo(748, y);
    bctx.stroke();
  }
  bctx.strokeStyle = '#9aa8b4';
  bctx.lineWidth = 1.2;
  bctx.setLineDash([5, 4]);
  bctx.beginPath();
  bctx.moveTo(92, MEAN_Y);
  bctx.lineTo(748, MEAN_Y);
  bctx.stroke();
  bctx.setLineDash([]);
  bctx.font = `500 10px ${SANS}`;
  bctx.fillStyle = '#9a8a66';
  bctx.textAlign = 'right';
  bctx.textBaseline = 'middle';
  for (const v of [2, 1, 0, -1, -2]) {
    const label = v === 0 ? '0' : (v > 0 ? '+' : '−') + Math.abs(v);
    bctx.fillText(label, 108, MEAN_Y - v * SUM_SCALE);
  }
  bctx.textAlign = 'center';
  bctx.font = `500 10.5px ${SANS}`;
  for (const d of [0, 4, 8, 12, 16, 20]) {
    const x = CHART_X0 + (d / CHART_DAYS) * (CHART_X1 - CHART_X0);
    bctx.fillText(String(d), x, 698);
  }

  // crank bracket and lap index mark
  bctx.fillStyle = '#241a14';
  bctx.fillRect(897, 284, 76, 112);
  bctx.strokeStyle = '#141010';
  bctx.lineWidth = 1.5;
  bctx.strokeRect(897, 284, 76, 112);
  for (const [bx, by] of [[905, 292], [965, 292], [905, 388], [965, 388]]) {
    bctx.beginPath();
    bctx.arc(bx, by, 3, 0, TAU);
    bctx.fillStyle = '#6b5a3e';
    bctx.fill();
  }
  const ia = (START_ANGLE * Math.PI) / 180;
  bctx.strokeStyle = '#e3bd7d';
  bctx.lineWidth = 2.5;
  bctx.beginPath();
  bctx.moveTo(CRANK_X + Math.cos(ia) * 82, CRANK_Y + Math.sin(ia) * 82);
  bctx.lineTo(CRANK_X + Math.cos(ia) * 94, CRANK_Y + Math.sin(ia) * 94);
  bctx.stroke();

  // engraved instruction plate
  bctx.fillStyle = '#b28544';
  bctx.fillRect(886, 424, 98, 22);
  bctx.fillStyle = 'rgba(60, 40, 16, 0.35)';
  bctx.fillRect(886, 424, 98, 2);
  bctx.font = `600 10px ${SANS}`;
  bctx.textAlign = 'center';
  bctx.textBaseline = 'middle';
  bctx.fillStyle = '#4a3416';
  bctx.fillText('TURN THE CRANK', 935, 436);

  // vignette
  const vig = bctx.createRadialGradient(DESIGN_W / 2, DESIGN_H / 2, 320, DESIGN_W / 2, DESIGN_H / 2, 860);
  vig.addColorStop(0, 'rgba(58, 38, 18, 0)');
  vig.addColorStop(1, 'rgba(58, 38, 18, 0.16)');
  bctx.fillStyle = vig;
  bctx.fillRect(e.l, e.t, e.r - e.l, e.b - e.t);
}

function draw(now) {
  if (last === null) last = now;
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  p += (target - p) * (1 - Math.exp(-dt * SMOOTH));
  if (Math.abs(target - p) < 0.0004) p = target;
  // as the crank comes to rest on a completed lap, glide the whole mechanism onto the exact
  // lap end so dials, pulleys and pen settle instead of freezing a hair short of it
  const rest = target === 0 || target === 1 ? 1 - clamp01(Math.abs(target - p) / REST_WINDOW) : 0;
  const q = p + (target - p) * rest;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(bg, 0, 0);
  designSpace(ctx);

  const penX = CHART_X0 + q * (CHART_X1 - CHART_X0);
  const sum = sumAt(q);
  const penY = MEAN_Y - sum * SUM_SCALE;

  // wires, hangers and pulleys — each bobbing with its own constituent
  for (let i = 0; i < CONSTITUENTS.length; i++) {
    const c = CONSTITUENTS[i];
    const x = dialX(i);
    const th = TAU * c.cycles * q;
    const d = WIRE_GAIN * (c.amp / 1.1) * Math.sin(th);
    const yc = 420 + d;
    ctx.strokeStyle = '#8a6430';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, 396);
    ctx.lineTo(x, yc - 9);
    ctx.stroke();
    ctx.strokeStyle = '#7d5a26';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, yc - 9);
    ctx.lineTo(penX, 440);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, yc, 9, 0, TAU);
    ctx.fillStyle = '#c39754';
    ctx.fill();
    ctx.strokeStyle = '#5a3c1a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, yc, 2.5, 0, TAU);
    ctx.fillStyle = '#4a3014';
    ctx.fill();
  }

  // dial needles, each locked to its constituent's phase
  CONSTITUENTS.forEach((c, i) => {
    const x = dialX(i);
    const a = TAU * c.cycles * q;
    const sx = Math.sin(a);
    const cx = Math.cos(a);
    ctx.strokeStyle = '#7d2f21';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - sx * 6, DIAL_Y + cx * 6);
    ctx.lineTo(x + sx * 24, DIAL_Y - cx * 24);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, DIAL_Y, 3.5, 0, TAU);
    ctx.fillStyle = '#c39754';
    ctx.fill();
    ctx.strokeStyle = '#5a3c1a';
    ctx.lineWidth = 1;
    ctx.stroke();
  });

  // pen carriage, stylus and the curve drawn so far
  ctx.beginPath();
  ctx.roundRect(penX - 16, 442, 32, 20, 3);
  ctx.fillStyle = '#8a6430';
  ctx.fill();
  ctx.strokeStyle = '#4a3014';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#3a2510';
  ctx.beginPath();
  ctx.arc(penX - 9, 452, 1.8, 0, TAU);
  ctx.arc(penX + 9, 452, 1.8, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(penX, 440, 4.5, 0, TAU);
  ctx.fillStyle = '#d2a24a';
  ctx.fill();
  ctx.strokeStyle = '#6b4a22';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.strokeStyle = '#5a4a32';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(penX, 462);
  ctx.lineTo(penX, Math.max(470, penY - 3));
  ctx.stroke();
  if (penX > CHART_X0 + 1.5) {
    ctx.strokeStyle = '#2b3242';
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(CHART_X0, MEAN_Y);
    for (let x = CHART_X0 + 3; x <= penX; x += 3) {
      const t = ((x - CHART_X0) / (CHART_X1 - CHART_X0)) * CHART_DAYS;
      ctx.lineTo(x, MEAN_Y - sumAt(t) * SUM_SCALE);
    }
    ctx.lineTo(penX, penY);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(penX, penY, 2.8, 0, TAU);
  ctx.fillStyle = '#2b3242';
  ctx.fill();

  // the crank: rim, spokes, arm and handle, one lap per drag
  const ang = ((START_ANGLE + q * 360) * Math.PI) / 180;
  ctx.beginPath();
  ctx.arc(CRANK_X, CRANK_Y, CRANK_R, 0, TAU);
  ctx.strokeStyle = '#d2a24a';
  ctx.lineWidth = 11;
  ctx.stroke();
  ctx.strokeStyle = '#8a6430';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(CRANK_X, CRANK_Y, CRANK_R - 6.5, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CRANK_X, CRANK_Y, CRANK_R + 6.5, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = '#b88940';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  for (let k = 0; k < 5; k++) {
    const a = ((q * 360 + k * 72) * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(CRANK_X + Math.cos(a) * 16, CRANK_Y + Math.sin(a) * 16);
    ctx.lineTo(CRANK_X + Math.cos(a) * 70, CRANK_Y + Math.sin(a) * 70);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(CRANK_X, CRANK_Y, 16, 0, TAU);
  ctx.fillStyle = '#d2a24a';
  ctx.fill();
  ctx.strokeStyle = '#8a6430';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CRANK_X, CRANK_Y, 5, 0, TAU);
  ctx.fillStyle = '#6b4a22';
  ctx.fill();
  ctx.strokeStyle = '#8a6430';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(CRANK_X, CRANK_Y);
  ctx.lineTo(CRANK_X + Math.cos(ang) * ARM_R, CRANK_Y + Math.sin(ang) * ARM_R);
  ctx.stroke();
  ctx.strokeStyle = '#d2a24a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(CRANK_X, CRANK_Y);
  ctx.lineTo(CRANK_X + Math.cos(ang) * ARM_R, CRANK_Y + Math.sin(ang) * ARM_R);
  ctx.stroke();
  const kx = CRANK_X + Math.cos(ang) * (ARM_R + 6);
  const ky = CRANK_Y + Math.sin(ang) * (ARM_R + 6);
  ctx.beginPath();
  ctx.arc(kx, ky, 12, 0, TAU);
  ctx.fillStyle = '#3f2517';
  ctx.fill();
  ctx.strokeStyle = '#2a1810';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(kx, ky, 4.5, 0, TAU);
  ctx.fillStyle = '#d2a24a';
  ctx.fill();

  // readouts — every figure derived from the same progress value as the drawing
  const dayStr = (q * CHART_DAYS).toFixed(1) + ' / 22.0';
  const h = MEAN_LEVEL + sum;
  const hStr = (h >= 0 ? '+' : '−') + Math.abs(h).toFixed(2) + ' m';
  const cStr = String(Math.round(q * 360)).padStart(3, '0') + '°';
  if (dayOut.textContent !== dayStr) dayOut.textContent = dayStr;
  if (heightOut.textContent !== hStr) heightOut.textContent = hStr;
  if (crankOut.textContent !== cStr) crankOut.textContent = cStr;

  requestAnimationFrame(draw);
}

crankHit.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  dragging = true;
  dragX0 = e.clientX;
  dragP0 = target;
  crankHit.classList.add('grabbing');
  try {
    crankHit.setPointerCapture(e.pointerId);
  } catch {}
});
window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  target = clamp01(dragP0 + (e.clientX - dragX0) / (DRAG_PX * u));
});
const endDrag = () => {
  dragging = false;
  crankHit.classList.remove('grabbing');
};
window.addEventListener('pointerup', endDrag);
window.addEventListener('pointercancel', endDrag);

window.addEventListener('resize', layout);
layout();
requestAnimationFrame(draw);
document.fonts.ready.then(buildBg);
