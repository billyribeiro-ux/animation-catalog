/**
 * Sheet formula cascade. A budget ledger is drawn on canvas with a real <input>
 * parked over cell B7. Typing a formula outlines each precedent cell as its
 * reference is completed; when the formula parses as complete the sheet commits
 * and a dependency wave recomputes it in topological order: dirty cells roll
 * their figures, thin arrows trace the graph edges, and the totals (right
 * column) settle last. Every frame is a pure function of the wave clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RATE = 0.08; // the committed formula multiplies its precedents by this
const ROLL_TIME = 0.18; // seconds one cell's figure takes to roll
const WASH_TIME = 0.8; // seconds for the wave wash to cross the sheet
const ARROW_DRAW = 0.16; // seconds an arrow takes to trace its edge
const ARROW_HOLD = 3.0; // seconds the traced graph stays lit
const ARROW_FADE = 0.7; // seconds the graph takes to fade after the hold
const SETTLE_T = 0.6; // wave clock at which the sheet reads settled
const INK = '#26324b';
const PEN = '#33589f'; // fountain-pen blue for the graph
const GREEN = '#1d6b45';
const DIM = '#8a7f66';
// ---------------------------------------------------------------------------------------------

// Sheet rows: header is row 1, categories rows 2..7, TOTAL row 8. Cell B7 = Buffer.
const ROWS = [
  // label, jan, feb, mar
  ['Rent', 1400, 1400, 1400],
  ['Groceries', 380, 410, 365],
  ['Transport', 120, 118, 132],
  ['Utilities', 165, 182, 154],
  ['Dining out', 96, 124, 88],
  ['Buffer', 150, 150, 150],
];
const HEAD = ['Jan', 'Feb', 'Mar', 'Q1'];
const LETTERS = ['A', 'B', 'C', 'D', 'E'];
const TOTAL_BAND = 7; // grid band of the TOTAL row (band 0 is the header)
const B7_BAND = 6; // grid band of the buffer cell

const NUM = (r, c) => ROWS[r][c + 1]; // numeric value of data col c (0..2); index 0 is the label
const colSumBase = (c) => {
  let s = 0;
  for (let r = 0; r < ROWS.length; r++) s += NUM(r, c);
  return s;
};
const GRAND_BASE = (() => {
  let s = 0;
  for (let r = 0; r < ROWS.length; r++) s += NUM(r, 0) + NUM(r, 1) + NUM(r, 2);
  return s;
})();

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const input = document.querySelector('[data-editor]');
const chip = document.querySelector('[data-chip]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let g = null; // geometry: card, bar, grid, cells

let committed = false;
let waveT0 = -1;
let newB7 = null;
let committedFormula = '';
let refs = []; // precedent refs parsed from the typed text, e.g. ['B2', ...]
let lastChip = '';

// d is a data row index (0..5); band is a grid row (0 header, 1..6 data, 7 total).
const cellVal = (d, c) => (committed && d === 5 && c === 0 ? newB7 : NUM(d, c));
const rowTotal = (d) => cellVal(d, 0) + cellVal(d, 1) + cellVal(d, 2);
const colSumCur = (c) => {
  let s = 0;
  for (let d = 0; d < ROWS.length; d++) s += cellVal(d, c);
  return s;
};
const grandTotal = () => {
  let s = 0;
  for (let d = 0; d < ROWS.length; d++) s += rowTotal(d);
  return s;
};
const val = (band, c) => {
  if (band === TOTAL_BAND) return c === 3 ? grandTotal() : colSumCur(c);
  return c === 3 ? rowTotal(band - 1) : cellVal(band - 1, c);
};

// Dirty-cell recomputation values: what each was, and what it becomes.
const valueBefore = (roll) => {
  if (roll.name === 'B7') return 150;
  if (roll.name === 'B8') return colSumBase(0);
  if (roll.name === 'E7') return NUM(5, 0) + NUM(5, 1) + NUM(5, 2);
  return GRAND_BASE;
};
const rolledValue = (roll) => {
  if (roll.name === 'B7') return newB7;
  if (roll.name === 'B8') return colSumCur(0);
  if (roll.name === 'E7') return rowTotal(5);
  return grandTotal();
};

// Dirty cells with their wave times (topological: B7, then B8/E7, then E8).
const ROLLS = [
  { name: 'B7', band: B7_BAND, col: 0, t0: 0.0 },
  { name: 'B8', band: TOTAL_BAND, col: 0, t0: 0.06 },
  { name: 'E7', band: B7_BAND, col: 3, t0: 0.08 },
  { name: 'E8', band: TOTAL_BAND, col: 3, t0: 0.16 },
];
const rollOf = (band, col) => ROLLS.find((r) => r.band === band && r.col === col) || null;

function layout() {
  W = Math.max(320, window.innerWidth);
  H = Math.max(320, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  const cardX = Math.round(W * 0.365);
  const cardW = Math.max(560, W - cardX - Math.round(W * 0.024));
  const cardY = Math.round(H * 0.089);
  const cardH = Math.max(460, H - cardY * 2);
  const barH = 46;
  const gutter = 34;
  const cols = 4;
  const pad = 16;
  const labelW = Math.max(120, Math.min(156, Math.round(W * 0.12)));
  const colW = Math.max(96, Math.floor((cardW - pad * 2 - gutter - labelW) / cols));
  const gx = cardX + pad + gutter;
  const gy = cardY + barH + 14;
  const headH = 34;
  const rowH = Math.max(44, Math.min(62, Math.floor((cardH - barH - 42 - headH) / 7)));
  g = { cardX, cardY, cardW, cardH, barH, gutter, labelW, colW, gx, gy, headH, rowH, pad };

  // Park the real input over cell B7 (grid band 6, data col 0), overflowing right.
  const cell = cellRect(B7_BAND, 0);
  input.style.left = Math.round(cell.x) + 'px';
  input.style.top = Math.round(cell.y) + 'px';
  input.style.width = Math.round(colW * 2.5) + 'px';
  input.style.height = Math.round(cell.h) + 'px';
  input.style.fontSize = Math.max(13, Math.min(17, Math.round(rowH * 0.27))) + 'px';
  input.style.lineHeight = Math.round(cell.h) + 'px';
  input.style.visibility = 'visible';
}

const cellRect = (band, col) => {
  // band 0 = header, bands 1..7 = data + total; col -1 = labels, 0..3 = data
  if (band === 0) {
    return { x: g.gx + g.labelW + col * g.colW, y: g.gy, w: g.colW, h: g.headH };
  }
  return {
    x: g.gx + g.labelW + col * g.colW,
    y: g.gy + g.headH + (band - 1) * g.rowH,
    w: g.colW,
    h: g.rowH,
  };
};

const parseRefs = (v) => (typeof v === 'string' ? v.match(/[A-Z]\d+/g) || [] : []);
const balanced = (v) => {
  let n = 0;
  for (const ch of v) {
    if (ch === '(') n++;
    if (ch === ')') n--;
  }
  return n === 0;
};

const commit = () => {
  if (committed) return;
  committedFormula = input.value;
  // Value of the formula: sum of the referenced cells, times RATE.
  let sum = 0;
  for (const ref of refs) {
    const col = ref.charCodeAt(0) - 65; // B -> data col 0
    const d = parseInt(ref.slice(1), 10) - 2; // sheet row n -> data row n-2
    if (d >= 0 && d < ROWS.length && col >= 0 && col < 3) sum += NUM(d, col);
  }
  newB7 = Math.round(sum * RATE);
  committed = true;
  waveT0 = performance.now();
  input.style.display = 'none';
};

input.addEventListener('focus', () => {
  if (!committed) {
    input.value = '150';
    input.select();
  }
});
input.addEventListener('input', () => {
  if (committed) return;
  refs = parseRefs(input.value);
  // "…*0.0" is not a rate yet: a trailing multiplier needs its full fraction.
  const m = input.value.match(/\*\s*([0-9.]+)$/);
  const rateOK = !m || /^\d*\.\d{2,}$/.test(m[1]);
  if (refs.length >= 5 && balanced(input.value) && /\d$/.test(input.value) && rateOK) commit();
});

function roundRect(x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawValue(x, y, w, h, text, color, size) {
  ctx.font = `500 ${size}px "Inter Var", sans-serif`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x + w - 12, y + h / 2 + 1);
}

function drawRoll(rect, fromN, toN, q, size) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4);
  ctx.clip();
  const midY = rect.y + rect.h / 2 + 1;
  const shift = rect.h * 0.85;
  ctx.font = `500 ${size}px "Inter Var", sans-serif`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const xr = rect.x + rect.w - 12;
  ctx.globalAlpha = Math.max(0, 1 - q * 1.3);
  ctx.fillStyle = INK;
  ctx.fillText(String(fromN), xr, midY - q * shift);
  ctx.globalAlpha = Math.min(1, q * 1.5);
  ctx.fillText(String(toN), xr, midY + (1 - q) * shift);
  ctx.globalAlpha = 1;
  ctx.restore();
}

// Arrow edges of the dirty subgraph, each a polyline between cell rects.
function edgePolylines() {
  const edges = [];
  const b7 = cellRect(B7_BAND, 0);
  const b8 = cellRect(TOTAL_BAND, 0);
  const e8 = cellRect(TOTAL_BAND, 3);
  const e7 = cellRect(B7_BAND, 3);
  refs.forEach((ref, i) => {
    const col = ref.charCodeAt(0) - 65;
    const band = parseInt(ref.slice(1), 10) - 1; // sheet row n -> grid band n-1
    const from = cellRect(band, col - 1);
    const laneX = from.x + 14;
    edges.push({
      pts: [
        [from.x + 4, from.y + from.h / 2],
        [laneX, from.y + from.h / 2],
        [laneX, b7.y + b7.h / 2],
        [b7.x + 4, b7.y + b7.h / 2],
      ],
      t0: 0.01 + i * 0.02,
      dur: ARROW_DRAW,
    });
  });
  edges.push({
    pts: [
      [b7.x + b7.w / 2, b7.y + b7.h / 2],
      [b7.x + b7.w / 2, b8.y],
    ],
    t0: 0.06,
    dur: ARROW_DRAW,
  });
  edges.push({
    pts: [
      [b7.x + b7.w, b7.y + b7.h / 2 - 11],
      [e7.x, e7.y + e7.h / 2 - 11],
    ],
    t0: 0.08,
    dur: ARROW_DRAW,
  });
  edges.push({
    pts: [
      [b8.x + b8.w, b8.y + b8.h / 2 - 11],
      [e8.x, e8.y + e8.h / 2 - 11],
    ],
    t0: 0.14,
    dur: ARROW_DRAW,
  });
  edges.push({
    pts: [
      [e7.x + e7.w / 2, e7.y + e7.h / 2],
      [e8.x + e8.w / 2, e8.y],
    ],
    t0: 0.16,
    dur: ARROW_DRAW,
  });
  return edges;
}

function drawEdge(edge, progress, alpha) {
  const pts = edge.pts;
  let total = 0;
  const segs = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const len = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    segs.push(len);
    total += len;
  }
  let remain = total * Math.min(1, Math.max(0, progress));
  ctx.strokeStyle = PEN;
  ctx.lineWidth = 4;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  let tip = pts[0];
  for (let i = 0; i < segs.length; i++) {
    if (remain <= 0) break;
    const f = Math.min(1, remain / segs[i]);
    tip = [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f];
    ctx.lineTo(tip[0], tip[1]);
    remain -= segs[i];
  }
  ctx.stroke();
  ctx.fillStyle = PEN;
  ctx.beginPath();
  ctx.arc(pts[0][0], pts[0][1], 4, 0, Math.PI * 2);
  ctx.fill();
  if (progress >= 1) {
    const a = pts[pts.length - 1];
    const b = pts[pts.length - 2];
    const ang = Math.atan2(a[1] - b[1], a[0] - b[0]);
    ctx.save();
    ctx.translate(a[0], a[1]);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-14, -8);
    ctx.lineTo(-14, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// Ref tag chip; drawn last so the arrow lanes never strike through its type.
function drawRefTag(ref) {
  const col = ref.charCodeAt(0) - 65;
  const band = parseInt(ref.slice(1), 10) - 1;
  if (band < 1 || band > 6 || col < 1 || col > 4) return;
  const rect = cellRect(band, col - 1);
  roundRect(rect.x + 1, rect.y + 1, 34, 19, 5);
  ctx.fillStyle = PEN;
  ctx.fill();
  ctx.font = '600 12px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f4eedd';
  ctx.fillText(ref, rect.x + 18, rect.y + 11);
}

function render(nowMs) {
  const tw = waveT0 < 0 ? -1 : Math.max(0, (nowMs - waveT0) / 1000);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#f4eedd';
  ctx.fillRect(0, 0, W, H);

  const editing = !committed && document.activeElement === input;
  const inWave = tw >= 0;
  const coversB7 = !committed && (editing || input.value !== '');

  // --- sheet card ---
  ctx.save();
  ctx.shadowColor = 'rgba(38, 50, 75, 0.18)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 10;
  roundRect(g.cardX, g.cardY, g.cardW, g.cardH, 12);
  ctx.fillStyle = '#fbf7ea';
  ctx.fill();
  ctx.restore();
  roundRect(g.cardX + 0.5, g.cardY + 0.5, g.cardW - 1, g.cardH - 1, 12);
  ctx.strokeStyle = 'rgba(38, 50, 75, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // --- formula bar ---
  ctx.strokeStyle = 'rgba(38, 50, 75, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(g.cardX, g.cardY + g.barH + 0.5);
  ctx.lineTo(g.cardX + g.cardW, g.cardY + g.barH + 0.5);
  ctx.stroke();
  const barText = committed ? committedFormula : editing || input.value !== '' ? input.value : '150';
  roundRect(g.cardX + 14, g.cardY + 11, 34, 24, 6);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.font = '600 11px "Inter Var", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f4eedd';
  ctx.fillText('B7', g.cardX + 31, g.cardY + 24);
  ctx.font = 'italic 500 15px "Lora Var", serif';
  ctx.fillStyle = DIM;
  ctx.textAlign = 'left';
  ctx.fillText('fx', g.cardX + 58, g.cardY + 24);
  ctx.font = `500 ${Math.max(12, Math.min(15, Math.round(g.rowH * 0.26)))}px "Inter Var", sans-serif`;
  ctx.fillStyle = INK;
  const fxText = barText.length > 46 ? barText.slice(0, 46) + '…' : barText;
  ctx.fillText(fxText, g.cardX + 82, g.cardY + 24);
  ctx.font = '600 10px "Inter Var", sans-serif';
  ctx.fillStyle = DIM;
  ctx.textAlign = 'right';
  ctx.fillText('Q1 HOUSEHOLD BUDGET · GBP', g.cardX + g.cardW - 16, g.cardY + 24);

  // --- cell tints: wave wash (multiply, so it tints the cream) + dirty flashes ---
  const b7c = cellRect(B7_BAND, 0);
  const e8c = cellRect(TOTAL_BAND, 3);
  const ax = b7c.x + b7c.w / 2;
  const ay = b7c.y + b7c.h / 2;
  const bx = e8c.x + e8c.w / 2;
  const by = e8c.y + e8c.h / 2;
  const diag = Math.hypot(bx - ax, by - ay) || 1;
  const u = inWave ? Math.min(1.08, tw / WASH_TIME) : -1;

  for (let band = 0; band <= TOTAL_BAND; band++) {
    for (let c = -1; c < 4; c++) {
      const rect = cellRect(band, c);
      const cx = rect.x + rect.w / 2;
      const cy = rect.y + rect.h / 2;
      const proj = ((cx - ax) * (bx - ax) + (cy - ay) * (by - ay)) / (diag * diag);
      let wash = 0;
      if (u >= 0 && u <= 1.08) {
        const d = (proj - u) * diag;
        wash = 0.09 * Math.exp(-((d / 50) ** 2)) * Math.min(1, Math.max(0, (1.08 - u) * 6));
      }
      if (c === 3 && band > 0) {
        ctx.fillStyle = band === TOTAL_BAND ? '#eef4e3' : '#f3f7ea';
        ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      } else if (band > 0 && band % 2 === 0) {
        ctx.fillStyle = 'rgba(38, 50, 75, 0.03)';
        ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      }
      const roll = inWave ? rollOf(band, c) : null;
      if (roll) {
        // persistent recalc wash: once a cell goes dirty it holds >=14% colour
        const born = Math.min(1, Math.max(0, (tw - roll.t0) / 0.15));
        if (born > 0) {
          ctx.fillStyle = `rgba(58, 96, 170, ${(0.16 * born).toFixed(3)})`;
          ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
        }
        const fMid = roll.t0 + ROLL_TIME * 0.5;
        const flash = 0.2 * Math.exp(-(((tw - fMid) / 0.13) ** 2));
        if (flash > 0.004) {
          ctx.fillStyle = `rgba(29, 107, 69, ${flash.toFixed(3)})`;
          ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
        }
      }
      if (wash > 0.004) {
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = `rgba(58, 96, 170, ${wash.toFixed(3)})`;
        ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
        ctx.restore();
      }
    }
  }

  // --- grid lines ---
  ctx.strokeStyle = 'rgba(38, 50, 75, 0.26)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let band = 1; band <= TOTAL_BAND; band++) {
    const yy = g.gy + g.headH + band * g.rowH;
    ctx.moveTo(g.gx, yy + 0.5);
    ctx.lineTo(g.gx + g.labelW + 4 * g.colW, yy + 0.5);
  }
  for (let c = 0; c <= 4; c++) {
    const x = g.gx + g.labelW + c * g.colW;
    ctx.moveTo(x + 0.5, g.gy);
    ctx.lineTo(x + 0.5, g.gy + g.headH + TOTAL_BAND * g.rowH);
  }
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(g.gx + g.labelW, g.gy + g.headH - 8);
  ctx.lineTo(g.gx + g.labelW + 4 * g.colW, g.gy + g.headH - 8);
  ctx.stroke();

  // --- header row ---
  for (let c = 0; c < 4; c++) {
    const rect = cellRect(0, c);
    ctx.font = '600 9px "Inter Var", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = DIM;
    ctx.fillText(LETTERS[c + 1], rect.x + 7, rect.y + 13);
    ctx.font = '600 11px "Inter Var", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = c === 3 ? GREEN : '#6b6250';
    ctx.fillText(HEAD[c].toUpperCase(), rect.x + rect.w / 2, rect.y + 25);
  }
  // row numbers gutter (header is sheet row 1, so the buffer row reads 7)
  for (let band = 0; band <= TOTAL_BAND; band++) {
    const rect = cellRect(band, 0);
    ctx.font = '500 10px "Inter Var", sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = band === B7_BAND || band === TOTAL_BAND ? GREEN : DIM;
    ctx.fillText(String(band + 1), g.gx + g.gutter - 16, rect.y + rect.h / 2 + 1);
  }
  // label column
  ROWS.forEach(([label], d) => {
    const rect = cellRect(d + 1, -1);
    ctx.font = `italic 500 ${d === 5 ? 14 : 15}px "Lora Var", serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = d === 5 ? GREEN : '#4d4433';
    ctx.fillText(label, rect.x + 4, rect.y + rect.h / 2 + 1);
  });
  const tRect = cellRect(TOTAL_BAND, -1);
  ctx.font = '600 11px "Inter Var", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = GREEN;
  ctx.fillText('TOTAL', tRect.x + 4, tRect.y + tRect.h / 2 + 1);

  // --- values ---
  const vSize = Math.max(13, Math.min(16, Math.round(g.rowH * 0.27)));
  for (let band = 1; band <= TOTAL_BAND; band++) {
    for (let c = 0; c < 4; c++) {
      const rect = cellRect(band, c);
      const roll = inWave ? rollOf(band, c) : null;
      const green = c === 3 || band === TOTAL_BAND;
      if (roll) {
        const rollSize = Math.max(vSize, 30); // dirty digits stand >=20px tall
        const q = Math.min(1, Math.max(0, (tw - roll.t0) / ROLL_TIME));
        if (q >= 1) {
          drawValue(rect.x, rect.y, rect.w, rect.h, String(rolledValue(roll)), green ? GREEN : INK, rollSize);
        } else {
          drawRoll(rect, valueBefore(roll), rolledValue(roll), q, rollSize);
        }
      } else {
        if (band === B7_BAND && c === 0 && coversB7) continue; // the input covers B7
        drawValue(rect.x, rect.y, rect.w, rect.h, String(val(band, c)), green ? GREEN : INK, vSize);
      }
    }
  }

  // --- precedent outlines while typing (and a beat into the wave) ---
  const showRefs = !committed ? refs.length > 0 : tw < 0.5;
  if (showRefs) {
    for (const ref of refs) {
      const col = ref.charCodeAt(0) - 65;
      const band = parseInt(ref.slice(1), 10) - 1;
      if (band < 1 || band > 6 || col < 1 || col > 4) continue;
      const rect = cellRect(band, col - 1);
      ctx.fillStyle = 'rgba(51, 88, 159, 0.14)';
      ctx.fillRect(rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2);
      ctx.strokeStyle = PEN;
      ctx.lineWidth = 3;
      ctx.strokeRect(rect.x + 1.5, rect.y + 1.5, rect.w - 3, rect.h - 3);
      ctx.fillStyle = PEN;
      ctx.fillRect(rect.x + rect.w - 11, rect.y + rect.h - 11, 10, 10); // 10px corner tick
      drawRefTag(ref);
    }
  }

  // --- selection ring on B7 until commit ---
  if (!committed) {
    const rect = cellRect(B7_BAND, 0);
    ctx.strokeStyle = PEN;
    ctx.lineWidth = 2;
    ctx.strokeRect(rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2);
    ctx.fillStyle = PEN;
    ctx.fillRect(rect.x + rect.w - 6, rect.y + rect.h - 6, 6, 6);
  }

  // --- traced graph ---
  if (inWave) {
    const fade = tw <= ARROW_HOLD ? 1 : Math.max(0, 1 - (tw - ARROW_HOLD) / ARROW_FADE);
    if (fade > 0) {
      for (const edge of edgePolylines()) {
        const p = (tw - edge.t0) / edge.dur;
        if (p <= 0) continue;
        drawEdge(edge, p, 0.95 * fade);
      }
    }
  }
  if (showRefs) {
    for (const ref of refs) drawRefTag(ref); // keep the chips above the arrow lanes
  }

  // --- chip ---
  let chipText;
  if (!committed) {
    chipText = editing ? `editing — ${refs.length} precedents` : 'idle — B7 selected';
  } else if (tw < SETTLE_T) {
    chipText = 'recalc — 4 cells dirty';
  } else {
    chipText = 'settled — totals true';
  }
  if (chipText !== lastChip) {
    chip.textContent = chipText;
    lastChip = chipText;
  }
}

let started = false;
function start() {
  if (started) return;
  started = true;
  layout();
  requestAnimationFrame(function frame(now) {
    render(now);
    requestAnimationFrame(frame);
  });
}

window.addEventListener('resize', () => {
  layout();
});

Promise.all([
  document.fonts.load('500 16px "Inter Var"'),
  document.fonts.load('600 12px "Inter Var"'),
  document.fonts.load('italic 500 15px "Lora Var"'),
])
  .then(start)
  .catch(start);
setTimeout(start, 1600);
