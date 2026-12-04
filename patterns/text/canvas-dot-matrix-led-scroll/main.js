/**
 * Amber LED dot-matrix stadium ticker. Messages are rasterised to a dot grid by sampling a
 * supersampled text bitmap, then scrolled in whole-dot steps so the typography stays crisp.
 * A pulsing live lamp and a ticking match clock share the board header.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HOME_MESSAGE = 'MERIDIAN 2 - 1 CALDER UTD';
const GATE_MESSAGE = 'GATE C OPEN · LAST ENTRY 21:45';
const HOME_ROWS = 10; // dot rows of the score ticker
const GATE_ROWS = 8; // dot rows of the gate ticker
const HEADER_ROWS = 7; // dot rows of the live/clock strip
const HOME_SPEED = 26; // dots per second, score ticker
const GATE_SPEED = 34; // dots per second, gate ticker (runs the other way)
const CLOCK_START = 4692; // match clock seconds at load (78:12)
const THRESHOLD = 0.42; // sampled alpha that lights a dot
// -----------------------------------------------------------------------------------------------

const AMBER = { core: '#ffb200', halo: 'rgba(255, 150, 0, 0.26)', dim: 'rgba(255, 176, 0, 0.05)' };
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const SUB = 4; // supersampling factor for the text bitmap

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// Rasterise a string onto a dots-cols × rows grid.
function makeDots(text, rows) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d', { willReadFrequently: true });
  g.font = `700 ${rows * SUB}px ${MONO}`;
  const width = Math.max(SUB, Math.ceil(g.measureText(text).width) + SUB * 2);
  c.width = width;
  c.height = rows * SUB + SUB * 2;
  g.font = `700 ${rows * SUB}px ${MONO}`;
  g.textBaseline = 'alphabetic';
  g.fillStyle = '#fff';
  g.fillText(text, SUB, rows * SUB + SUB / 2);
  const data = g.getImageData(0, 0, c.width, c.height).data;
  const cols = Math.ceil(width / SUB);
  const lit = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      let sum = 0;
      for (let sy = 0; sy < SUB; sy++) {
        for (let sx = 0; sx < SUB; sx++) {
          const px = ((r * SUB + sy + SUB) * width + k * SUB + sx) * 4;
          sum += data[px];
        }
      }
      lit[r * cols + k] = sum / (SUB * SUB * 255) > THRESHOLD ? 1 : 0;
    }
  }
  return { cols, rows, lit };
}

const home = makeDots(HOME_MESSAGE, HOME_ROWS);
const gate = makeDots(GATE_MESSAGE, GATE_ROWS);
const live = makeDots('● LIVE', HEADER_ROWS);
let clockDots = null;
let lastClock = '';

let w = 1;
let h = 1;
let board = { x: 0, y: 0, w: 1, h: 1 };
let band1 = { x0: 0, y: 0, pitch: 6, cols: 1 };
let band2 = { x0: 0, y: 0, pitch: 5, cols: 1 };
let header = { x0: 0, y: 0, pitch: 6, x1: 0 };
let bg = document.createElement('canvas');

function layout() {
  w = Math.max(1, hero.clientWidth);
  h = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(w * DPR);
  canvas.height = Math.round(h * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  board.w = w * 0.89;
  board.h = h * 0.56;
  board.x = (w - board.w) / 2;
  board.y = h * 0.5 - board.h / 2 - h * 0.03;
  const pad = board.w * 0.05;
  const inner = board.w - pad * 2;

  const pitch1 = Math.min(9, Math.max(2.2, inner / home.cols));
  band1.pitch = pitch1;
  band1.cols = Math.max(home.cols, Math.floor(inner / pitch1));
  band1.x0 = board.x + (board.w - band1.cols * pitch1) / 2;
  band1.y = board.y + board.h * 0.34;

  const pitch2 = Math.min(7, Math.max(1.8, inner / gate.cols));
  band2.pitch = pitch2;
  band2.cols = Math.max(gate.cols, Math.floor(inner / pitch2));
  band2.x0 = board.x + (board.w - band2.cols * pitch2) / 2;
  band2.y = board.y + board.h * 0.66;

  header.pitch = Math.min(7, Math.max(3.5, inner / 42));
  header.y = board.y + board.h * 0.1;
  header.x0 = board.x + pad;
  header.x1 = board.x + board.w - pad;

  paintBackground(pad);
}

// Board bezel, glow and the faint unlit dot grid — drawn once per resize.
function paintBackground(pad) {
  bg.width = Math.round(w * DPR);
  bg.height = Math.round(h * DPR);
  const bctx = bg.getContext('2d');
  bctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  bctx.clearRect(0, 0, w, h);

  bctx.beginPath();
  bctx.roundRect(board.x, board.y, board.w, board.h, 16);
  bctx.fillStyle = '#0a0603';
  bctx.fill();
  bctx.strokeStyle = 'rgba(255, 168, 58, 0.28)';
  bctx.lineWidth = 1;
  bctx.stroke();

  const glow = bctx.createRadialGradient(board.x + board.w / 2, board.y + board.h, 10, board.x + board.w / 2, board.y + board.h, board.h);
  glow.addColorStop(0, 'rgba(255, 140, 0, 0.14)');
  glow.addColorStop(1, 'rgba(255, 140, 0, 0)');
  bctx.save();
  bctx.beginPath();
  bctx.roundRect(board.x, board.y, board.w, board.h, 16);
  bctx.clip();
  bctx.fillStyle = glow;
  bctx.fillRect(board.x, board.y, board.w, board.h);
  bctx.restore();

  bctx.fillStyle = AMBER.dim;
  const grid = (x0, y, pitch, cols, rows) => {
    const inset = pitch * 0.32;
    const size = Math.max(1, pitch - inset * 2);
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < cols; k++) {
        bctx.fillRect(Math.round(x0 + k * pitch + inset), Math.round(y + r * pitch + inset), size, size);
      }
    }
  };
  grid(band1.x0, band1.y, band1.pitch, band1.cols, HOME_ROWS);
  grid(band2.x0, band2.y, band2.pitch, band2.cols, GATE_ROWS);
  grid(header.x0, header.y, header.pitch, Math.floor((header.x1 - header.x0) / header.pitch), HEADER_ROWS);

  bctx.fillStyle = 'rgba(255, 168, 58, 0.16)';
  bctx.fillRect(board.x + pad, board.y + board.h * 0.22, board.w - pad * 2, 1);
  bctx.fillStyle = 'rgba(255, 168, 58, 0.3)';
  for (const [cx, cy] of [
    [board.x + 12, board.y + 12],
    [board.x + board.w - 12, board.y + 12],
    [board.x + 12, board.y + board.h - 12],
    [board.x + board.w - 12, board.y + board.h - 12],
  ]) {
    bctx.beginPath();
    bctx.arc(cx, cy, 2.4, 0, Math.PI * 2);
    bctx.fill();
  }
}

function drawDots(dots, x0, y, pitch, colsToDraw, offset) {
  if (!dots) return;
  for (let pass = 0; pass < 2; pass++) {
    ctx.fillStyle = pass === 0 ? AMBER.halo : AMBER.core;
    const inset = pass === 0 ? pitch * 0.16 : pitch * 0.27;
    const size = Math.max(1, pitch - inset * 2);
    for (let k = 0; k < colsToDraw; k++) {
      const col = (((k + offset) % dots.cols) + dots.cols) % dots.cols;
      for (let r = 0; r < dots.rows; r++) {
        if (!dots.lit[r * dots.cols + col]) continue;
        const x = x0 + k * pitch;
        const yy = y + r * pitch;
        ctx.fillRect(Math.round(x + inset), Math.round(yy + inset), Math.ceil(size), Math.ceil(size));
      }
    }
  }
}

function frame(now) {
  const t = now / 1000;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(bg, 0, 0, w, h);

  drawDots(home, band1.x0, band1.y, band1.pitch, band1.cols, Math.floor(t * HOME_SPEED));
  drawDots(gate, band2.x0, band2.y, band2.pitch, band2.cols, -Math.floor(t * GATE_SPEED));

  const secs = CLOCK_START + Math.floor(t);
  const clockText = `${String(Math.floor(secs / 60))}:${String(secs % 60).padStart(2, '0')}`;
  if (clockText !== lastClock) {
    lastClock = clockText;
    clockDots = makeDots(clockText, HEADER_ROWS);
  }
  ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 4.2);
  drawDots(live, header.x0, header.y, header.pitch, live.cols, 0);
  ctx.globalAlpha = 1;
  drawDots(clockDots, header.x1 - clockDots.cols * header.pitch, header.y, header.pitch, clockDots.cols, 0);

  requestAnimationFrame(frame);
}

new ResizeObserver(() => layout()).observe(hero);
layout();
requestAnimationFrame(frame);
