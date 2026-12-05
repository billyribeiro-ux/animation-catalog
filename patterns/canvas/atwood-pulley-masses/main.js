/**
 * Atwood machine on a chalkboard. Each run hangs a new pair of masses over the pulley and
 * integrates the analytic solution — a = g(mh - ml)/(mh + ml), s = 1/2 a t^2 — until the
 * heavier mass bottoms out on the floor line. The pulley rotation is displacement over its
 * radius, so the wheel spins honestly. Runs are timed on a shared clock, so the demo
 * warm-starts mid-run, freezes its readouts at impact, wipes and loops without state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const GRAVITY = 9.81; // m/s^2
const PULLEY_R = 0.28; // pulley radius in metres; displacement / R gives the rotation
const RUNS = [
  { m: [2.0, 3.5], L: 3.2 }, // [mass left, mass right] kg, L = metres to the floor
  { m: [4.5, 1.5], L: 4.4 },
  { m: [3.0, 2.25], L: 3.6 },
  { m: [1.25, 4.0], L: 4.8 },
  { m: [2.75, 1.75], L: 3.0 },
  { m: [3.5, 2.0], L: 4.0 },
];
const HOLD = 1.4; // seconds the readouts stay frozen after the impact
const FADE = 0.5; // seconds the wipe to the next run takes
const WARMUP = 0.55; // seconds into the first run when the page opens
const CHALK = 'rgba(235, 238, 230, 0.92)';
const CHALK_DIM = 'rgba(235, 238, 230, 0.5)';
const YELLOW = '#ecd48a';
const BLUE = '#a9c6d9';
const BOARD = '#17251e';
const SERIF = '"Lora Var"';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const runs = RUNS.map((run) => {
  const [ml, mr] = run.m;
  const a = (GRAVITY * (mr - ml)) / (mr + ml);
  const T = Math.sqrt((2 * run.L) / Math.abs(a));
  return { ml, mr, L: run.L, a, T, loop: T + HOLD + FADE, heavy: mr > ml ? 1 : 0 };
});
const TOTAL = runs.reduce((sum, run) => sum + run.loop, 0);

const geo = { cx: 0, cy: 0, R: 0, startTop: 0, floorY: 0, blockW: 0, blockH: 0, boxX: 0, boxY: 0 };
let width = 1;
let height = 1;
let unit = 1;

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.25, Math.min(width / 1280, height / 720)));
  geo.cx = width * 0.52;
  geo.cy = height * 0.3;
  geo.R = 52 * unit;
  geo.startTop = height * 0.66;
  geo.floorY = height * 0.93;
  geo.blockW = 76 * unit;
  geo.blockH = 48 * unit;
  geo.boxX = width - 260 * unit;
  geo.boxY = height * 0.12;
}

// Chalk sub-scripted mass label, e.g. m2 = 3.5 kg, drawn in pieces.
function massLabel(x, y, index, value) {
  ctx.font = `italic 500 ${Math.round(16 * unit)}px ${SERIF}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('m', x, y);
  const w1 = ctx.measureText('m').width;
  ctx.font = `italic 500 ${Math.round(11 * unit)}px ${SERIF}`;
  ctx.fillText(String(index), x + w1, y + 3 * unit);
  const w2 = ctx.measureText(String(index)).width;
  ctx.font = `500 ${Math.round(13 * unit)}px ${MONO}`;
  ctx.fillText(` = ${value.toFixed(1)} kg`, x + w1 + w2 + 2 * unit, y);
}

function chalkSubFormula(cx, y) {
  const parts = [
    ['a = g \u00b7 (m', 0],
    ['2', 1],
    [' \u2212 m', 0],
    ['1', 1],
    [') / (m', 0],
    ['2', 1],
    [' + m', 0],
    ['1', 1],
    [')', 0],
  ];
  ctx.font = `italic 500 ${Math.round(15 * unit)}px ${SERIF}`;
  let total = 0;
  for (const [text, sub] of parts) {
    total += ctx.measureText(text).width + (sub ? 1 * unit : 0);
  }
  let x = cx - total / 2;
  ctx.textAlign = 'left';
  for (const [text, sub] of parts) {
    if (sub) {
      ctx.font = `italic 500 ${Math.round(10.5 * unit)}px ${SERIF}`;
      ctx.fillText(text, x, y + 3 * unit);
    } else {
      ctx.font = `italic 500 ${Math.round(15 * unit)}px ${SERIF}`;
      ctx.fillText(text, x, y);
    }
    x += ctx.measureText(text).width + (sub ? 1 * unit : 0);
  }
}

function drawArrow(x, yTop, len, dir, color) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.4 * unit;
  ctx.beginPath();
  ctx.moveTo(x, yTop);
  ctx.lineTo(x, yTop + dir * len);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 4.5 * unit, yTop + dir * (len - (dir > 0 ? 9 : -9)) * 1);
  ctx.lineTo(x + 4.5 * unit, yTop + dir * (len - (dir > 0 ? 9 : -9)));
  ctx.lineTo(x, yTop + dir * len);
  ctx.closePath();
  ctx.fill();
}

function draw(nowMs) {
  let tt = (nowMs / 1000 + WARMUP) % TOTAL;
  let run = runs[runs.length - 1];
  for (const r of runs) {
    if (tt < r.loop) {
      run = r;
      break;
    }
    tt -= r.loop;
  }
  const runT = tt;
  const impact = runT >= run.T;
  const t = Math.min(runT, run.T);
  const d = 0.5 * Math.abs(run.a) * t * t;
  const v = Math.abs(run.a) * t;
  const vmax = Math.abs(run.a) * run.T;
  const dropMax = geo.floorY - geo.blockH - 8 * unit - geo.startTop;
  const S = dropMax / run.L; // pixels per metre
  const alpha = impact ? Math.max(0.06, 1 - Math.max(0, runT - run.T - HOLD) / FADE) : 1;
  const theta = d / PULLEY_R;

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = BOARD;
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';

  // Pulley bracket, wheel and spokes.
  ctx.strokeStyle = CHALK;
  ctx.lineWidth = 2.6 * unit;
  ctx.beginPath();
  ctx.moveTo(geo.cx - 26 * unit, geo.cy - geo.R - 34 * unit);
  ctx.lineTo(geo.cx, geo.cy);
  ctx.lineTo(geo.cx + 26 * unit, geo.cy - geo.R - 34 * unit);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(geo.cx, geo.cy, geo.R, 0, Math.PI * 2);
  ctx.stroke();
  const rim = geo.R - 8 * unit;
  for (let s = 0; s < 6; s++) {
    const ang = theta + (s * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(geo.cx + Math.cos(ang) * rim * 0.35, geo.cy + Math.sin(ang) * rim * 0.35);
    ctx.lineTo(geo.cx + Math.cos(ang) * rim, geo.cy + Math.sin(ang) * rim);
    ctx.stroke();
  }
  ctx.fillStyle = CHALK;
  ctx.beginPath();
  ctx.arc(geo.cx, geo.cy, 5 * unit, 0, Math.PI * 2);
  ctx.fill();

  // Ropes and masses.
  const ropeY = geo.cy;
  for (let side = 0; side < 2; side++) {
    const isHeavy = run.heavy === side;
    const dir = isHeavy ? 1 : -1;
    const blockCx = geo.cx + (side === 0 ? -geo.R : geo.R);
    const top = geo.startTop + dir * d * S;
    ctx.strokeStyle = CHALK;
    ctx.lineWidth = 1.8 * unit;
    ctx.beginPath();
    ctx.moveTo(blockCx, ropeY);
    ctx.lineTo(blockCx, top);
    ctx.stroke();
    ctx.strokeStyle = isHeavy ? YELLOW : CHALK;
    ctx.lineWidth = 2.4 * unit;
    ctx.strokeRect(blockCx - geo.blockW / 2, top, geo.blockW, geo.blockH);
    ctx.strokeStyle = CHALK_DIM;
    ctx.lineWidth = 1 * unit;
    for (let htx = 5; htx < geo.blockW - 5; htx += 14) {
      ctx.beginPath();
      ctx.moveTo(blockCx - geo.blockW / 2 + htx, top + geo.blockH - 4);
      ctx.lineTo(blockCx - geo.blockW / 2 + htx + 9, top + 4);
      ctx.stroke();
    }
    massLabel(blockCx - 30 * unit, top - 12 * unit, side === 0 ? 1 : 2, side === 0 ? run.ml : run.mr);
    // Velocity arrow beside the block.
    if (v > 0.15) {
      drawArrow(blockCx + (side === 0 ? -geo.blockW / 2 - 14 : geo.blockW / 2 + 14) * unit, top + 6, Math.min(64 * unit, 10 * unit + v * 9 * unit), dir, YELLOW);
    }
  }

  // Floor line and impact dust.
  ctx.strokeStyle = CHALK_DIM;
  ctx.lineWidth = 1.6 * unit;
  ctx.setLineDash([9 * unit, 8 * unit]);
  ctx.beginPath();
  ctx.moveTo(geo.cx - geo.R - 130 * unit, geo.floorY);
  ctx.lineTo(geo.cx + geo.R + 130 * unit, geo.floorY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = `500 ${Math.round(11 * unit)}px ${MONO}`;
  ctx.fillStyle = CHALK_DIM;
  ctx.textAlign = 'left';
  ctx.fillText('floor', geo.cx + geo.R + 138 * unit, geo.floorY + 4 * unit);
  if (impact) {
    const fx = geo.cx + (run.heavy === 0 ? -geo.R : geo.R);
    // The impact moment stays on screen through the hold, pulsing so the freeze still reads.
    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(nowMs / 1000 * 7);
    ctx.strokeStyle = YELLOW;
    ctx.lineWidth = 2 * unit;
    for (let k = 0; k < 7; k++) {
      const spread = ((k - 3) / 3) * 26 * unit;
      ctx.beginPath();
      ctx.moveTo(fx + spread, geo.floorY - 2 * unit);
      ctx.lineTo(fx + spread * 1.5, geo.floorY - 10 * unit - Math.abs(3 - k) * 2 * unit);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Formula sits below the floor line: the band between pulley and floor is swept
  // by the rising mass's label, which would print over the formula mid-run.
  chalkSubFormula(geo.cx, height * 0.96);

  // Readout box.
  const bx = geo.boxX;
  const by = geo.boxY;
  const bw = 220 * unit;
  const bh = 160 * unit;
  ctx.strokeStyle = CHALK_DIM;
  ctx.lineWidth = 1.4 * unit;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 10 * unit);
  ctx.stroke();
  ctx.font = `500 ${Math.round(13.5 * unit)}px ${MONO}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = CHALK;
  const lines = [
    `t = ${t.toFixed(2)} s`,
    `s = ${d.toFixed(2)} m`,
    `v = ${v.toFixed(2)} m/s`,
    `a = ${Math.abs(run.a).toFixed(2)} m/s\u00b2`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, bx + 20 * unit, by + 30 * unit + i * 26 * unit));
  if (impact) {
    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(nowMs / 1000 * 7);
    ctx.fillStyle = YELLOW;
    ctx.fillText(`floor \u00b7 v = ${vmax.toFixed(2)} m/s`, bx + 20 * unit, by + 30 * unit + 4 * 26 * unit);
    ctx.globalAlpha = 1;
  }

  ctx.globalAlpha = 1;
}

function frame(nowMs) {
  draw(nowMs);
  requestAnimationFrame(frame);
}

layout();
draw(0);
const ready = ['400 16px "Inter Var"', '500 13px "Inter Var"', 'italic 500 16px "Lora Var"'].map((f) =>
  document.fonts.load(f)
);
Promise.all(ready).then(() => {
  layout();
  draw(0);
});
requestAnimationFrame(frame);

new ResizeObserver(layout).observe(hero);
