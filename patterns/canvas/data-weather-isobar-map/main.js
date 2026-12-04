/**
 * Animated isobar chart. A barometric pressure field — two drifting lows, two highs and
 * a slow ripple — is sampled into a grid each frame and contoured with marching squares
 * at nine levels. Extreme levels are styled as dashed red lows and solid blue highs, the
 * contour midpoints carry hPa labels, and station plots report temperature derived from
 * the same field so everything drifts together.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 72;          // field samples across
const ROWS = 40;          // field samples down
const BASE = 1013;        // mean pressure, hPa
const STEP = 4;           // isobar interval, hPa
const LEVELS = [996, 1000, 1004, 1008, 1012, 1016, 1020, 1024, 1028];
const DRIFT = 0.13;       // overall speed of the weather systems
const LABELS_PER_LEVEL = 8;
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const SERIF = '"Lora Var", Georgia, serif';
const SANS = '"Inter Var", sans-serif';
const PAPER = '#efe9db';
const INK = 'rgba(41,52,64,0.42)';
const LOWC = 'rgba(179,64,42,0.85)';
const HIGHC = 'rgba(43,95,168,0.8)';

const field = new Float32Array((COLS + 1) * (ROWS + 1));
const segs = new Float32Array(COLS * ROWS * 8);
let nS = 0;
// Edge-point scratch, so the contour pass allocates nothing per segment.
let ex1 = 0, ey1 = 0, sx = 0, sy = 0;

// Flat marching-squares table: [edgeA, edgeB, edgeA, edgeB, ..., 0] per case, edges are
// 0 top, 1 right, 2 bottom, 3 left. Every case ends with a 0 terminator; two segments
// max per cell (the saddle cases 5 and 10).
const CELLS = new Int8Array([
  0,
  3, 2, 0,
  2, 1, 0,
  3, 1, 0,
  0, 1, 0,
  0, 3, 2, 1, 0,
  0, 2, 0,
  0, 3, 0,
  0, 3, 0,
  0, 2, 0,
  0, 1, 3, 2, 0,
  0, 1, 0,
  3, 1, 0,
  2, 1, 0,
  3, 2, 0,
  0,
]);
const CELLS_AT = [0, 1, 4, 7, 10, 13, 18, 21, 24, 27, 30, 35, 38, 41, 44, 47];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 0, H = 0, ox = 32, oy = 32, chartW = 100, chartH = 100;
let g = new Float32Array(16); // per-centre state: x, y, w^2, amp, times 4

// Per-centre motion: two lows and two highs wander on slow loops.
const MOTION = [
  { fx: 0.34, ax: 0.1, px: 0.21, fy: 0.44, ay: 0.12, py: 0.16, w: 195, amp: -17 },
  { fx: 0.72, ax: 0.08, px: 0.13, fy: 0.72, ay: 0.1, py: 0.19, w: 150, amp: -12 },
  { fx: 0.62, ax: 0.09, px: 0.17, fy: 0.3, ay: 0.1, py: 0.12, w: 215, amp: 14 },
  { fx: 0.16, ax: 0.07, px: 0.24, fy: 0.78, ay: 0.08, py: 0.22, w: 135, amp: 9 },
];

function evalField(t) {
  const tt = t * DRIFT;
  for (let k = 0; k < 4; k++) {
    const m = MOTION[k];
    g[k * 4] = ox + chartW * (m.fx + m.ax * Math.sin(tt + m.px));
    g[k * 4 + 1] = oy + chartH * (m.fy + m.ay * Math.cos(tt * 0.8 + m.py));
    g[k * 4 + 2] = m.w * m.w;
    g[k * 4 + 3] = m.amp;
  }
  let i = 0;
  for (let r = 0; r <= ROWS; r++) {
    const y = oy + (r / ROWS) * chartH;
    const v = r / ROWS;
    for (let c = 0; c <= COLS; c++, i++) {
      const x = ox + (c / COLS) * chartW;
      const u = c / COLS;
      let p = BASE;
      for (let k = 0; k < 4; k++) {
        const dx = x - g[k * 4];
        const dy = y - g[k * 4 + 1];
        p += g[k * 4 + 3] * Math.exp(-(dx * dx + dy * dy) / g[k * 4 + 2]);
      }
      p += 5 * Math.sin(u * 4.4 + t * 0.16) * Math.cos(v * 3.2 - t * 0.12);
      p += 2.5 * Math.sin((u + v) * 6.1 + t * 0.21);
      field[i] = p;
    }
  }
}

function pressureAt(x, y, t) {
  let p = BASE;
  for (let k = 0; k < 4; k++) {
    const dx = x - g[k * 4];
    const dy = y - g[k * 4 + 1];
    p += g[k * 4 + 3] * Math.exp(-(dx * dx + dy * dy) / g[k * 4 + 2]);
  }
  return p;
}

function contour(level) {
  nS = 0;
  const cw = chartW / COLS;
  const chh = chartH / ROWS;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const i = r * (COLS + 1) + c;
      const v00 = field[i];
      const v10 = field[i + 1];
      const v01 = field[i + COLS + 1];
      const v11 = field[i + COLS + 2];
      let b = 0;
      if (v00 > level) b |= 8;
      if (v10 > level) b |= 4;
      if (v11 > level) b |= 2;
      if (v01 > level) b |= 1;
      if (b === 0 || b === 15) continue;
      const x = ox + c * cw;
      const y = oy + r * chh;
      const at = CELLS_AT[b];
      for (let k = at; k < CELLS.length && CELLS[k] !== 0; k += 2) {
        edgePoint(CELLS[k], v00, v10, v11, v01, level, x, y, cw, chh);
        ex1 = sx;
        ey1 = sy;
        edgePoint(CELLS[k + 1], v00, v10, v11, v01, level, x, y, cw, chh);
        segs[nS * 4] = ex1;
        segs[nS * 4 + 1] = ey1;
        segs[nS * 4 + 2] = sx;
        segs[nS * 4 + 3] = sy;
        nS++;
      }
    }
  }
}

function edgePoint(e, v00, v10, v11, v01, level, x, y, cw, chh) {
  if (e === 0) {
    sx = x + (cw * (level - v00)) / (v10 - v00);            // top
    sy = y;
  } else if (e === 1) {
    sx = x + cw;                                            // right
    sy = y + (chh * (level - v10)) / (v11 - v10);
  } else if (e === 2) {
    sx = x + (cw * (level - v01)) / (v11 - v01);            // bottom
    sy = y + chh;
  } else {
    sx = x;                                                 // left
    sy = y + (chh * (level - v00)) / (v01 - v00);
  }
}

const STATIONS = [
  [0.18, 0.3], [0.3, 0.62], [0.42, 0.44], [0.52, 0.72], [0.6, 0.34],
  [0.72, 0.56], [0.84, 0.4], [0.88, 0.72], [0.24, 0.82],
];

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ox = 32;
  oy = 32;
  chartW = W - 64;
  chartH = H - 64;
}

function render(now) {
  const t = now / 1000;
  evalField(t);

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);

  // Graticule.
  ctx.beginPath();
  for (let k = 1; k < 8; k++) {
    const x = ox + (k / 8) * chartW;
    ctx.moveTo(x, oy);
    ctx.lineTo(x, oy + chartH);
  }
  for (let k = 1; k < 5; k++) {
    const y = oy + (k / 5) * chartH;
    ctx.moveTo(ox, y);
    ctx.lineTo(ox + chartW, y);
  }
  ctx.strokeStyle = 'rgba(41,52,64,0.07)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Isobars, styled by level.
  for (let li = 0; li < LEVELS.length; li++) {
    const level = LEVELS[li];
    contour(level);
    if (nS === 0) continue;
    ctx.beginPath();
    for (let s = 0; s < nS; s++) {
      ctx.moveTo(segs[s * 4], segs[s * 4 + 1]);
      ctx.lineTo(segs[s * 4 + 2], segs[s * 4 + 3]);
    }
    if (li <= 1) {
      ctx.setLineDash([7, 5]);
      ctx.strokeStyle = LOWC;
      ctx.lineWidth = 1.4;
    } else if (li >= LEVELS.length - 2) {
      ctx.setLineDash([]);
      ctx.strokeStyle = HIGHC;
      ctx.lineWidth = 1.3;
    } else {
      ctx.setLineDash([]);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Contour labels on a paper halo.
    const step = Math.max(1, Math.floor(nS / LABELS_PER_LEVEL));
    ctx.font = `500 10px ${MONO}`;
    ctx.textAlign = 'center';
    for (let s = 0; s < nS; s += step) {
      const mx = (segs[s * 4] + segs[s * 4 + 2]) / 2;
      const my = (segs[s * 4 + 1] + segs[s * 4 + 3]) / 2;
      if (mx < ox + 44 || mx > ox + chartW - 44 || my < oy + 30 || my > oy + chartH - 30) continue;
      const label = String(level);
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(239,233,219,0.85)';
      ctx.fillRect(mx - tw / 2 - 3, my - 6, tw + 6, 12);
      ctx.fillStyle = li <= 1 ? '#a03a26' : li >= LEVELS.length - 2 ? '#2b5fa8' : '#4d5560';
      ctx.fillText(label, mx, my + 3.5);
    }
  }

  // Station plots: temperature derived from the same field.
  ctx.font = `500 9px ${MONO}`;
  ctx.textAlign = 'left';
  for (const [fx, fy] of STATIONS) {
    const x = ox + fx * chartW;
    const y = oy + fy * chartH;
    const temp = Math.round((pressureAt(x, y, t) - 1008) * 0.55 + 9);
    ctx.beginPath();
    ctx.arc(x, y, 2.4, 0, TAU);
    ctx.fillStyle = 'rgba(41,52,64,0.55)';
    ctx.fill();
    ctx.fillStyle = 'rgba(41,52,64,0.72)';
    ctx.fillText(`${temp}°`, x + 8, y + 3);
  }

  // H/L markers at the moving centres.
  ctx.textAlign = 'center';
  for (let k = 0; k < 4; k++) {
    const x = g[k * 4];
    const y = g[k * 4 + 1];
    const isLow = MOTION[k].amp < 0;
    ctx.font = `italic 700 30px ${SERIF}`;
    ctx.fillStyle = isLow ? '#b3402a' : '#2b5fa8';
    ctx.fillText(isLow ? 'L' : 'H', x, y + 8);
    ctx.font = `500 10px ${MONO}`;
    const p = Math.round(BASE + MOTION[k].amp + Math.sin(t * 0.9 + k * 2.1) * 1.4);
    ctx.fillStyle = 'rgba(41,52,64,0.75)';
    ctx.fillText(`${p} hPa`, x, y + 28);
  }

  // Chart frame, ticks and legends.
  ctx.strokeStyle = 'rgba(41,52,64,0.5)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(ox, oy, chartW, chartH);
  ctx.beginPath();
  for (let k = 0; k <= 8; k++) {
    const x = ox + (k / 8) * chartW;
    ctx.moveTo(x, oy);
    ctx.lineTo(x, oy + 6);
    ctx.moveTo(x, oy + chartH);
    ctx.lineTo(x, oy + chartH - 6);
  }
  ctx.strokeStyle = 'rgba(41,52,64,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.font = `600 10px ${SANS}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#5d564a';
  ctx.fillText('SYNOPTIC CHART · VALID 12Z', ox + chartW - 16, oy + 22);

  const lx = ox + 16;
  const ly = oy + chartH - 34;
  ctx.textAlign = 'left';
  ctx.font = `500 10px ${MONO}`;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(lx, ly - 3);
  ctx.lineTo(lx + 26, ly - 3);
  ctx.stroke();
  ctx.fillStyle = 'rgba(41,52,64,0.75)';
  ctx.fillText('isobar · every 4 hPa', lx + 34, ly);
  ctx.setLineDash([5, 4]);
  ctx.strokeStyle = LOWC;
  ctx.beginPath();
  ctx.moveTo(lx, ly + 13);
  ctx.lineTo(lx + 26, ly + 13);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#a03a26';
  ctx.fillText('low centre', lx + 34, ly + 16);
  ctx.strokeStyle = HIGHC;
  ctx.beginPath();
  ctx.moveTo(lx, ly + 29);
  ctx.lineTo(lx + 26, ly + 29);
  ctx.stroke();
  ctx.fillStyle = '#2b5fa8';
  ctx.fillText('high centre', lx + 34, ly + 32);
}

layout();
window.addEventListener('resize', layout);
if (document.fonts && document.fonts.load) {
  document.fonts.load('italic 700 30px "Lora Var"');
  document.fonts.load('500 10px ui-monospace');
}

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
