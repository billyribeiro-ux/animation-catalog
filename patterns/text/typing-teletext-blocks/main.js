/**
 * Teletext blocks. A 40 × 25 character-cell page builds itself: the header bar appears, a
 * mosaic logo assembles from coloured blocks with flicker, a separator wipes across, the
 * double-height headline types in behind a blinking block cursor, info lines follow, and a
 * static burst clears the page for the next loop. Everything is a pure function of the clock.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 40;
const ROWS = 25;
const CW = 16; // cell width in canvas px
const CH = 20; // cell height in canvas px
const ASSEMBLE = 2.3; // seconds the mosaic takes to assemble
const BAR_AT = 2.3; // separator wipe start
const HEAD_AT = 2.72; // headline typing start
const HEAD_STEP = 0.28; // seconds between headline characters
const INFO_AT = 4.9; // info lines start
const HOLD_END = 8.4; // when the static reset begins
const STATIC_LEN = 0.38; // seconds of reset static
const LOOP = 9.2; // seconds for the full page cycle
const HEADLINE = 'MOTION';
const PAL = { R: '#e23b30', G: '#3ec452', Y: '#f2d43c', C: '#35bcd9', M: '#e0649f', W: '#f1f1e8' };
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const W = COLS * CW;
const H = ROWS * CH;
canvas.width = Math.round(W * DPR);
canvas.height = Math.round(H * DPR);

const hash = (n) => {
  const s = Math.sin(n) * 43758.5453;
  return s - Math.floor(s);
};
const blink = (t) => Math.floor(t * 2.6) % 2 === 0;
const clock = () => {
  const d = new Date();
  return [d.getHours(), d.getMinutes(), d.getSeconds()]
    .map((v) => String(v).padStart(2, '0'))
    .join(':');
};

// The mosaic motif: a bullseye disc drawn at cell resolution, rows 3–13.
const motif = [];
for (let r = 3; r <= 13; r++) {
  for (let c = 6; c <= 33; c++) {
    const d = Math.hypot((c - 19.5) / 14.4, (r - 8) / 5.7);
    if (d <= 1.02) {
      const ring = Math.min(5, Math.floor(d * 6));
      motif.push({ c, r, col: ['Y', 'W', 'C', 'G', 'M', 'R'][ring] });
    }
  }
}
const order = motif.map((_, i) => i);
for (let i = order.length - 1; i > 0; i--) {
  const j = Math.floor(Math.random() * (i + 1));
  [order[i], order[j]] = [order[j], order[i]];
}

const MONO = '700 19px ui-monospace, SFMono-Regular, Menlo, monospace';
const MONO_BIG = '700 34px ui-monospace, SFMono-Regular, Menlo, monospace';

function text(str, col, row, key) {
  ctx.font = MONO;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PAL[key];
  for (let i = 0; i < str.length; i++) {
    ctx.fillText(str[i], (col + i) * CW + CW / 2, row * CH + CH / 2 + 1);
  }
}

function render(nowMs) {
  const t = (nowMs / 1000) % LOOP;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#060606';
  ctx.fillRect(0, 0, W, H);

  // dim unlit cells
  ctx.fillStyle = '#121411';
  for (let r = 1; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) ctx.fillRect(c * CW + 1, r * CH + 1, CW - 2, CH - 2);
  }

  // header bar
  ctx.fillStyle = '#0b6e78';
  ctx.fillRect(0, 0, W, CH);
  text('P100', 1, 0, 'W');
  text('CATALOG TELETEXT', 7, 0, 'W');
  text(clock(), 31, 0, 'W');

  // reset static, then a blank tail before the loop wraps
  if (t >= HOLD_END) {
    if (t < HOLD_END + STATIC_LEN) {
      const step = Math.floor(t * 14);
      ctx.fillStyle = '#8f9288';
      for (let r = 1; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (hash(c * 7.13 + r * 3.7 + step * 11.17) > 0.62) {
            ctx.fillRect(c * CW + 1, r * CH + 1, CW - 2, CH - 2);
          }
        }
      }
    }
    return;
  }

  // mosaic assembles in shuffled order, each block flashing white as it lands
  const shown = t < ASSEMBLE ? Math.floor((t / ASSEMBLE) * motif.length) : motif.length;
  for (let i = 0; i < shown; i++) {
    const m = motif[order[i]];
    const at = ((i + 1) / motif.length) * ASSEMBLE;
    ctx.fillStyle = t - at < 0.12 ? '#ffffff' : PAL[m.col];
    ctx.fillRect(m.c * CW + 1, m.r * CH + 1, CW - 2, CH - 2);
  }

  // separator bar wipes across
  if (t > BAR_AT) {
    const w = Math.min(1, (t - BAR_AT) / 0.32);
    ctx.fillStyle = PAL.C;
    ctx.fillRect(0, 15 * CH + 1, Math.max(2, Math.ceil(w * COLS) * CW - 2), CH - 2);
  }

  // double-height headline types in behind a blinking block cursor
  if (t > HEAD_AT) {
    const typed = Math.min(HEADLINE.length, Math.floor((t - HEAD_AT) / HEAD_STEP));
    ctx.font = MONO_BIG;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PAL.Y;
    const startCol = (COLS - HEADLINE.length) >> 1;
    for (let i = 0; i < typed; i++) {
      ctx.fillText(HEADLINE[i], (startCol + i) * CW + CW / 2, 17 * CH + CH);
    }
    if (blink(t) && typed <= HEADLINE.length) {
      const cur = startCol + typed;
      if (cur < COLS) ctx.fillRect(cur * CW + 2, 17 * CH + 2, CW - 4, CH * 2 - 4);
    }
  }

  // info lines type on
  if (t > INFO_AT) {
    const l1 = 'THE ANIMATION CATALOG > P100';
    const l2 = 'SEXTANT BLOCKS · 6 COLOURS · 40X25';
    const n1 = Math.floor((t - INFO_AT) / 0.02);
    const n2 = Math.floor((t - INFO_AT - 0.5) / 0.02);
    text(l1.slice(0, n1), 2, 20, 'C');
    text(l2.slice(0, n2), 2, 21, 'W');
  }

  // fastext-style footer labels
  if (t > INFO_AT + 1.1) {
    text('INDEX', 2, 23, 'R');
    text('MOTION', 10, 23, 'G');
    text('PAGES', 19, 23, 'Y');
    text('SEARCH', 27, 23, 'C');
  }
}

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
