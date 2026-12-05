/**
 * Receipt printer. The roll feeds out of the slot while a thermal head stamps itemised
 * rows character by character in mono; the paper lengthens row by row, hangs with a soft
 * curl at the bottom edge, then tears off and falls while the next slip starts printing.
 * Sprites and gradients are pre-rendered; the loop is a small state machine on wall-clock dt.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PAPER_W = 300;
const CHAR_MS = 17;   // ms per character while the head sweeps a row
const ROW_GAP = 120;  // ms between rows
const FEED = 320;     // px/s the paper advances while a row prints
const HOLD_S = 1.8;   // the finished slip hangs before tearing
const TEAR_S = 1.15;  // tear-off and fall
const GAP_S = 0.35;   // empty slot before the next slip
const WARMUP_S = 3.6; // the roll is already part-printed at load
const PAD = 20;
const CURL = 56;      // height of the curled foot of the paper
// ---------------------------------------------------------------------------------------------

const itemRow = (a, b) => (a + ' ').padEnd(20, '.') + ' ' + b.padStart(8, ' ');
const centerRow = (t) => ' '.repeat(Math.max(0, Math.floor((30 - t.length) / 2))) + t;
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const ROWS = [
  { t: centerRow('ATELIER NORD'), s: '700 15px', lh: 26 },
  { t: centerRow('Kaffebrennergt 14 · Oslo'), s: '400 10px', lh: 20 },
  { t: '', s: '400 13px', lh: 14 },
  { t: 'RECEIPT #0412', s: '400 13px', lh: 22 },
  { t: '04.12.2026  09:41  KASSA 2', s: '400 10px', lh: 18 },
  { t: '-'.repeat(30), s: '400 13px', lh: 20 },
  { t: itemRow('FLAT WHITE', '58'), s: '400 13px', lh: 22 },
  { t: itemRow('CARDAMOM BUN', '46'), s: '400 13px', lh: 22 },
  { t: itemRow('RYE OPEN SANDWICH', '92'), s: '400 13px', lh: 22 },
  { t: itemRow('FILTER REFILL', '24'), s: '400 13px', lh: 22 },
  { t: '-'.repeat(30), s: '400 13px', lh: 20 },
  { t: itemRow('SUBTOTAL', '220'), s: '400 13px', lh: 22 },
  { t: itemRow('MEALS TAX 25%', '55'), s: '400 13px', lh: 22 },
  { t: '', s: '400 13px', lh: 12 },
  { t: itemRow('TOTAL', '275 NOK'), s: '700 14px', lh: 26 },
  { t: '-'.repeat(30), s: '400 13px', lh: 20 },
  { t: 'VISA **** 4417 · APPROVED', s: '400 12px', lh: 22 },
  { t: '', s: '400 13px', lh: 12 },
  { t: centerRow('TAKK FOR BESØKET'), s: '600 13px', lh: 24 },
  { t: centerRow('*** customer copy ***'), s: '400 10px', lh: 18 },
];
const PAD_TOP = 14;
const rowDur = ROWS.map((r) => Math.max(1, r.t.length) * CHAR_MS + ROW_GAP);

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let W = 2;
let H = 2;
let px = 0;      // paper left
let slotY = 0;   // slot line
let paperTop = 0;

// pre-rendered sprites
const shadowSprite = (() => {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 48;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 24, 4, 128, 24, 128);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.34)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 48);
  return c;
})();
const glowSprite = (() => {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 24;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 12, 1, 32, 12, 32);
  grad.addColorStop(0, 'rgba(255, 196, 120, 0.55)');
  grad.addColorStop(1, 'rgba(255, 196, 120, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 24);
  return c;
})();
const sideShade = (() => {
  const c = document.createElement('canvas');
  c.width = 14;
  c.height = 1;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 14, 0);
  grad.addColorStop(0, 'rgba(60, 50, 38, 0.16)');
  grad.addColorStop(1, 'rgba(60, 50, 38, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 14, 1);
  return c;
})();
const curlShade = (() => {
  const c = document.createElement('canvas');
  c.width = 1;
  c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, 'rgba(60, 50, 38, 0)');
  grad.addColorStop(0.55, 'rgba(60, 50, 38, 0.12)');
  grad.addColorStop(1, 'rgba(60, 50, 38, 0.34)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 1, 64);
  return c;
})();

function layout() {
  W = Math.max(2, hero.clientWidth);
  H = Math.max(2, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  px = Math.max(W * 0.52, W * 0.585 - PAPER_W / 2);
  slotY = H * 0.14;
  paperTop = slotY + 6;
}
new ResizeObserver(layout).observe(hero);
layout();

// state machine: print -> hold -> tear -> gap -> print
let phase = 'print';
let rowI = 0;
let rowClock = 0;
let bottom = 0;
let holdT = 0;
let tearT = 0;
let gapT = 0;

function reset() {
  phase = 'print';
  rowI = 0;
  rowClock = 0;
  bottom = paperTop + 18;
}

function rowY(i) {
  let y = PAD_TOP;
  for (let k = 0; k < i; k++) y += ROWS[k].lh;
  return y;
}
const TOTAL_H = PAD_TOP + ROWS.reduce((a, r) => a + r.lh, 0);

function tick(dt) {
  if (phase === 'print') {
    rowClock += dt * 1000;
    const target = paperTop + rowY(rowI) + ROWS[rowI].lh + 34;
    bottom += Math.min(FEED * dt, Math.max(0, target - bottom));
    while (rowClock >= rowDur[rowI]) {
      rowClock -= rowDur[rowI];
      rowI++;
      if (rowI >= ROWS.length) {
        phase = 'hold';
        holdT = 0;
        bottom = paperTop + TOTAL_H + 34;
        break;
      }
    }
  } else if (phase === 'hold') {
    holdT += dt;
    if (holdT > HOLD_S) {
      phase = 'tear';
      tearT = 0;
    }
  } else if (phase === 'tear') {
    tearT += dt;
    if (tearT >= TEAR_S) {
      phase = 'gap';
      gapT = 0;
    }
  } else {
    gapT += dt;
    if (gapT >= GAP_S) reset();
  }
}

function drawStrip(dy, rot, alpha, charsRow, charsCount) {
  const len = Math.max(12, bottom - paperTop);
  const bodyH = len > 110 ? len - CURL : len - 6;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(px + PAPER_W / 2, paperTop + dy);
  ctx.rotate(rot);
  ctx.translate(-PAPER_W / 2, 0);
  // body
  ctx.fillStyle = '#fbf9f2';
  ctx.fillRect(0, 0, PAPER_W, Math.max(8, bodyH));
  ctx.drawImage(sideShade, 0, 0, 14, Math.max(8, bodyH));
  ctx.save();
  ctx.translate(PAPER_W, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(sideShade, 0, 0, 14, Math.max(8, bodyH));
  ctx.restore();
  // printed rows
  ctx.fillStyle = '#2f2a24';
  ctx.textBaseline = 'alphabetic';
  let yCursor = PAD_TOP;
  for (let i = 0; i <= Math.min(charsRow, ROWS.length - 1); i++) {
    const r = ROWS[i];
    ctx.font = r.s + ' ' + MONO;
    const text = i < charsRow ? r.t : r.t.slice(0, charsCount);
    if (text) ctx.fillText(text, PAD, yCursor + r.lh * 0.78);
    yCursor += r.lh;
  }
  // curled foot
  if (len > 110) {
    const fold = bodyH;
    ctx.beginPath();
    ctx.moveTo(0, fold);
    ctx.bezierCurveTo(0, fold + 30, 10, fold + CURL - 4, PAPER_W * 0.5, fold + CURL);
    ctx.bezierCurveTo(PAPER_W - 10, fold + CURL - 4, PAPER_W, fold + 30, PAPER_W, fold);
    ctx.closePath();
    ctx.fillStyle = '#fbf9f2';
    ctx.fill();
    ctx.drawImage(curlShade, 0, fold + 2, PAPER_W, CURL - 2);
    ctx.fillStyle = 'rgba(60, 50, 38, 0.22)';
    ctx.fillRect(0, fold + CURL - 2, PAPER_W, 2);
  }
  ctx.restore();
}

function render(now) {
  ctx.clearRect(0, 0, W, H);
  // slip shadow on the counter
  if (phase !== 'tear' && phase !== 'gap') {
    const len = bottom - paperTop;
    ctx.globalAlpha = 0.75;
    ctx.drawImage(shadowSprite, px - PAPER_W * 0.12, paperTop + len + 46, PAPER_W * 1.24, 30);
    ctx.globalAlpha = 1;
  }
  // the slip itself
  if (phase === 'tear') {
    const k = tearT / TEAR_S;
    const dy = 140 + 640 * k * k;
    const rot = 0.1 * k;
    const alpha = k < 0.45 ? 1 : Math.max(0, 1 - (k - 0.45) / 0.55);
    drawStrip(dy, rot, alpha, ROWS.length, 1e4);
  } else if (phase === 'gap') {
    // nothing in the slot
  } else {
    drawStrip(0, 0, 1, phase === 'print' ? rowI : ROWS.length, Math.floor(rowClock / CHAR_MS));
  }
  // printer body
  ctx.fillStyle = '#0d0b09';
  ctx.beginPath();
  ctx.roundRect(px - 32, slotY - 16, PAPER_W + 64, 34, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.fillRect(px - 32, slotY - 16, PAPER_W + 64, 1.5);
  ctx.fillStyle = '#050403';
  ctx.fillRect(px - 12, slotY + 2, PAPER_W + 24, 5);
  ctx.font = '500 9px ' + MONO;
  ctx.fillStyle = '#58503f';
  ctx.fillText('NP-40', px - 22, slotY + 12);
  // head glow while printing
  if (phase === 'print') {
    const pulse = 0.55 + 0.45 * Math.sin(now * 0.02);
    ctx.globalAlpha = pulse;
    ctx.drawImage(glowSprite, px - 32, slotY - 10, PAPER_W + 64, 30);
    ctx.globalAlpha = 1;
  }
  // status LED
  const led =
    phase === 'print' ? (Math.sin(now * 0.012) > 0 ? '#e8a34c' : '#7a5a2c') : phase === 'hold' ? '#57d977' : '#4a443c';
  ctx.fillStyle = led;
  ctx.beginPath();
  ctx.arc(px + PAPER_W + 14, slotY + 1, 3.2, 0, Math.PI * 2);
  ctx.fill();
}

reset();
for (let i = 0; i < Math.round(WARMUP_S * 60); i++) tick(1 / 60);

let lastT = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - lastT) / 1000);
  lastT = now;
  tick(dt);
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
