/**
 * Flat-bed knitting machine. Every frame is a pure function of one clock: the carriage
 * shuttles across the needle bed, each pass leaves a row of loops that joins the fabric
 * hanging below the needles, and the yarn zigzags between the cone and the moving feeder.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PASSES = 3; // carriage passes before the knit is complete
const IDLE = 2.4; // seconds the bare threaded bed waits before the first pass
const PASS_T = 1.7; // seconds the carriage takes to cross the bed
const REST = 0.35; // seconds the carriage rests between passes
const HOLD = 3.2; // seconds the finished knit hangs before the fade
const FADE = 0.45; // seconds the fade back to the bare bed takes
const NEEDLES = 26; // needles across the bed
const ROW_H = 34; // px of fabric height per row at 720p
const BUILD_END = IDLE + PASSES * (PASS_T + REST);
const HOLD_END = BUILD_END + HOLD;
const LOOP = HOLD_END + FADE;
const COL = {
  paper: '#f2ecdf', bench: '#e3d8c0', benchLine: '#d2c3a4',
  bed: '#39424b', slot: '#20262d', needle: '#98a1ab', leg: '#2c343c',
  yarn: '#c14e2a', yarnDark: '#983a1c',
  carriage: '#2e3740', face: '#3d4854', brass: '#c9a35c',
};
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const copy = document.querySelector('[data-copy]');
const canvas = document.querySelector('[data-canvas]');
const chips = document.querySelector('[data-chips]');
const rowEl = document.querySelector('[data-row]');
const stsEl = document.querySelector('[data-sts]');
const stateEl = document.querySelector('[data-state]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1, H = 1, u = 1;
const bed = { x0: 0, x1: 0, y: 0, h: 0 };
let floorY = 0, parkL = 0, parkR = 0, fabricBase = 0, coneX = 0;
const needleXs = [];

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.55, Math.min(1.15, Math.min(W / 1280, H / 720)));
  const narrow = W < 960;
  const copyBottom = copy.getBoundingClientRect().bottom;
  bed.x0 = narrow ? W * 0.05 : W * 0.30;
  bed.x1 = W * 0.955;
  bed.y = narrow ? Math.min(H * 0.62, copyBottom + 40) : H * 0.54;
  bed.h = 26 * u;
  floorY = narrow ? H * 0.9 : H * 0.845;
  parkL = bed.x0 + 170 * u;
  parkR = bed.x1 - 150 * u;
  fabricBase = bed.y + bed.h + 30 * u;
  coneX = bed.x1 - 34 * u;
  needleXs.length = 0;
  const inset = 26 * u;
  for (let i = 0; i < NEEDLES; i++) {
    needleXs.push(bed.x0 + inset + ((bed.x1 - bed.x0 - inset * 2) * i) / (NEEDLES - 1));
  }
}

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x) => x * x * (3 - 2 * x);

let lastRow = -1, lastSts = -1, lastState = '';

function render(nowMs) {
  const t = (nowMs / 1000) % LOOP;
  const fade = Math.min(1, (LOOP - t) / FADE);

  let pass = 0, local = 0;
  if (t >= IDLE) {
    pass = Math.min(PASSES, Math.floor((t - IDLE) / (PASS_T + REST)) + 1);
    local = clamp01((t - (IDLE + (pass - 1) * (PASS_T + REST))) / PASS_T);
  }
  const rowsDone = t < IDLE ? 0 : local < 1 ? pass - 1 : pass;
  const dir = pass % 2 === 1 ? -1 : 1;
  const from = dir < 0 ? parkR : parkL;
  const to = dir < 0 ? parkL : parkR;
  const carX = t < IDLE ? parkR : from + (to - from) * smooth(local);
  const knitting = t >= IDLE && local < 1;
  const state = t < IDLE ? 'THREADED' : knitting ? 'KNITTING' : rowsDone >= PASSES ? 'COMPLETE' : 'RESTING';

  ctx.globalAlpha = 1;
  ctx.fillStyle = COL.paper;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = COL.bench;
  ctx.fillRect(0, floorY, W, H - floorY);
  ctx.fillStyle = COL.benchLine;
  for (let i = 1; i <= 3; i++) ctx.fillRect(0, floorY + ((H - floorY) * i) / 4, W, 1);

  ctx.globalAlpha = fade;

  // Bed legs.
  ctx.fillStyle = COL.leg;
  ctx.fillRect(bed.x0 + 46 * u, bed.y + bed.h - 2, 12 * u, floorY - bed.y - bed.h + 2);
  ctx.fillRect(bed.x1 - 170 * u, bed.y + bed.h - 2, 12 * u, floorY - bed.y - bed.h + 2);

  // Needle bed.
  ctx.fillStyle = COL.bed;
  ctx.beginPath();
  ctx.roundRect(bed.x0, bed.y, bed.x1 - bed.x0, bed.h, 6 * u);
  ctx.fill();
  ctx.fillStyle = COL.slot;
  ctx.fillRect(bed.x0 + 10 * u, bed.y + bed.h - 7 * u, bed.x1 - bed.x0 - 20 * u, 3 * u);

  // Needles with their latch hooks.
  ctx.strokeStyle = COL.needle;
  ctx.lineWidth = 2 * u;
  for (let i = 0; i < NEEDLES; i++) {
    const x = needleXs[i];
    ctx.beginPath();
    ctx.moveTo(x, bed.y + 8 * u);
    ctx.lineTo(x, bed.y - 26 * u);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, bed.y - 28 * u, 3.4 * u, Math.PI * 0.9, Math.PI * 2.1);
    ctx.stroke();
  }

  // Loops formed so far on the current pass.
  if (knitting) {
    ctx.fillStyle = COL.yarn;
    for (let i = 0; i < NEEDLES; i++) {
      const x = needleXs[i];
      const formed = dir < 0 ? x > carX + 6 * u : x < carX - 6 * u;
      if (!formed) continue;
      ctx.beginPath();
      ctx.ellipse(x, bed.y - 31 * u, 5 * u, 3.6 * u, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Hanging fabric: one row of stitch crowns per completed pass.
  for (let r = 0; r < rowsDone; r++) {
    const yR = fabricBase + (rowsDone - 1 - r) * ROW_H * u;
    ctx.globalAlpha = fade * (r === rowsDone - 1 ? 1 : 0.82);
    ctx.strokeStyle = COL.yarn;
    ctx.lineWidth = 2.4 * u;
    ctx.lineCap = 'round';
    for (let i = 0; i < NEEDLES; i++) {
      const x = needleXs[i];
      ctx.beginPath();
      ctx.moveTo(x - 6.5 * u, yR - 11 * u);
      ctx.lineTo(x, yR);
      ctx.lineTo(x + 6.5 * u, yR - 11 * u);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, yR - 11 * u, 6.5 * u, Math.PI * 0.95, Math.PI * 2.05);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = fade;

  // Take-down comb and weights under the fabric.
  if (rowsDone > 0) {
    const barY = fabricBase + (rowsDone - 1) * ROW_H * u + 16 * u;
    ctx.strokeStyle = 'rgba(43,38,32,0.35)';
    ctx.lineWidth = 1.5 * u;
    ctx.beginPath();
    ctx.moveTo(bed.x0 + 70 * u, bed.y + bed.h);
    ctx.lineTo(bed.x0 + 70 * u, barY + 9 * u);
    ctx.moveTo(bed.x1 - 70 * u, bed.y + bed.h);
    ctx.lineTo(bed.x1 - 70 * u, barY + 9 * u);
    ctx.stroke();
    ctx.fillStyle = COL.bed;
    ctx.fillRect(bed.x0 + 40 * u, barY, bed.x1 - bed.x0 - 80 * u, 9 * u);
    ctx.fillStyle = '#59626d';
    ctx.fillRect(bed.x0 + 150 * u, barY + 9 * u, 13 * u, 16 * u);
    ctx.fillRect(bed.x1 - 163 * u, barY + 9 * u, 13 * u, 16 * u);
  }

  // Yarn cone on the floor, wound with thread.
  ctx.fillStyle = '#cdbb97';
  ctx.beginPath();
  ctx.moveTo(coneX - 26 * u, floorY - 1);
  ctx.lineTo(coneX - 8 * u, floorY - 62 * u);
  ctx.lineTo(coneX + 8 * u, floorY - 62 * u);
  ctx.lineTo(coneX + 26 * u, floorY - 1);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = COL.yarn;
  ctx.lineWidth = 2.6 * u;
  for (let y = floorY - 8 * u; y > floorY - 60 * u; y -= 7 * u) {
    ctx.beginPath();
    ctx.moveTo(coneX - 26 * u, y);
    ctx.lineTo(coneX + 26 * u, y - 3 * u);
    ctx.stroke();
  }
  ctx.restore();

  // The thread from the cone to the carriage feeder.
  ctx.strokeStyle = COL.yarn;
  ctx.lineWidth = 1.9 * u;
  ctx.beginPath();
  ctx.moveTo(coneX, floorY - 62 * u);
  ctx.quadraticCurveTo((coneX + carX) / 2, bed.y + 116 * u, carX, bed.y + 36 * u);
  ctx.stroke();

  // Carriage astride the bed, feeder below it.
  ctx.fillStyle = COL.carriage;
  ctx.beginPath();
  ctx.roundRect(carX - 88 * u, bed.y - 44 * u, 176 * u, 66 * u, 10 * u);
  ctx.fill();
  ctx.fillStyle = COL.face;
  ctx.beginPath();
  ctx.roundRect(carX - 76 * u, bed.y - 34 * u, 152 * u, 34 * u, 7 * u);
  ctx.fill();
  ctx.fillStyle = 'rgba(12,16,20,0.55)';
  ctx.fillRect(carX - 76 * u, bed.y - 20 * u, 152 * u, 5 * u);
  ctx.fillStyle = COL.carriage;
  ctx.beginPath();
  ctx.roundRect(carX - 26 * u, bed.y - 58 * u, 52 * u, 14 * u, 7 * u);
  ctx.fill();
  ctx.fillStyle = COL.brass;
  ctx.beginPath();
  ctx.roundRect(carX + 36 * u, bed.y - 30 * u, 30 * u, 11 * u, 3 * u);
  ctx.fill();
  ctx.fillStyle = COL.yarnDark;
  ctx.beginPath();
  ctx.moveTo(carX - 9 * u, bed.y + 22 * u);
  ctx.lineTo(carX + 9 * u, bed.y + 22 * u);
  ctx.lineTo(carX, bed.y + 36 * u);
  ctx.closePath();
  ctx.fill();

  if (rowsDone !== lastRow) { rowEl.textContent = String(rowsDone); lastRow = rowsDone; }
  const sts = rowsDone * NEEDLES;
  if (sts !== lastSts) { stsEl.textContent = String(sts); lastSts = sts; }
  if (state !== lastState) { stateEl.textContent = state; lastState = state; }
  chips.style.opacity = String(Math.max(0, Math.min(1, fade)));
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
