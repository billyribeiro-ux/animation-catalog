/**
 * A 1960s adding machine tallies a column, drawn on canvas. A clock-driven loop: for each
 * entry a key snaps down, the print head stamps the figure onto the paper tape and the
 * tape advances; on the subtotal the tall green key drops and the brass bell rings with a
 * glint. The column then holds, clears and starts over. Every frame is a pure function of
 * loop time.
 */

// --- Tunables ---------------------------------------------------------------------------------
const LOOP = 9.4; // seconds in one full cycle
const FIRST_AT = 0.55; // the first entry prints
const CYCLE = 1.0; // seconds per entry: key down, stamp, advance
const COLUMN = ['12.48', '3.75', '27.30', '8.15', '42.06']; // figures printed in order
const SUBTOTAL = '93.74'; // stamped when the column closes
const BELL_TAIL = 1.2; // seconds the bell glint lasts
const HOLD_END = 8.2; // finished column holds until here, then clears
const RESET_END = 9.0; // tape cleared by here; a short quiet rest ends the loop
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const card = document.querySelector('[data-card]');
const itemsEl = document.querySelector('[data-items]');
const subEl = document.querySelector('[data-subtotal]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const TAU = Math.PI * 2;
const rad = (d) => (d * Math.PI) / 180;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => t * t * (3 - 2 * t);

const SUB_AT = FIRST_AT + COLUMN.length * CYCLE; // subtotal entry starts here
const BELL_AT = SUB_AT + 0.25;

let W = 1;
let H = 1;
let u = 1;
let mx = 0;

const KEY_ROWS = [
  ['7', '8', '9', '÷'],
  ['4', '5', '6', '×'],
  ['1', '2', '3', '−'],
  ['0', '.', '+', '='],
];
const KEY_COLS = [-200, -118, -36, 46];
const KEY_ROWS_Y = [330, 404, 478, 552];

function layout() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  u = Math.max(0.7, Math.min(1.3, Math.min(W / 1280, H / 720)));
  mx = Math.round(W * 0.34);
}

function pressCurve(o) {
  if (o < 0.15) return easeOutCubic(o / 0.15);
  if (o < 0.85) return 1;
  return 1 - easeInOut((o - 0.85) / 0.15);
}

function pressInfo(t) {
  if (t >= SUB_AT && t < SUB_AT + CYCLE) {
    const o = t - SUB_AT;
    return { key: 'SUB', p: o < 0.12 ? easeOutCubic(o / 0.12) : 1 };
  }
  for (let i = 0; i < COLUMN.length; i++) {
    const at = FIRST_AT + i * CYCLE;
    if (t >= at && t < at + CYCLE) return { key: COLUMN[i][0], p: pressCurve(t - at) };
  }
  return null;
}

function headDip(t) {
  if (t >= SUB_AT && t < SUB_AT + CYCLE) {
    const o = t - SUB_AT;
    if (o >= 0.2 && o < 0.5) return Math.sin(((o - 0.2) / 0.3) * Math.PI);
    return 0;
  }
  for (let i = 0; i < COLUMN.length; i++) {
    const at = FIRST_AT + i * CYCLE;
    const o = t - at;
    if (o >= 0.2 && o < 0.5) return Math.sin(((o - 0.2) / 0.3) * Math.PI);
  }
  return 0;
}

function printedEntries(t) {
  if (t > HOLD_END) return 0;
  let n = 0;
  for (let i = 0; i < COLUMN.length; i++) if (t >= FIRST_AT + i * CYCLE + 0.3) n++;
  return n;
}

