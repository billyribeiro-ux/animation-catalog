/**
 * A ledger fills by hand. The red margin rules draw in, a fountain nib travels the page
 * writing every entry with ink bleed, the sums tally in copperplate numerals and the
 * accountant initials the balanced page. Every mark is a pure function of one clock, so the
 * sequence warms up, holds, fades and loops without keeping state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const RULE_DRAW = 0.5; // seconds the red margin rules take to draw in
const TITLE_AT = 0.16; // seconds in, when the nib starts the heading (done before the first capture)
const TITLE_CPS = 20; // characters per second for the heading
const CPS = 110; // characters per second for entries
const TOTAL_CPS = 42; // characters per second for the tallied sums
const ROW_GAP = 0.04; // seconds between entries
const TITLE_TO_ROWS = 0.57; // blank-paper beat after the heading before the nib comes down to the rows
const BALANCE_PAUSE = 0.32; // the nib rests beside the last figure before the balance row starts
const HOLD = 1.35; // seconds the balanced page holds before it fades
const FADE = 0.6; // seconds of the fade back to blank paper
const INK = '#33263e'; // iron-gall ink
const RED = '#a63c34'; // printed margin rules
const RULE_BLUE = 'rgba(120, 146, 180, 0.4)'; // faint ruled lines
// ----------------------------------------------------------------------------------------------

const RAW = [
  { date: 'Dec 01', desc: 'Sales — inv. 1141', dr: 1240.0, cr: 0 },
  { date: 'Dec 02', desc: 'Rent — December', dr: 0, cr: 480.0 },
  { date: 'Dec 03', desc: 'Deposit — Acme Co.', dr: 860.25, cr: 0 },
  { date: 'Dec 05', desc: 'Bank charges', dr: 0, cr: 18.5 },
];
const DR_TOTAL = RAW.reduce((a, r) => a + r.dr, 0);
const CR_OPEN = RAW.reduce((a, r) => a + r.cr, 0);
const ENTRIES = RAW.concat([
  { date: 'Dec 08', desc: 'Balance carried down', dr: 0, cr: DR_TOTAL - CR_OPEN },
]);
const fmt = (v) =>
  '£' + v.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const TOTAL = fmt(DR_TOTAL);

// Compile the writing schedule: every cell gets the second its nib stroke begins.
const cells = [];
let clock = TITLE_AT;
cells.push({ text: 'Cash Journal', kind: 'title', row: -1, at: clock });
clock += cells[0].text.length / TITLE_CPS;
clock += TITLE_TO_ROWS;
ENTRIES.forEach((r, i) => {
  clock += ROW_GAP + (i === ENTRIES.length - 1 ? BALANCE_PAUSE : 0);
  const amount = r.dr > 0 ? fmt(r.dr) : fmt(r.cr);
  cells.push({ text: r.date, kind: 'date', row: i, at: clock });
  clock += r.date.length / CPS;
  cells.push({ text: r.desc, kind: 'desc', row: i, at: clock });
  clock += r.desc.length / CPS;
  cells.push({ text: amount, kind: r.dr > 0 ? 'dr' : 'cr', row: i, at: clock });
  clock += amount.length / CPS;
});
const TOTAL_AT = clock + 0.06;
cells.push({ text: 'Total', kind: 'tLabel', row: -2, at: TOTAL_AT });
clock = TOTAL_AT + 5 / TOTAL_CPS;
cells.push({ text: TOTAL, kind: 'tDr', row: -2, at: clock });
clock += TOTAL.length / TOTAL_CPS;
cells.push({ text: TOTAL, kind: 'tCr', row: -2, at: clock });
clock += TOTAL.length / TOTAL_CPS;
const UNDER_AT = clock + 0.06;
const SEAL_AT = UNDER_AT + 0.7; // the initials wait until the ruled totals have sat a moment
const DONE_AT = SEAL_AT + 0.52;
const LOOP = DONE_AT + HOLD + FADE;

const canvas = document.querySelector('[data-page]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const L = {};
let w = 1;
let h = 1;
let t0 = Infinity;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const rand = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const rowY = (i) => L.rowTop + i * L.rowH + L.rowH * 0.72;

function size() {
  w = Math.max(1, window.innerWidth);
  h = Math.max(1, window.innerHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  L.marginX = w * 0.115;
  L.dateX = w * 0.145;
  L.descX = w * 0.27;
  L.drR = w * 0.6;
  L.crR = w * 0.885;
  L.rightEdge = w * 0.9;
  L.titlePx = Math.max(26, Math.round(h * 0.055));
  L.headPx = Math.max(11, Math.round(h * 0.021));
  L.rowPx = Math.max(15, Math.round(h * 0.031));
  L.totalPx = Math.max(18, Math.round(h * 0.038));
  L.topY = h * 0.085;
  L.bottomY = h * 0.9;
  L.titleY = h * 0.125;
  L.headY = h * 0.205;
  L.rowTop = h * 0.245;
  L.rowH = h * 0.083;
  L.totalY = h * 0.72;
  L.sealX = w * 0.775;
  L.sealY = h * 0.845;
  L.parkX = w * 0.31;
  L.parkY = h * 0.855;
}

function cellBox(c) {
  const serif = 'Lora, Georgia, serif';
  switch (c.kind) {
    case 'title':
      return { font: `italic 600 ${L.titlePx}px ${serif}`, x: L.dateX, y: L.titleY, align: 'left' };
    case 'date':
      return { font: `italic 500 ${L.rowPx}px ${serif}`, x: L.dateX, y: rowY(c.row), align: 'left' };
    case 'desc':
      return { font: `italic 500 ${L.rowPx}px ${serif}`, x: L.descX, y: rowY(c.row), align: 'left' };
    case 'dr':
      return { font: `italic 500 ${L.rowPx}px ${serif}`, x: L.drR, y: rowY(c.row), align: 'right' };
    case 'cr':
      return { font: `italic 500 ${L.rowPx}px ${serif}`, x: L.crR, y: rowY(c.row), align: 'right' };
    case 'tLabel':
      return { font: `italic 600 ${L.totalPx}px ${serif}`, x: L.dateX, y: L.totalY, align: 'left' };
    case 'tDr':
      return { font: `italic 600 ${L.totalPx}px ${serif}`, x: L.drR, y: L.totalY, align: 'right' };
    default:
      return { font: `italic 600 ${L.totalPx}px ${serif}`, x: L.crR, y: L.totalY, align: 'right' };
  }
}
const cpsFor = (c) =>
  c.kind === 'title' ? TITLE_CPS : c.kind === 'tLabel' || c.kind === 'tDr' || c.kind === 'tCr' ? TOTAL_CPS : CPS;

// Writes the first n visible characters with per-character jitter and wet ink; returns the
// nib tip position, or null when nothing of this cell has been written yet.
function drawCell(c, t, fade) {
  const box = cellBox(c);
  const local = t - c.at;
  const n = Math.max(0, Math.min(c.text.length, Math.floor(local * cpsFor(c))));
  if (n === 0) return null;
  ctx.font = box.font;
  const adv = [];
  let width = 0;
  for (let i = 0; i < n; i++) {
    const a = ctx.measureText(c.text[i]).width * (0.96 + 0.07 * rand(i * 7 + c.at * 100));
    adv.push(a);
    width += a;
  }
  let cx = box.align === 'right' ? box.x - width : box.x;
  const tip = { x: cx + width, y: box.y };
  for (let i = 0; i < n; i++) {
    const r = rand(i * 13.7 + c.at * 97);
    const age = local - i / cpsFor(c);
    ctx.save();
    ctx.translate(cx, box.y + (r - 0.5) * L.rowPx * 0.09);
    ctx.rotate((rand(i * 3.1 + c.at * 51) - 0.5) * 0.055);
    ctx.globalAlpha = fade * (0.86 + 0.12 * Math.exp(-Math.max(0, age) * 2.1));
    ctx.fillStyle = INK;
    ctx.shadowColor = INK;
    ctx.shadowBlur = 1.3;
    ctx.fillText(c.text[i], 0, 0);
    ctx.restore();
    cx += adv[i];
  }
  return tip;
}

function drawRules(p, fade) {
  if (p <= 0) return;
  ctx.strokeStyle = RED;
  ctx.globalAlpha = fade * 0.85;
  ctx.lineWidth = 2;
  const vh = (L.bottomY - L.topY) * p;
  ctx.beginPath();
  ctx.moveTo(L.marginX, L.topY);
  ctx.lineTo(L.marginX, L.topY + vh);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(L.marginX + 7, L.topY);
  ctx.lineTo(L.marginX + 7, L.topY + vh);
  ctx.stroke();
  ctx.lineWidth = 1.6;
  const hw = (L.rightEdge - L.marginX) * p;
  const y1 = L.headY - L.headPx * 2.1;
  const y2 = y1 + 5;
  ctx.beginPath();
  ctx.moveTo(L.marginX, y1);
  ctx.lineTo(L.marginX + hw, y1);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(L.marginX, y2);
  ctx.lineTo(L.marginX + hw, y2);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawPrinted(p, fade) {
  if (p <= 0) return;
  ctx.strokeStyle = RULE_BLUE;
  ctx.lineWidth = 1;
  ctx.globalAlpha = fade * p;
  for (let i = 0; i < ENTRIES.length; i++) {
    const y = rowY(i) + 7;
    ctx.beginPath();
    ctx.moveTo(L.marginX + 14, y);
    ctx.lineTo(L.rightEdge, y);
    ctx.stroke();
  }
  ctx.font = `600 ${L.headPx}px Lora, Georgia, serif`;
  ctx.letterSpacing = '0.22em';
  ctx.fillStyle = RED;
  ctx.globalAlpha = fade * p * 0.9;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('DATE', L.dateX, L.headY);
  ctx.fillText('PARTICULARS', L.descX, L.headY);
  const debit = 'DEBIT';
  const credit = 'CREDIT';
  ctx.fillText(debit, L.drR - ctx.measureText(debit).width, L.headY);
  ctx.fillText(credit, L.crR - ctx.measureText(credit).width, L.headY);
  ctx.letterSpacing = '0px';
  ctx.globalAlpha = 1;
}

function drawUnderline(t, fade) {
  const up = clamp01((t - UNDER_AT) / 0.2);
  if (up <= 0) return;
  ctx.font = `italic 600 ${L.totalPx}px Lora, Georgia, serif`;
  const tw = ctx.measureText(TOTAL).width;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.globalAlpha = fade * 0.9;
  [L.drR, L.crR].forEach((right) => {
    const x0 = right - tw;
    for (let k = 0; k < 2; k++) {
      const y = L.totalY + 9 + k * 6;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + tw * up, y);
      ctx.stroke();
    }
  });
  ctx.globalAlpha = 1;
}

function drawSeal(t, fade) {
  const sp = clamp01((t - SEAL_AT) / 0.52);
  if (sp <= 0) return;
  const cx = L.sealX;
  const cy = L.sealY;
  const n = Math.min(4, Math.floor(clamp01(sp / 0.4) * 4));
  if (n > 0) {
    ctx.font = `italic 600 ${Math.round(L.rowPx * 1.2)}px Lora, Georgia, serif`;
    ctx.fillStyle = RED;
    ctx.globalAlpha = fade * 0.9;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('E.V.'.slice(0, n), cx, cy);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }
  const op = clamp01((sp - 0.35) / 0.65);
  if (op > 0) {
    ctx.strokeStyle = RED;
    ctx.lineWidth = 2.2;
    ctx.globalAlpha = fade * 0.8;
    ctx.beginPath();
    ctx.ellipse(cx, cy, L.rowPx * 2.7, L.rowPx * 1.05, -0.08, -1.9, -1.9 + Math.PI * 2 * op);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawNib(x, y, lift, fade) {
  const s = L.rowPx / 21;
  ctx.save();
  ctx.globalAlpha = fade * (lift ? 0.1 : 0.2);
  ctx.fillStyle = '#3a2c16';
  ctx.beginPath();
  ctx.ellipse(x + 6 + lift * 10 * s, y + 4, 9 * s, 3.4 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = fade;
  ctx.translate(x, y - (lift ? 14 : 4) * s);
  ctx.rotate(lift ? -0.78 : -0.62);
  const grad = ctx.createLinearGradient(-5, 0, 8, 0);
  grad.addColorStop(0, '#2c2419');
  grad.addColorStop(0.5, '#5a482c');
  grad.addColorStop(1, '#241c10');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(-4.5 * s, -98 * s, 11 * s, 100 * s, 5 * s);
  ctx.fill();
  ctx.fillStyle = '#1d1c22';
  ctx.beginPath();
  ctx.moveTo(-5 * s, -26 * s);
  ctx.lineTo(5 * s, -26 * s);
  ctx.lineTo(6.5 * s, -4 * s);
  ctx.lineTo(0, 2 * s);
  ctx.lineTo(-6.5 * s, -4 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#c8ccd4';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, -21 * s);
  ctx.lineTo(0, -3 * s);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -15 * s, 2 * s, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawPaper(fade) {
  const vg = ctx.createRadialGradient(
    w * 0.5, h * 0.52, Math.min(w, h) * 0.4,
    w * 0.5, h * 0.52, Math.max(w, h) * 0.78
  );
  vg.addColorStop(0, 'rgba(88, 60, 22, 0)');
  vg.addColorStop(1, 'rgba(88, 60, 22, 0.16)');
  ctx.globalAlpha = fade;
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);
  const bg = ctx.createLinearGradient(0, 0, 70, 0);
  bg.addColorStop(0, 'rgba(70, 46, 16, 0.2)');
  bg.addColorStop(1, 'rgba(70, 46, 16, 0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 70, h);
  ctx.globalAlpha = 1;
}

function render(now) {
  const t = ((((now - t0) / 1000) % LOOP) + LOOP) % LOOP;
  let fade = 1;
  if (t > DONE_AT + HOLD) fade = Math.max(0, 1 - (t - DONE_AT - HOLD) / FADE);
  ctx.clearRect(0, 0, w, h);
  drawPaper(fade);
  drawRules(clamp01(t / RULE_DRAW), fade);
  drawPrinted(clamp01((t - 0.14) / 0.34), fade);
  let tip = null;
  let writing = false;
  let lastKind = null;
  for (const c of cells) {
    if (t < c.at) break;
    const dur = c.text.length / cpsFor(c);
    const result = drawCell(c, t, fade);
    lastKind = c.kind;
    if (t < c.at + dur) {
      if (result) tip = result;
      writing = true;
    } else if (result) {
      tip = result;
    }
  }
  drawUnderline(t, fade);
  drawSeal(t, fade);
  if (tip) {
    if (writing) {
      drawNib(tip.x + 2, tip.y + 2, 0, fade);
    } else if (lastKind === 'title' || lastKind === 'tCr') {
      // When the heading or the last figure is done, the pen rests in the blank paper below
      // the ruled rows, clear of the masthead, the balance and both totals.
      drawNib(L.parkX, L.parkY, 1, fade);
    } else {
      drawNib(tip.x + 2, tip.y + 2, 1, fade);
    }
  }
}

window.addEventListener('resize', size);
size();

const fontsReady = Promise.race([
  Promise.all([
    document.fonts.load(`italic 600 ${L.titlePx}px Lora`),
    document.fonts.load(`italic 500 ${L.rowPx}px Lora`),
    document.fonts.load(`600 ${L.headPx}px Lora`),
  ]).then(() => document.fonts.ready),
  new Promise((resolve) => setTimeout(resolve, 1600)),
]);

fontsReady.then(() => {
  t0 = performance.now();
  render(t0);
  const frame = (now) => {
    render(now);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
});
