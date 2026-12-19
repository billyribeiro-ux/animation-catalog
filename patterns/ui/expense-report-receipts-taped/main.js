/**
 * Expense report, receipts taped. The desk scene is a pure function of a looping clock:
 * receipts drop onto a graph-ruled form one by one, a strip of yellow tape presses each
 * into a column, a rubber stamp marks its category, the margin tally counts every amount,
 * and the totaled page takes a red RECONCILED stamp before the loop fades and restarts.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 4.65; // seconds of the whole loop
const DROP0 = 0.85; // when the first receipt drops
const PACE = 0.38; // seconds between two receipts
const FLIGHT = 0.45; // seconds a receipt spends falling
const TAPE_AT = 0.05; // seconds after landing when the tape presses
const TAPE_DUR = 0.27; // seconds the tape press takes
const TAG_AT = 0.12; // seconds after landing when the tag stamps
const TAG_DUR = 0.3; // seconds the tag press takes
const TOTAL_AT = 3.24; // when the margin total counts up
const TOTAL_DUR = 0.12; // seconds the total count takes
const STAMP_AT = 3.38; // when the red RECONCILED stamp presses
const STAMP_DUR = 0.2; // seconds the stamp press takes
const FADE_AT = 4.35; // when the loop fade-out begins
// ---------------------------------------------------------------------------------------------

const RECEIPTS = [
  { merchant: 'CAFÉ LUMIÈRE', date: 'OCT 14', amount: 24.5, tag: 'MEALS', ink: '#b23a2e', tint: '#ffffff' },
  { merchant: 'SKYLINE AIR', date: 'OCT 22', amount: 118.0, tag: 'AIRFARE', ink: '#2e5fb2', tint: '#fdfbf3' },
  { merchant: 'HOTEL MERIDIAN', date: 'OCT 23', amount: 156.4, tag: 'LODGING', ink: '#b23a2e', tint: '#fff8e6' },
  { merchant: 'CITY CABS', date: 'OCT 24', amount: 42.8, tag: 'GROUND', ink: '#2e5fb2', tint: '#fbfbfd' },
  { merchant: 'PAPER & CO.', date: 'OCT 26', amount: 31.75, tag: 'SUPPLIES', ink: '#b23a2e', tint: '#fffdf4' },
];
const GRAND = RECEIPTS.reduce((sum, r) => sum + r.amount, 0);
const ROT_F = [-0.014, 0.018, -0.022, 0.012, -0.016];

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const readout = document.querySelector('[data-readout]');
const ctx = canvas.getContext('2d');

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOutQuad = (p) => 1 - (1 - p) * (1 - p);
const easeInQuad = (p) => p * p;
const fmt = (v) => `$${v.toFixed(2)}`;
const land = (i) => DROP0 + FLIGHT + i * PACE;
const startAt = (i) => DROP0 + i * PACE;

let W = 1;
let H = 1;
let S = 1;
const G = {};

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  S = Math.max(0.7, Math.min(1.3, Math.min(W / 1280, H / 720)));

  G.sx = W * 0.4;
  G.sw = W * 0.55;
  G.sy = H * 0.05;
  G.sh = H * 0.9;
  G.mx = G.sx + G.sw - 170 * S;
  G.tx = G.mx + 14 * S;
  G.tw = G.sx + G.sw - G.mx - 20 * S;
  G.rx = G.sx + 42 * S;
  G.rw = 176 * S;
  G.top = G.sy + 138 * S;
  G.rgap = 9 * S;
  const bottomLimit = G.sy + G.sh - 96 * S;
  G.rh = Math.max(60 * S, Math.min(82 * S, (bottomLimit - G.top - 4 * G.rgap) / RECEIPTS.length));
  G.ty = G.sy + 150 * S;
  G.lineH = 30 * S;
  G.boxW = 220 * S;
  G.boxH = 64 * S;
  G.boxX = G.sx + G.sw - 36 * S - G.boxW;
  G.boxY = G.sy + G.sh - 118 * S;
  G.totY = G.sy + 318 * S;
}

const slotY = (i) => G.top + i * (G.rh + G.rgap);
const stampCenter = () => ({ x: G.boxX + G.boxW / 2, y: G.boxY + G.boxH / 2 });

// --- Form -------------------------------------------------------------------------------------

function drawForm(t) {
  // sheet shadow
  ctx.fillStyle = 'rgba(84, 72, 46, 0.1)';
  ctx.beginPath();
  ctx.roundRect(G.sx + 10, G.sy + 14, G.sw, G.sh, 8 * S);
  ctx.fill();
  ctx.fillStyle = 'rgba(84, 72, 46, 0.16)';
  ctx.beginPath();
  ctx.roundRect(G.sx + 4, G.sy + 7, G.sw, G.sh, 8 * S);
  ctx.fill();

  // sheet
  ctx.fillStyle = '#fbfaf5';
  ctx.strokeStyle = 'rgba(120, 110, 84, 0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(G.sx, G.sy, G.sw, G.sh, 8 * S);
  ctx.fill();
  ctx.stroke();

  // graph rules
  const step = 22 * S;
  ctx.lineWidth = 1;
  for (let x = G.sx + step, k = 1; x < G.sx + G.sw - 4; x += step, k++) {
    ctx.strokeStyle = k % 4 === 0 ? 'rgba(150,168,180,0.62)' : 'rgba(150,168,180,0.4)';
    ctx.beginPath();
    ctx.moveTo(x, G.sy + 4);
    ctx.lineTo(x, G.sy + G.sh - 4);
    ctx.stroke();
  }
  for (let y = G.sy + step, k = 1; y < G.sy + G.sh - 4; y += step, k++) {
    ctx.strokeStyle = k % 4 === 0 ? 'rgba(150,168,180,0.62)' : 'rgba(150,168,180,0.4)';
    ctx.beginPath();
    ctx.moveTo(G.sx + 4, y);
    ctx.lineTo(G.sx + G.sw - 4, y);
    ctx.stroke();
  }

  // red margin line + header rule
  ctx.strokeStyle = 'rgba(205, 118, 110, 0.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(G.mx, G.sy + 6);
  ctx.lineTo(G.mx, G.sy + G.sh - 6);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(120, 140, 155, 0.8)';
  ctx.beginPath();
  ctx.moveTo(G.sx + 26 * S, G.sy + 118 * S);
  ctx.lineTo(G.sx + G.sw - 26 * S, G.sy + 118 * S);
  ctx.stroke();

  // printed header
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#2f2a20';
  ctx.font = `700 ${Math.round(21 * S)}px 'Inter Var'`;
  ctx.textAlign = 'left';
  ctx.fillText('EXPENSE REPORT', G.sx + 40 * S, G.sy + 56 * S);
  ctx.fillStyle = '#8f8878';
  ctx.font = `600 ${Math.max(8, Math.round(10 * S))}px 'Inter Var'`;
  ctx.fillText('TRAVEL & SUBSISTENCE · Q4', G.sx + 40 * S, G.sy + 76 * S);
  ctx.textAlign = 'right';
  ctx.fillText('FORM 22-C', G.sx + G.sw - 40 * S, G.sy + 56 * S);

  // fields
  const fields = [
    ['EMPLOYEE', 'B. RIBEIRO', G.sx + 40 * S],
    ['PERIOD', 'OCT 14 – 26', G.sx + 250 * S],
    ['DEPT', 'DESIGN', G.sx + 440 * S],
  ];
  for (const [label, value, x] of fields) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#a49d8b';
    ctx.font = `600 ${Math.max(7, Math.round(8.5 * S))}px 'Inter Var'`;
    ctx.fillText(label, x, G.sy + 94 * S);
    ctx.fillStyle = '#3c3527';
    ctx.font = `500 ${Math.round(10.5 * S)}px 'Inter Var'`;
    ctx.fillText(value, x, G.sy + 110 * S);
    ctx.strokeStyle = 'rgba(120, 112, 90, 0.6)';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.moveTo(x, G.sy + 115 * S);
    ctx.lineTo(x + 150 * S, G.sy + 115 * S);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // margin tally header
  ctx.textAlign = 'left';
  ctx.fillStyle = '#a49d8b';
  ctx.font = `600 ${Math.max(7, Math.round(8.5 * S))}px 'Inter Var'`;
  ctx.fillText('MARGIN TALLY', G.tx, G.ty - 12 * S);
  ctx.strokeStyle = 'rgba(120, 112, 90, 0.5)';
  ctx.beginPath();
  ctx.moveTo(G.tx, G.ty - 6 * S);
  ctx.lineTo(G.tx + G.tw, G.ty - 6 * S);
  ctx.stroke();

  // tally lines, counting with the receipts
  let running = 0;
  for (let i = 0; i < RECEIPTS.length; i++) {
    const pl = clamp01((t - land(i) - 0.04) / 0.14); // counted up before the next receipt lands
    if (pl <= 0) continue;
    const r = RECEIPTS[i];
    const y = G.ty + i * G.lineH;
    const value = r.amount * easeOutQuad(pl);
    running += value;
    ctx.globalAlpha = pl;
    ctx.fillStyle = '#8f8878';
    ctx.font = `600 ${Math.max(7, Math.round(9 * S))}px 'Inter Var'`;
    ctx.fillText(r.tag, G.tx, y + 10 * S);
    ctx.fillStyle = '#2f2a20';
    ctx.font = `700 ${Math.round(12.5 * S)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textAlign = 'right';
    ctx.fillText(value.toFixed(2), G.tx + G.tw, y + 10 * S);
    ctx.textAlign = 'left';
    if (pl > 0.6) {
      const uw = easeOutQuad((pl - 0.6) / 0.4);
      ctx.strokeStyle = 'rgba(74, 68, 54, 0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(G.tx, y + 15 * S);
      ctx.lineTo(G.tx + (G.tx + G.tw - G.tx) * uw, y + 15 * S);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // total row
  const pt = clamp01((t - TOTAL_AT) / TOTAL_DUR);
  if (pt > 0) {
    const total = GRAND * easeOutQuad(pt);
    ctx.fillStyle = '#8f8878';
    ctx.font = `600 ${Math.max(8, Math.round(10 * S))}px 'Inter Var'`;
    ctx.fillText('TOTAL', G.tx, G.totY);
    ctx.fillStyle = '#211c12';
    ctx.font = `700 ${Math.round(16 * S)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textAlign = 'right';
    ctx.fillText(total.toFixed(2), G.tx + G.tw, G.totY);
    ctx.textAlign = 'left';
    const pu = clamp01((t - TOTAL_AT - TOTAL_DUR) / 0.1);
    ctx.strokeStyle = 'rgba(33, 28, 18, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(G.tx, G.totY + 8 * S);
    ctx.lineTo(G.tx + G.tw * pu, G.totY + 8 * S);
    ctx.stroke();
  }

  // approval box
  ctx.strokeStyle = 'rgba(120, 112, 90, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 4]);
  ctx.strokeRect(G.boxX, G.boxY, G.boxW, G.boxH);
  ctx.setLineDash([]);
  ctx.fillStyle = '#a49d8b';
  ctx.font = `600 ${Math.max(7, Math.round(8 * S))}px 'Inter Var'`;
  ctx.fillText('FOR OFFICE USE', G.boxX + 10 * S, G.boxY + 16 * S);

  // footer print
  ctx.fillStyle = '#a49d8b';
  ctx.font = `600 ${Math.max(7, Math.round(9 * S))}px 'Inter Var'`;
  ctx.fillText('RECEIPTS ATTACHED: 5 · SUBMITTED OCT 26 · ACCOUNTS PAYABLE', G.sx + 40 * S, G.sy + G.sh - 26 * S);

  // paperclip on the top edge
  ctx.save();
  ctx.translate(G.sx + 52 * S, G.sy + 4 * S);
  ctx.rotate(0.12);
  ctx.strokeStyle = '#98a0a6';
  ctx.lineWidth = 3 * Math.max(0.9, S);
  ctx.beginPath();
  ctx.roundRect(-13 * S, -10 * S, 26 * S, 52 * S, 13 * S);
  ctx.stroke();
  ctx.lineWidth = 2 * Math.max(0.9, S);
  ctx.beginPath();
  ctx.roundRect(-7 * S, -4 * S, 14 * S, 38 * S, 7 * S);
  ctx.stroke();
  ctx.restore();

  return running;
}

// --- Receipts ---------------------------------------------------------------------------------

function receiptPath(x, y, w, h) {
  const teeth = 6;
  const tw = w / teeth;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h - 8 * S);
  for (let k = 0; k < teeth; k++) {
    ctx.lineTo(x + w - (k + 0.5) * tw, y + h - 2 * S);
    ctx.lineTo(x + w - (k + 1) * tw, y + h - 8 * S);
  }
  ctx.closePath();
}

function drawReceipt(i, x, y, rot) {
  const r = RECEIPTS[i];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = 'rgba(84, 72, 46, 0.18)';
  receiptPath(3, 5, G.rw, G.rh);
  ctx.fill();
  ctx.fillStyle = r.tint;
  receiptPath(0, 0, G.rw, G.rh);
  ctx.fill();
  ctx.strokeStyle = 'rgba(110, 100, 78, 0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#3f3a30';
  ctx.font = `600 ${Math.max(8, Math.round(10 * S))}px 'Inter Var'`;
  ctx.textAlign = 'left';
  ctx.fillText(r.merchant, 10 * S, 17 * S);
  ctx.fillStyle = '#8f8878';
  ctx.font = `500 ${Math.max(7, Math.round(8.5 * S))}px 'Inter Var'`;
  ctx.textAlign = 'right';
  ctx.fillText(r.date, G.rw - 10 * S, 17 * S);

  ctx.fillStyle = 'rgba(160, 152, 134, 0.75)';
  const bars = [0.62, 0.78, 0.5];
  for (let k = 0; k < 3; k++) {
    ctx.fillRect(10 * S, (26 + k * 10) * S, (G.rw - 20 * S) * bars[k], 3.5 * S);
  }

  ctx.fillStyle = '#8f8878';
  ctx.font = `600 ${Math.max(7, Math.round(8 * S))}px 'Inter Var'`;
  ctx.textAlign = 'left';
  ctx.fillText('TOTAL', 10 * S, G.rh - 13 * S);
  ctx.fillStyle = '#26221a';
  ctx.font = `700 ${Math.round(12.5 * S)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'right';
  ctx.fillText(r.amount.toFixed(2), G.rw - 10 * S, G.rh - 13 * S);
  ctx.restore();
}

function drawTape(i, x, y, rot, p) {
  ctx.save();
  ctx.translate(x + G.rw / 2, y + 3 * S);
  ctx.rotate(rot + 0.05);
  ctx.scale(easeOutQuad(p), 1);
  ctx.globalAlpha = 0.6 + 0.25 * easeOutQuad(p);
  ctx.fillStyle = 'rgba(238, 203, 84, 0.72)';
  ctx.fillRect(-32 * S, -7 * S, 64 * S, 14 * S);
  ctx.strokeStyle = 'rgba(180, 148, 44, 0.7)';
  ctx.lineWidth = 1;
  ctx.strokeRect(-32 * S, -7 * S, 64 * S, 14 * S);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.beginPath();
  ctx.moveTo(-28 * S, -3 * S);
  ctx.lineTo(28 * S, -3 * S);
  ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawTag(i, x, y, rot, p) {
  const r = RECEIPTS[i];
  const sc = 1.35 - 0.35 * easeOutQuad(p);
  ctx.save();
  ctx.translate(x + G.rw + 10 * S, y + G.rh * 0.5);
  ctx.rotate(rot - 0.06 + i * 0.02);
  ctx.scale(sc, sc);
  ctx.globalAlpha = 0.85 * p;
  ctx.strokeStyle = r.ink;
  ctx.lineWidth = 2 * Math.max(0.9, S);
  ctx.beginPath();
  ctx.roundRect(-33 * S, -11 * S, 66 * S, 22 * S, 3 * S);
  ctx.stroke();
  ctx.fillStyle = r.ink;
  ctx.font = `700 ${Math.max(8, Math.round(9.5 * S))}px 'Inter Var'`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(r.tag, 0, 1 * S);
  for (let k = 0; k < 3; k++) {
    ctx.globalAlpha = 0.35 * p;
    ctx.beginPath();
    ctx.arc(-20 * S + k * 18 * S, (k % 2 === 0 ? -14 : 13) * S, 1.3 * S, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawReconciled(p) {
  const c = stampCenter();
  const sc = 1.35 - 0.35 * easeOutQuad(p);
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(-0.14);
  ctx.scale(sc, sc);
  ctx.globalAlpha = 0.82 * p;
  ctx.strokeStyle = '#b23a2e';
  ctx.lineWidth = 3.5 * Math.max(0.9, S);
  ctx.beginPath();
  ctx.roundRect(-95 * S, -26 * S, 190 * S, 52 * S, 6 * S);
  ctx.stroke();
  ctx.fillStyle = '#b23a2e';
  ctx.font = `700 ${Math.round(20 * S)}px 'Inter Var'`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RECONCILED', 0, 1 * S);
  for (let k = 0; k < 5; k++) {
    ctx.globalAlpha = 0.3 * p;
    ctx.beginPath();
    ctx.arc(-70 * S + k * 35 * S, (k % 2 === 0 ? -30 : 28) * S, 1.6 * S, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

// --- Frame ------------------------------------------------------------------------------------

let lastRO = '';

function render(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#eae4d6';
  ctx.fillRect(0, 0, W, H);

  const running = drawForm(t);

  // receipts: dropping, or taped and stamped in the column
  for (let i = 0; i < RECEIPTS.length; i++) {
    const l = land(i);
    const fy = slotY(i);
    if (t < l) {
      const s = startAt(i);
      if (t >= s) {
        const p = (t - s) / FLIGHT;
        const y0 = G.sy - 150 * S - i * 26 * S;
        const wob = i % 2 === 0 ? -26 * S : 30 * S;
        const x = G.rx + wob * (1 - p);
        const y = y0 + (fy - y0) * easeInQuad(p);
        const rot = (i % 2 === 0 ? -0.2 : 0.2) + (ROT_F[i] - (i % 2 === 0 ? -0.2 : 0.2)) * Math.pow(p, 0.8);
        drawReceipt(i, x, y, rot);
      }
    } else {
      drawReceipt(i, G.rx, fy, ROT_F[i]);
      const p2 = clamp01((t - l - TAPE_AT) / TAPE_DUR);
      if (p2 > 0) drawTape(i, G.rx, fy, ROT_F[i], p2);
      const p3 = clamp01((t - l - TAG_AT) / TAG_DUR);
      if (p3 > 0) drawTag(i, G.rx, fy, ROT_F[i], p3);
    }
  }

  // RECONCILED stamp
  const ps = clamp01((t - STAMP_AT) / STAMP_DUR);
  if (ps > 0) drawReconciled(ps);

  // loop fade-out
  const fade = clamp01((t - FADE_AT) / 0.27);
  if (fade > 0) {
    ctx.fillStyle = `rgba(234, 228, 214, ${fade})`;
    ctx.fillRect(0, 0, W, H);
  }

  const count = RECEIPTS.filter((_, i) => land(i) <= t).length;
  const ro = `FILED ${fmt(running)} · ${count} OF ${RECEIPTS.length}`;
  if (ro !== lastRO) {
    readout.textContent = ro;
    lastRO = ro;
  }
}

let t0 = null;
function frame(now) {
  const t = t0 === null ? 0 : ((now - t0) / 1000) % LOOP;
  render(t);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);
requestAnimationFrame(frame);
document.fonts.ready.then(() => {
  t0 = performance.now();
});