function render(t) {
  // Wall and desk.
  const wall = ctx.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, '#243430');
  wall.addColorStop(1, '#141e1a');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, H);
  const lamp = ctx.createRadialGradient(mx, 240 * u, 60 * u, mx, 240 * u, 560 * u);
  lamp.addColorStop(0, 'rgba(255, 244, 214, 0.1)');
  lamp.addColorStop(1, 'rgba(255, 244, 214, 0)');
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, W, H);
  const desk = ctx.createLinearGradient(0, 622 * u, 0, H);
  desk.addColorStop(0, '#41301f');
  desk.addColorStop(1, '#2b2016');
  ctx.fillStyle = desk;
  ctx.fillRect(0, 622 * u, W, H - 622 * u);
  ctx.fillStyle = 'rgba(255, 226, 170, 0.2)';
  ctx.fillRect(0, 622 * u, W, 1.5);
  const sh = ctx.createRadialGradient(mx, 620 * u, 60 * u, mx, 620 * u, 380 * u);
  sh.addColorStop(0, 'rgba(8, 6, 4, 0.5)');
  sh.addColorStop(1, 'rgba(8, 6, 4, 0)');
  ctx.save();
  ctx.translate(mx, 620 * u);
  ctx.scale(1, 0.14);
  ctx.translate(-mx, -620 * u);
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.arc(mx, 620 * u, 380 * u, 0, TAU);
  ctx.fill();
  ctx.restore();

  const bellP = t >= BELL_AT && t < BELL_AT + BELL_TAIL ? (t - BELL_AT) / BELL_TAIL : -1;

  // Paper tape above the carriage.
  const resetP = t > HOLD_END ? clamp01((t - HOLD_END) / (RESET_END - HOLD_END)) : 0;
  const tapeA = 1 - resetP;
  if (tapeA > 0.01) {
    ctx.beginPath();
    ctx.moveTo(mx - 64 * u, 224 * u);
    ctx.lineTo(mx - 52 * u, 46 * u);
    ctx.lineTo(mx + 78 * u, 46 * u);
    ctx.lineTo(mx + 64 * u, 224 * u);
    ctx.closePath();
    ctx.fillStyle = '#f6f0de';
    ctx.fill();
    ctx.strokeStyle = 'rgba(60, 50, 30, 0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.06)';
    ctx.beginPath();
    ctx.moveTo(mx - 58 * u, 92 * u);
    ctx.lineTo(mx + 72 * u, 92 * u);
    ctx.stroke();

    // Printed lines: entries, then the subtotal with its rule.
    const subPrinted = t >= SUB_AT + 0.3 && t <= HOLD_END ? 1 : resetP > 0 ? 1 : 0;
    const n = t > HOLD_END ? COLUMN.length : printedEntries(t);
    ctx.font = '600 16px "Inter Var", Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < n; i++) {
      const ly = 66 * u + i * 23 * u;
      const at = FIRST_AT + i * CYCLE;
      const o = t - at;
      const flash = o >= 0.3 && o < 0.65 ? 1 - (o - 0.3) / 0.35 : 0;
      if (flash > 0) {
        ctx.fillStyle = `rgba(255, 214, 120, ${0.4 * flash * tapeA})`;
        ctx.beginPath();
        ctx.roundRect(mx - 50 * u, ly - 11 * u, 116 * u, 22 * u, 3 * u);
        ctx.fill();
      }
      ctx.fillStyle = `rgba(34, 29, 18, ${0.92 * tapeA})`;
      ctx.fillText(COLUMN[i], mx + 46 * u, ly);
    }
    if (subPrinted) {
      const sy = 66 * u + COLUMN.length * 23 * u;
      ctx.strokeStyle = `rgba(34, 29, 18, ${0.8 * tapeA})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(mx - 34 * u, sy - 12 * u);
      ctx.lineTo(mx + 46 * u, sy - 12 * u);
      ctx.stroke();
      ctx.font = '700 16px "Inter Var", Arial, sans-serif';
      ctx.fillStyle = `rgba(34, 29, 18, ${0.96 * tapeA})`;
      ctx.fillText(SUBTOTAL, mx + 46 * u, sy);
    }
  }

  // Chrome carriage, tape slot, print head, bell.
  const chrome = ctx.createLinearGradient(0, 204 * u, 0, 254 * u);
  chrome.addColorStop(0, '#f4f6f8');
  chrome.addColorStop(0.35, '#b9c1c7');
  chrome.addColorStop(0.5, '#e6ebee');
  chrome.addColorStop(0.78, '#7e878e');
  chrome.addColorStop(1, '#a9b2b8');
  ctx.beginPath();
  ctx.roundRect(mx - 274 * u, 204 * u, 548 * u, 50 * u, 9 * u);
  ctx.fillStyle = chrome;
  ctx.fill();
  ctx.strokeStyle = '#454b50';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#8f979d';
  ctx.fillRect(mx - 224 * u, 252 * u, 18 * u, 10 * u);
  ctx.fillRect(mx + 206 * u, 252 * u, 18 * u, 10 * u);
  ctx.beginPath();
  ctx.roundRect(mx - 66 * u, 210 * u, 132 * u, 20 * u, 4 * u);
  ctx.fillStyle = '#16130d';
  ctx.fill();
  const dip = headDip(t) * 5 * u;
  ctx.beginPath();
  ctx.roundRect(mx - 15 * u, 196 * u + dip, 30 * u, 17 * u, 3 * u);
  ctx.fillStyle = '#23201a';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Brass bell with its glint.
  const bx = mx - 210 * u;
  const by = 202 * u;
  ctx.fillStyle = '#8f979d';
  ctx.fillRect(bx - 12 * u, by - 4 * u, 24 * u, 8 * u);
  const dome = ctx.createRadialGradient(bx - 8 * u, by - 14 * u, 2, bx, by - 4 * u, 30 * u);
  const lit = bellP >= 0 ? (1 - bellP) * 0.55 : 0;
  dome.addColorStop(0, lit > 0.2 ? '#fff3cd' : '#fbe7ae');
  dome.addColorStop(0.6, '#c19040');
  dome.addColorStop(1, '#7d5a1c');
  ctx.beginPath();
  ctx.arc(bx, by, 24 * u, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = dome;
  ctx.fill();
  ctx.strokeStyle = '#5e430f';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (bellP >= 0) {
    const fade = 1 - bellP;
    for (const [rr, aa] of [[80, 0.8], [46, 0.45]]) {
      ctx.beginPath();
      ctx.arc(bx, by - 6 * u, (14 + rr * easeOutCubic(bellP)) * u, 0, TAU);
      ctx.strokeStyle = `rgba(255, 208, 110, ${aa * fade})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.strokeStyle = `rgba(255, 232, 170, ${0.8 * fade})`;
    ctx.lineWidth = 2;
    for (let k = 0; k < 4; k++) {
      const a = rad(-150 + k * 40);
      ctx.beginPath();
      ctx.moveTo(bx + Math.cos(a) * 30 * u, by - 6 * u + Math.sin(a) * 30 * u);
      ctx.lineTo(bx + Math.cos(a) * 44 * u, by - 6 * u + Math.sin(a) * 44 * u);
      ctx.stroke();
    }
  }

  // Enamel body.
  const body = ctx.createLinearGradient(0, 258 * u, 0, 618 * u);
  body.addColorStop(0, '#efe9d9');
  body.addColorStop(1, '#d5ccb4');
  ctx.beginPath();
  ctx.roundRect(mx - 262 * u, 258 * u, 524 * u, 360 * u, 20 * u);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = '#6b5f45';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = '600 12px "Inter Var", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#8a7d5f';
  ctx.fillText('VEDDER  ·  10-S', mx - 226 * u, 290 * u);

  // Keys.
  const pressed = pressInfo(t);
  const depth = (label) => (pressed && pressed.key === label ? pressed.p : 0);
  const drawRound = (x, y, label, kind) => {
    const r = 26 * u;
    const d = depth(label);
    const yy = y + d * 9 * u;
    ctx.fillStyle = `rgba(0, 0, 0, ${0.24 - d * 0.1})`;
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.9, r * (0.95 - d * 0.12), r * 0.34, 0, 0, TAU);
    ctx.fill();
    const g = ctx.createRadialGradient(x - r * 0.35, yy - r * 0.45, r * 0.15, x, yy, r * 1.15);
    if (kind === 'cream') {
      g.addColorStop(0, '#fefcf3');
      g.addColorStop(1, '#d5ccb2');
    } else if (kind === 'dark') {
      g.addColorStop(0, '#46545f');
      g.addColorStop(1, '#20262d');
    }
    ctx.beginPath();
    ctx.arc(x, yy, r, 0, TAU);
    ctx.fillStyle = g;
    ctx.fill();
    if (d > 0.05) {
      ctx.fillStyle = `rgba(24, 20, 12, ${0.2 * d})`;
      ctx.fill();
    }
    ctx.strokeStyle = kind === 'cream' ? '#8d8060' : '#12171c';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (d > 0.05) {
      ctx.beginPath();
      ctx.arc(x, yy, r - 2.5, rad(-160), rad(-30));
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.6 * d})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.font = '700 19px "Inter Var", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = kind === 'cream' ? '#3a3424' : '#f4f1e6';
    ctx.fillText(label, x, yy + 1);
  };
  const drawWide = (x, y, w, h, label, kind) => {
    const d = depth(label === 'SUBTOTAL' ? 'SUB' : label);
    const yy = y + d * 9 * u;
    ctx.fillStyle = `rgba(0, 0, 0, ${0.26 - d * 0.1})`;
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + h + 2 * u, w * 0.52, 6 * u, 0, 0, TAU);
    ctx.fill();
    const g = ctx.createLinearGradient(0, yy, 0, yy + h);
    if (kind === 'green') {
      g.addColorStop(0, '#49b078');
      g.addColorStop(1, '#226144');
    } else if (kind === 'dark') {
      g.addColorStop(0, '#46545f');
      g.addColorStop(1, '#20262d');
    } else {
      g.addColorStop(0, '#f4efe0');
      g.addColorStop(1, '#cfc6ab');
    }
    ctx.beginPath();
    ctx.roundRect(x, yy, w, h, 12 * u);
    ctx.fillStyle = g;
    ctx.fill();
    if (d > 0.05) {
      ctx.fillStyle = `rgba(16, 24, 18, ${0.24 * d})`;
      ctx.fill();
    }
    ctx.strokeStyle = kind === 'green' ? '#173f28' : kind === 'dark' ? '#12171c' : '#8d8060';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (d > 0.05) {
      ctx.beginPath();
      ctx.roundRect(x + 2.5, yy + 2.5, w - 5, h - 5, 9 * u);
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.35 * d})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.font = '700 13px "Inter Var", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = kind === 'cream' ? '#3a3424' : '#f4f1e6';
    ctx.fillText(label, x + w / 2, yy + h / 2);
  };
  KEY_ROWS.forEach((row, ri) => {
    row.forEach((label, ci) => {
      drawRound(mx + KEY_COLS[ci] * u, KEY_ROWS_Y[ri] * u, label, ci === 3 ? 'dark' : 'cream');
    });
  });
  drawWide(mx + 92 * u, 316 * u, 100 * u, 104 * u, 'SUBTOTAL', 'green');
  drawWide(mx + 92 * u, 436 * u, 100 * u, 64 * u, 'TOTAL', 'dark');
  drawWide(mx + 92 * u, 516 * u, 100 * u, 52 * u, 'CLEAR', 'cream');
}

let lastItems = -1;
let lastSub = null;
let lastRing = false;
function syncDOM(t) {
  const n = printedEntries(t);
  if (n !== lastItems) {
    lastItems = n;
    itemsEl.textContent = String(n).padStart(2, '0');
  }
  const sub = t >= SUB_AT + 0.3 && t <= HOLD_END;
  if (sub !== lastSub) {
    lastSub = sub;
    subEl.textContent = sub ? SUBTOTAL : '——';
  }
  const ring = t >= BELL_AT && t < BELL_AT + BELL_TAIL * 0.9;
  if (ring !== lastRing) {
    lastRing = ring;
    card.classList.toggle('ring', ring);
  }
}

function frame(nowMs) {
  const t = (nowMs / 1000) % LOOP;
  render(t);
  syncDOM(t);
  requestAnimationFrame(frame);
}

['700 19px "Inter Var"', '600 16px "Inter Var"', '700 16px "Inter Var"', '700 13px "Inter Var"', '600 12px "Inter Var"'].forEach((f) => document.fonts.load(f));
new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
