/**
 * Tape measure: pressing the page hooks the tape's anchor; dragging pays the blade out to
 * the cursor. Minor ticks every 10 px, numbered majors every 50 px, a live pixel readout
 * riding the hook, and the release keeps the measurement on the paper until the next press.
 */

// --- Tunables ---------------------------------------------------------------------------------
const TICK_MINOR = 10; // px between the small ticks
const TICK_MAJOR = 50; // px between the numbered ticks
const BLADE_WIDTH = 15; // thickness of the tape blade
const PAYOUT = 0.2; // how fast the shown length chases the true distance, per frame
const MAX_SPAN = 3000; // longest distance the readout will report
const INK = '#221d12';
const AMBER = '#e3a91c';
const AMBER_EDGE = '#8a6408';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
const pointer = { x: 0, y: 0, seen: false };
const tape = {
  live: false,
  pressing: false,
  ax: 0,
  ay: 0,
  bx: 0,
  by: 0,
  shown: 0,
  pop: 0,
};

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!pointer.seen) {
    pointer.x = width * 0.64;
    pointer.y = height * 0.6;
  }
}
new ResizeObserver(resize).observe(stage);
resize();

const toLocal = (event) => {
  const box = stage.getBoundingClientRect();
  return { x: event.clientX - box.left, y: event.clientY - box.top };
};

stage.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  event.preventDefault();
  const p = toLocal(event);
  pointer.x = p.x;
  pointer.y = p.y;
  pointer.seen = true;
  tape.ax = p.x;
  tape.ay = p.y;
  tape.bx = p.x;
  tape.by = p.y;
  tape.live = true;
  tape.pressing = true;
  tape.shown = 0;
  tape.pop = 1;
  try {
    stage.setPointerCapture(event.pointerId);
  } catch {
    /* capture is best-effort */
  }
});

window.addEventListener('pointermove', (event) => {
  const p = toLocal(event);
  pointer.x = p.x;
  pointer.y = p.y;
  pointer.seen = true;
  if (tape.pressing) {
    tape.bx = p.x;
    tape.by = p.y;
  }
});

const release = () => {
  tape.pressing = false;
};
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);

function drawCrosshair(now) {
  const reach = 24 + 5 * (0.5 + 0.5 * Math.sin(now * 2.2));
  ctx.strokeStyle = 'rgba(34, 29, 18, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pointer.x - reach, pointer.y);
  ctx.lineTo(pointer.x - 9, pointer.y);
  ctx.moveTo(pointer.x + 9, pointer.y);
  ctx.lineTo(pointer.x + reach, pointer.y);
  ctx.moveTo(pointer.x, pointer.y - reach);
  ctx.lineTo(pointer.x, pointer.y - 9);
  ctx.moveTo(pointer.x, pointer.y + 9);
  ctx.lineTo(pointer.x, pointer.y + reach);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(pointer.x, pointer.y, 3.5, 0, Math.PI * 2);
  ctx.stroke();
}

function drawTape() {
  const dx = tape.bx - tape.ax;
  const dy = tape.by - tape.ay;
  const real = Math.min(MAX_SPAN, Math.hypot(dx, dy));
  tape.shown += (real - tape.shown) * PAYOUT;
  const len = tape.shown;
  tape.pop += (0 - tape.pop) * 0.1;
  const ang = Math.atan2(dy, dx);
  const cos = Math.cos(ang);
  const sin = Math.sin(ang);
  const nx = -sin;
  const ny = cos;
  const side = ny > 0 ? -1 : 1; // keep ticks and labels on the upper face of the blade
  const ex = tape.ax + cos * len;
  const ey = tape.ay + sin * len;

  // drop shadow, blade, centre hairline, edge lines
  ctx.lineCap = 'butt';
  ctx.strokeStyle = 'rgba(34, 29, 18, 0.16)';
  ctx.lineWidth = BLADE_WIDTH;
  ctx.beginPath();
  ctx.moveTo(tape.ax + 3, tape.ay + 5);
  ctx.lineTo(ex + 3, ey + 5);
  ctx.stroke();
  ctx.strokeStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(tape.ax, tape.ay);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(34, 29, 18, 0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(tape.ax, tape.ay);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.strokeStyle = AMBER_EDGE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(tape.ax + (nx * BLADE_WIDTH) / 2, tape.ay + (ny * BLADE_WIDTH) / 2);
  ctx.lineTo(ex + (nx * BLADE_WIDTH) / 2, ey + (ny * BLADE_WIDTH) / 2);
  ctx.moveTo(tape.ax - (nx * BLADE_WIDTH) / 2, tape.ay - (ny * BLADE_WIDTH) / 2);
  ctx.lineTo(ex - (nx * BLADE_WIDTH) / 2, ey - (ny * BLADE_WIDTH) / 2);
  ctx.stroke();

  // ticks every 10 px, numbered every 50 px
  ctx.fillStyle = INK;
  ctx.strokeStyle = 'rgba(34, 29, 18, 0.6)';
  ctx.font = '600 10px ' + MONO;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let d = TICK_MINOR; d <= len; d += TICK_MINOR) {
    const major = d % TICK_MAJOR === 0;
    const reach = (major ? 12 : 6) * side;
    const tx = tape.ax + cos * d;
    const ty = tape.ay + sin * d;
    ctx.lineWidth = major ? 1.6 : 1;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx + nx * reach, ty + ny * reach);
    ctx.stroke();
    if (major) ctx.fillText(String(d), tx + nx * (reach + 11), ty + ny * (reach + 11));
  }

  // anchor housing
  ctx.save();
  ctx.translate(tape.ax, tape.ay);
  ctx.rotate(ang);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(-34, -20, 46, 40, 9);
  ctx.fill();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.arc(-6, 0, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(-6, 0, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // end hook
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ex + nx * 11, ey + ny * 11);
  ctx.lineTo(ex - nx * 11, ey - ny * 11);
  ctx.stroke();

  // live readout pill riding just past the hook
  const label = Math.round(len) + ' px';
  const sub = (len / 96).toFixed(1) + ' in';
  ctx.font = '600 15px ' + MONO;
  const wMain = ctx.measureText(label).width;
  ctx.font = '500 10px ' + MONO;
  const wSub = ctx.measureText(sub).width;
  const boxW = Math.max(wMain, wSub) + 28;
  const boxH = 46;
  let px = ex + nx * 34 - boxW / 2;
  let py = ey + ny * 34 - boxH / 2;
  px = Math.max(8, Math.min(width - boxW - 8, px));
  py = Math.max(8, Math.min(height - boxH - 8, py));
  const cx = px + boxW / 2;
  const cy = py + boxH / 2;
  ctx.strokeStyle = 'rgba(34, 29, 18, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(ex, ey);
  ctx.lineTo(cx, cy);
  ctx.stroke();
  ctx.save();
  ctx.translate(cx, cy);
  const s = 1 + tape.pop * 0.4;
  ctx.scale(s, s);
  ctx.fillStyle = '#fffdf6';
  ctx.strokeStyle = 'rgba(34, 29, 18, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, 9);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = '600 15px ' + MONO;
  ctx.fillText(label, 0, -6);
  ctx.fillStyle = 'rgba(34, 29, 18, 0.55)';
  ctx.font = '500 10px ' + MONO;
  ctx.fillText(sub, 0, 11);
  ctx.restore();
}

let last = performance.now();
function frame(now) {
  last = now;
  ctx.clearRect(0, 0, width, height);
  if (tape.live) drawTape();
  else drawCrosshair(now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
