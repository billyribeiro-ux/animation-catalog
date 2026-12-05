/**
 * Punch tape feed. An endless paper tape slides through a reader head; every row of
 * punched holes that crosses the read gate decodes into the next character of the
 * accession line on the readout below. A band of blank tape separates copies of the
 * message, so when the line completes it holds for the length of that gap, then clears
 * and the next copy feeds through. Tape, holes and text are a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MESSAGE = 'CONSIGNMENT 041 · 8-LEVEL PAPER TAPE · READ OK';
const ROW = 34; // px between rows of holes at unit scale
const FEED = 290; // px of tape per second
const HEAD_AT = 0.42; // reader head position as a fraction of the stage width
const TAPE_H = 148; // tape height at unit scale
const HOLD = 1.6; // seconds the finished line holds before it clears
const PAPER_TOP = '#efe4cb';
const PAPER_BOT = '#d7c8a6';
const BG = '#15120e';
const LED = '#ff9d47';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
// ---------------------------------------------------------------------------------------------

const M = MESSAGE.length;
const GAP = Math.max(4, Math.round((HOLD * FEED) / ROW)); // blank rows between copies
const PATTERN = M + GAP;

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
let W = 1;
let H = 1;
let unit = 1;
let ROWu = ROW;
let TA = TAPE_H;
let headX = 0;
let tapeY = 0;

function layout() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  unit = Math.max(0.72, Math.min(1.3, Math.min(W / 1280, H / 720)));
  ROWu = ROW * unit;
  TA = TAPE_H * unit;
  headX = W * HEAD_AT;
  tapeY = H * 0.42 - TA / 2;
}

function hole(code, bit) {
  return (code >> bit) & 1;
}

// Draw one row of the tape: sprocket, four channels above, four below.
function drawRow(x, ch) {
  const cy = tapeY + TA / 2;
  ctx.fillStyle = 'rgba(23, 17, 10, 0.9)';
  ctx.beginPath();
  ctx.arc(x, cy, 3.4 * unit, 0, Math.PI * 2);
  ctx.fill();
  if (ch === null) return;
  const code = ch.charCodeAt(0);
  for (let c = 0; c < 8; c++) {
    const above = c < 4;
    const hx = x + ((c % 4) - 1.5) * 7.2 * unit;
    const hy = above ? cy - 24 * unit : cy + 24 * unit;
    ctx.beginPath();
    if (hole(code, c)) {
      ctx.fillStyle = '#1a140c';
      ctx.arc(hx, hy, 5.2 * unit, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(90, 74, 50, 0.13)';
      ctx.arc(hx, hy, 2.6 * unit, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

let lastIdx = -1;
let typedLen = 0;
let tick = 0;

function render(t) {
  const grad = ctx.createLinearGradient(0, tapeY, 0, tapeY + TA);
  grad.addColorStop(0, PAPER_TOP);
  grad.addColorStop(1, PAPER_BOT);
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);

  const dist = t * FEED * unit;
  const off = dist % ROWu;
  const baseIdx = Math.floor(dist / ROWu);

  // Decode bookkeeping: one character per row crossing the gate, a hold across the gap.
  if (baseIdx !== lastIdx) {
    lastIdx = baseIdx;
    const idx = ((baseIdx % PATTERN) + PATTERN) % PATTERN;
    if (idx === 0 && typedLen >= M) typedLen = 0;
    if (idx < M && typedLen < M) typedLen = idx + 1;
  }

  // Tape strip.
  ctx.fillStyle = grad;
  ctx.fillRect(0, tapeY, W, TA);
  ctx.fillStyle = 'rgba(60, 45, 25, 0.35)';
  ctx.fillRect(0, tapeY, W, 1);
  ctx.fillRect(0, tapeY + TA - 1, W, 1);

  const cols = Math.ceil(W / ROWu) + 2;
  for (let k = -1; k < cols; k++) {
    const x = headX + k * ROWu - off;
    const pIdx = (((baseIdx + k) % PATTERN) + PATTERN) % PATTERN;
    drawRow(x, pIdx < M ? MESSAGE[pIdx] : null);
  }

  // Reader head: brackets above and below the tape, a light gate across it, one LED.
  const bw = 84 * unit;
  const cy = tapeY + TA / 2;
  ctx.fillStyle = '#262019';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.lineWidth = 1;
  for (const side of [-1, 1]) {
    const by = side < 0 ? tapeY - 30 * unit : tapeY + TA + 4 * unit;
    ctx.beginPath();
    ctx.roundRect(headX - bw / 2, by, bw, 26 * unit, 5 * unit);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(headX + sx * (bw / 2 - 10 * unit), by + 13 * unit, 2.2 * unit, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#262019';
  }
  ctx.strokeStyle = 'rgba(255, 157, 71, 0.85)';
  ctx.lineWidth = 2;
  ctx.shadowColor = LED;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(headX, tapeY - 6 * unit);
  ctx.lineTo(headX, tapeY + TA + 6 * unit);
  ctx.stroke();
  ctx.shadowBlur = 0;

  const holding = typedLen >= M;
  const pulse = holding ? 1 : 0.55 + 0.45 * Math.sin(t * 9);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = LED;
  ctx.shadowColor = LED;
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.arc(headX, tapeY - 17 * unit, 4.5 * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;

  // Readout: the decoded line gathers under the head, block cursor at its end.
  const label = 12 * unit;
  const ry = tapeY + TA + 52 * unit;
  ctx.font = `500 ${label}px ${MONO}`;
  ctx.fillStyle = '#8a7c62';
  ctx.fillText('DECODE', W * 0.06, ry);
  const textX = W * 0.06 + ctx.measureText('DECODE').width + 16 * unit;
  ctx.font = `500 ${15 * unit}px ${MONO}`;
  const typed = MESSAGE.slice(0, typedLen);
  ctx.fillStyle = '#efe6d0';
  ctx.fillText(typed, textX, ry);
  const cursorX = textX + ctx.measureText(typed).width + 6 * unit;
  if (tick % 64 < 34) {
    ctx.fillStyle = 'rgba(239, 230, 208, 0.9)';
    ctx.fillRect(cursorX, ry - 13 * unit, 9 * unit, 16 * unit);
  }
  ctx.font = `500 ${label}px ${MONO}`;
  ctx.fillStyle = holding ? LED : '#8a7c62';
  const state = holding ? 'LINE COMPLETE · HOLD' : 'READING';
  ctx.fillText(state, W - W * 0.06 - ctx.measureText(state).width, ry);
  const rowLabel = `ROW ${String(baseIdx).padStart(5, '0')}`;
  ctx.fillStyle = '#8a7c62';
  ctx.fillText(rowLabel, W - W * 0.06 - ctx.measureText(rowLabel).width, ry + 24 * unit);

  tick++;
}

layout();
function frame(ms) {
  render(ms / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.addEventListener('resize', layout);
