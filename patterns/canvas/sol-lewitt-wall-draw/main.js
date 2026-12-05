/**
 * Sol LeWitt wall drawing. The written instruction set is compiled into ruled line segments
 * across six plotted bands — horizontal, vertical and both diagonals, in pairs — and a pen
 * rules them in strictly sequential order, band after band, before the drawing holds, fades
 * and begins again. Every frame is a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BANDS = 6;
const PEN_TIME = 0.05;  // seconds to rule one line
const LINE_GAP = 0.03;  // seconds between the end of one line and the next
const HOLD = 3.4;       // seconds the finished drawing holds before it fades
const FADE = 1.0;       // seconds the fade-out takes
const LINE_W = 1.25;    // graphite line weight
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const PAPER = '#f4f0e5';
const INK = '#221e15';
const RED = '#bf3a24';
const GUIDE = 'rgba(112, 134, 190, 0.32)';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

// Pen halo sprite, drawn once.
const halo = document.createElement('canvas');
halo.width = 48;
halo.height = 48;
{
  const hctx = halo.getContext('2d');
  const g = hctx.createRadialGradient(24, 24, 2, 24, 24, 24);
  g.addColorStop(0, 'rgba(191, 58, 36, 0.5)');
  g.addColorStop(1, 'rgba(191, 58, 36, 0)');
  hctx.fillStyle = g;
  hctx.fillRect(0, 0, 48, 48);
}

let W = 1;
let H = 1;
let bandsArea = null; // { x0, x1, y0, y1, bh }
let bands = [];       // per band: array of [x1, y1, x2, y2, t0]
let totalLines = 0;
let drawEnd = 0;
let loop = 1;

function buildSegments() {
  const card = document.querySelector('.card');
  const box = card.getBoundingClientRect();
  const x0 = box.right + 64;
  const x1 = W - 60;
  const y0 = H * 0.09;
  const y1 = H * 0.91;
  const bh = (y1 - y0) / BANDS;
  bandsArea = { x0, x1, y0, y1, bh };
  const span = x1 - x0;

  const directions = [['H'], ['V'], ['DR'], ['DL'], ['H', 'V'], ['DR', 'DL']];
  bands = [];
  let t0 = 0;
  for (let b = 0; b < BANDS; b++) {
    const by0 = y0 + b * bh;
    const lines = [];
    for (const d of directions[b]) {
      if (d === 'H') {
        const n = 13;
        for (let i = 1; i <= n; i++) {
          const y = by0 + (bh * i) / (n + 1);
          lines.push([x0, y, x1, y, t0]);
          t0 += PEN_TIME + LINE_GAP;
        }
      } else if (d === 'V') {
        const n = Math.max(18, Math.round(span / 26));
        for (let i = 0; i < n; i++) {
          const x = x0 + (span * (i + 0.5)) / n;
          lines.push([x, by0, x, by0 + bh, t0]);
          t0 += PEN_TIME + LINE_GAP;
        }
      } else {
        // 45-degree diagonals across the band, clipped by the band rectangle.
        const s = bh * 0.52;
        const n = Math.max(8, Math.round((span + bh) / s));
        for (let i = 0; i < n; i++) {
          const o = -bh + (span + bh * 2) * ((i + 0.5) / n);
          if (d === 'DR') lines.push([x0 + o, by0, x0 + o + bh, by0 + bh, t0]);
          else lines.push([x0 + o, by0 + bh, x0 + o + bh, by0, t0]);
          t0 += PEN_TIME + LINE_GAP;
        }
      }
    }
    bands.push(lines);
  }
  totalLines = bands.reduce((sum, list) => sum + list.length, 0);
  drawEnd = t0 - LINE_GAP + PEN_TIME;
  loop = drawEnd + HOLD + FADE;
}

function layout() {
  W = Math.max(2, hero.clientWidth);
  H = Math.max(2, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildSegments();
}

function render(t) {
  const fade = t < drawEnd + HOLD ? 1 : Math.max(0, 1 - (t - drawEnd - HOLD) / FADE);
  const { x0, x1, y0, y1, bh } = bandsArea;

  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);

  // Plotted band guides and numbers — the drafting scaffolding, always visible.
  ctx.strokeStyle = GUIDE;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 6]);
  for (let b = 0; b < BANDS; b++) {
    const by0 = y0 + b * bh;
    ctx.strokeRect(x0 - 14, by0 + 2, x1 - x0 + 28, bh - 4);
  }
  ctx.setLineDash([]);
  ctx.font = '600 10px ' + MONO;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let b = 0; b < BANDS; b++) {
    ctx.fillStyle = RED;
    ctx.fillText(String(b + 1).padStart(2, '0'), x0 - 22, y0 + b * bh + bh * 0.5);
  }
  ctx.textBaseline = 'alphabetic';

  // Ruled lines, sequential, in band order.
  ctx.strokeStyle = INK;
  ctx.lineWidth = LINE_W;
  ctx.lineCap = 'butt';
  ctx.globalAlpha = fade;
  let penX = x0;
  let penY = y0;
  let ruled = 0;
  for (let b = 0; b < BANDS; b++) {
    const by0 = y0 + b * bh;
    const lines = bands[b];
    const anyStarted = t >= lines[0][4];
    const allDone = t >= lines[lines.length - 1][4] + PEN_TIME;
    if (anyStarted) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0 - 3, by0 - 3, x1 - x0 + 6, bh + 6);
      ctx.clip();
      ctx.beginPath();
      for (let i = 0; i < lines.length; i++) {
        const seg = lines[i];
        if (t < seg[4]) break;
        ruled++;
        const p = Math.min(1, (t - seg[4]) / PEN_TIME);
        const x2 = seg[0] + (seg[2] - seg[0]) * p;
        const y2 = seg[1] + (seg[3] - seg[1]) * p;
        ctx.moveTo(seg[0], seg[1]);
        ctx.lineTo(x2, y2);
        penX = x2;
        penY = y2;
      }
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;

  // The pen: a red drafting point with a soft halo, parked and pulsing when the work is done.
  if (t < drawEnd) {
    ctx.drawImage(halo, penX - 24, penY - 24);
    ctx.fillStyle = RED;
    ctx.fillRect(penX - 3.5, penY - 3.5, 7, 7);
  } else if (t < drawEnd + HOLD) {
    const pulse = 0.45 + 0.3 * Math.sin(t * 4);
    ctx.globalAlpha = pulse;
    ctx.drawImage(halo, penX - 24, penY - 24);
    ctx.fillStyle = RED;
    ctx.fillRect(penX - 3.5, penY - 3.5, 7, 7);
    ctx.globalAlpha = 1;
  }

  // Readout.
  ctx.font = '500 11px ' + MONO;
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(69, 64, 51, 0.6)';
  ctx.fillText('ruled ' + Math.min(ruled, totalLines) + ' / ' + totalLines + ' \u2014 graphite on plaster', x1, y1 + 30);
  ctx.textAlign = 'left';
}

layout();
render(0);

function frame(now) {
  render(2.4 + (now / 1000) % loop); // warm start: the drawing is already under way
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

new ResizeObserver(layout).observe(hero);
