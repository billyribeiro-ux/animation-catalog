/**
 * JSON pretty-print assemble. The payload is tokenised once; every token keeps a position on
 * the dense one-liner and a position in the indented tree. The page is a pure function of the
 * clock: tokens fly whole from the line into their slots while they take on syntax
 * colour, gutter numbers and indent guides arrive with the tree, and a green lint tick
 * confirms the finished document.
 */

// --- Tunables ---------------------------------------------------------------------------------
const EXPAND_AT = 1.2;  // seconds in when the one-liner starts to open
const STAG = 0.2;       // seconds between successive lines of the tree
const TYPE = 0.65;      // seconds one line takes to fly to its slot and type in
const TICK_LAG = 0.07;  // seconds after the last line lands when the lint tick pops
const TICK_DUR = 0.3;   // seconds the lint tick takes to land
const REST = 1.9;       // seconds the finished document rests before the fade
const FADE = 0.45;      // seconds of fade out, then in, around the loop point
const BLINK = 0.53;     // seconds the caret stays on, then off
// ---------------------------------------------------------------------------------------------

const PALETTE = {
  panel: '#121821',
  bar: '#0d1219',
  edge: 'rgba(255, 255, 255, 0.1)',
  hair: 'rgba(255, 255, 255, 0.05)',
  mono: '#b9c3cf',
  key: '#7fc7ff',
  str: '#ffce7b',
  num: '#ff9e9a',
  punct: '#5f6b79',
  brace: '#9fb0c0',
  gutter: '#4a5766',
  guide: 'rgba(255, 255, 255, 0.07)',
  ok: '#46d97c',
  dim: '#5f6b79',
  status: '#a7b4c2',
  title: '#8b97a5',
  caret: '#dbe6f2',
};
const COLORS = { key: PALETTE.key, str: PALETTE.str, num: PALETTE.num, punct: PALETTE.punct, brace: PALETTE.brace };
const MONO = "'SFMono-Regular', 'Menlo', 'Consolas', monospace";
const INTER = "'Inter Var', sans-serif";

const DATA = {
  event: 'booking.confirmed',
  fare: { base: 214.5, tax: 18.3 },
  seat: '12A',
};

// Tokenise in document order; the same order lays out the dense line and the pretty rows.
const tokens = [];
const walk = (node) => {
  if (Array.isArray(node)) {
    tokens.push({ kind: 'brace', s: '[' });
    node.forEach((item, i) => {
      if (i) tokens.push({ kind: 'punct', s: ', ' });
      walk(item);
    });
    tokens.push({ kind: 'brace', s: ']' });
  } else if (node && typeof node === 'object') {
    tokens.push({ kind: 'brace', s: '{' });
    Object.entries(node).forEach(([key, value], i) => {
      if (i) tokens.push({ kind: 'punct', s: ',' });
      tokens.push({ kind: 'key', s: `"${key}"` });
      tokens.push({ kind: 'punct', s: ': ' });
      walk(value);
    });
    tokens.push({ kind: 'brace', s: '}' });
  } else if (typeof node === 'number') {
    tokens.push({ kind: 'num', s: String(node) });
  } else {
    tokens.push({ kind: 'str', s: `"${node}"` });
  }
};
walk(DATA);

let runningCol = 0;
tokens.forEach((token) => {
  token.minCol = runningCol;
  runningCol += token.s.length;
});
const MIN_LEN = runningCol;
const KEY_COUNT = tokens.filter((token) => token.kind === 'key').length;

// Pretty layout: rows of tokens with a two-space indent; primitive arrays stay inline.
const prettyRows = [[]];
let cursor = 0;
let width = 0;
const next = () => tokens[cursor++];
const place = (token, indent) => {
  const row = prettyRows[prettyRows.length - 1];
  token.col = width;
  token.rowIndex = prettyRows.length - 1;
  token.indent = indent;
  row.push(token);
  width += token.s.length;
};
const breakRow = (indent) => {
  prettyRows.push([]);
  width = indent * 2;
};
const emit = (node, depth) => {
  if (Array.isArray(node)) {
    place(next(), depth);
    node.forEach((item, i) => {
      if (i) place(next(), depth);
      place(next(), depth);
    });
    place(next(), depth);
  } else if (node && typeof node === 'object') {
    place(next(), depth);
    Object.entries(node).forEach(([key, value], i) => {
      if (i) place(next(), depth); // the comma stays on the row it closes
      breakRow(depth + 1);
      place(next(), depth + 1); // the key
      place(next(), depth + 1); // ': '
      emit(value, depth + 1);
    });
    breakRow(depth);
    place(next(), depth);
  } else {
    place(next(), depth);
  }
};
emit(DATA, 0);
const ROWS = prettyRows.length;

// Indent guides: one per depth, spanning the rows that live at that depth.
const guides = [];
for (let depth = 1; depth <= 3; depth++) {
  let first = -1;
  let last = -1;
  prettyRows.forEach((row, i) => {
    if (row.length && row[0].indent >= depth) {
      if (first < 0) first = i;
      last = i;
    }
  });
  if (first >= 0) guides.push({ depth, first, last });
}

// Schedule, derived from the tunables.
const EXPAND_END = EXPAND_AT + (ROWS - 1) * STAG + TYPE;
const TICK_AT = EXPAND_END + TICK_LAG;
const FADE_OUT = TICK_AT + TICK_DUR + REST;
const LOOP = FADE_OUT + FADE * 2;

const wrapEl = document.querySelector('[data-editor]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let font = 12;
let charW = 7.2;
let leading = 26;
let codeX = 0;
let titleH = 0;
let statusH = 0;
let denseY = 0;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const outCubic = (p) => 1 - (1 - p) ** 3;
const outBack = (p) => {
  const q = p - 1;
  return 1 + 2.7 * q ** 3 + 1.7 * q ** 2;
};
const mix = (a, b, k) => {
  const ha = parseInt(a.slice(1), 16);
  const hb = parseInt(b.slice(1), 16);
  const ch = (sa, sb) => Math.round(sa + (sb - sa) * k);
  const r = ch((ha >> 16) & 255, (hb >> 16) & 255);
  const g = ch((ha >> 8) & 255, (hb >> 8) & 255);
  const bl = ch(ha & 255, hb & 255);
  return `rgb(${r}, ${g}, ${bl})`;
};

function layout() {
  const box = wrapEl.getBoundingClientRect();
  W = Math.max(8, Math.round(box.width));
  H = Math.max(8, Math.round(box.height));
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  titleH = 40;
  statusH = 32;
  codeX = 50;
  const availH = H - titleH - statusH - 20;
  denseY = titleH + 20 + Math.round(availH * 0.45);
  leading = Math.max(9, Math.min(50, Math.floor(availH / (ROWS + 1))));
  font = Math.max(9, Math.round(leading * 0.52));
  ctx.font = `${font}px ${MONO}`;
  charW = ctx.measureText('0').width;
  const availW = W - codeX - 16;
  while (MIN_LEN * charW > availW && font > 9) {
    font = Math.max(9, Math.floor((font * availW) / (MIN_LEN * charW)));
    ctx.font = `${font}px ${MONO}`;
    charW = ctx.measureText('0').width;
  }
}

const baseY = (row) => titleH + 20 + (row + 0.78) * leading;

function render(nowMs) {
  let t = (nowMs / 1000) % LOOP;
  if (t > FADE_OUT + FADE) t -= LOOP; // the tail plays the next loop's bare state
  const fade = t < FADE_OUT ? (t < 0 ? 1 + t / FADE : 1) : 1 - (t - FADE_OUT) / FADE;
  const blink = nowMs % (BLINK * 2000) < BLINK * 1000;
  ctx.clearRect(0, 0, W, H);
  ctx.globalAlpha = fade;

  // Window chrome.
  ctx.beginPath();
  ctx.roundRect(0.5, 0.5, W - 1, H - 1, 12);
  ctx.fillStyle = PALETTE.panel;
  ctx.fill();
  ctx.strokeStyle = PALETTE.edge;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = PALETTE.bar;
  ctx.fillRect(1, 1, W - 2, titleH);
  ctx.fillRect(1, H - statusH - 1, W - 2, statusH);
  ctx.fillStyle = PALETTE.hair;
  ctx.fillRect(1, titleH, W - 2, 1);
  ctx.fillRect(1, H - statusH - 2, W - 2, 1);

  const DOTS = ['#ff5f57', '#febc2e', '#28c840'];
  DOTS.forEach((color, i) => {
    ctx.globalAlpha = fade;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(20 + i * 18, titleH / 2, 5, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = fade;
  ctx.font = `500 13px ${INTER}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.title;
  ctx.fillText('payload.json — pretty print', W / 2, titleH * 0.66);

  // Indent guides arrive with the tree.
  const globalP = clamp01((t - EXPAND_AT) / 0.9);
  if (globalP > 0) {
    ctx.strokeStyle = PALETTE.guide;
    ctx.lineWidth = 1;
    guides.forEach((guide) => {
      const gx = codeX + guide.depth * 2 * charW - charW * 0.45;
      ctx.globalAlpha = fade * globalP;
      ctx.beginPath();
      ctx.moveTo(gx, baseY(guide.first) - leading * 0.7);
      ctx.lineTo(gx, baseY(guide.last) + leading * 0.3);
      ctx.stroke();
    });
  }

  // The tokens: a dense one-liner until its row's turn comes, then a flying, typing landing.
  ctx.textAlign = 'left';
  ctx.font = `${font}px ${MONO}`;
  tokens.forEach((token) => {
    const minX = codeX + token.minCol * charW;
    const p = clamp01((t - (EXPAND_AT + token.rowIndex * STAG)) / TYPE);
    if (p <= 0) {
      ctx.globalAlpha = fade;
      ctx.fillStyle = PALETTE.mono;
      ctx.fillText(token.s, minX, denseY);
      return;
    }
    const e = outCubic(p);
    const x = minX + (codeX + token.col * charW - minX) * e;
    const y = denseY + (baseY(token.rowIndex) - denseY) * e;
    ctx.globalAlpha = fade;
    ctx.fillStyle = mix(PALETTE.mono, COLORS[token.kind], e);
    ctx.fillText(token.s, x, y);
  });

  // Gutter numbering: one number for the dense line, then one per row of the tree.
  ctx.font = `500 15px ${INTER}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.gutter;
  for (let r = 0; r < ROWS; r++) {
    const start = EXPAND_AT + r * STAG;
    const arrive = clamp01((t - start) / (TYPE * 0.5));
    if (r === 0 && t < EXPAND_AT) {
      ctx.globalAlpha = fade;
      ctx.fillText('1', codeX - 16, denseY);
    } else if (arrive > 0) {
      ctx.globalAlpha = fade * arrive;
      ctx.fillText(String(r + 1), codeX - 16, baseY(r));
    }
  }

  // Caret: at the end of the dense line, then at the end of the document.
  const lastRow = prettyRows[ROWS - 1];
  const last = lastRow[lastRow.length - 1];
  const caretX = t < EXPAND_AT ? codeX + MIN_LEN * charW + 2 : codeX + (last.col + last.s.length) * charW + 2;
  const caretY = t < EXPAND_AT ? denseY : baseY(ROWS - 1);
  if (blink && t < FADE_OUT) {
    ctx.globalAlpha = fade * 0.9;
    ctx.fillStyle = PALETTE.caret;
    ctx.fillRect(caretX, caretY - font * 0.85, Math.max(5, charW * 0.85), font * 1.05);
  }

  // Status bar: the readout follows the state of the drawing.
  const sy = H - statusH * 0.5 + 5;
  ctx.font = `500 15px ${INTER}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.dim;
  ctx.globalAlpha = fade;
  ctx.fillText('UTF-8 · LF', codeX, sy);
  let label;
  if (t < EXPAND_AT) label = `1 line · ${MIN_LEN} chars`;
  else if (t < TICK_AT) label = 'formatting…';
  else label = `valid · ${KEY_COUNT} keys · ${ROWS} lines`;
  ctx.textAlign = 'right';
  ctx.fillStyle = t >= TICK_AT ? PALETTE.status : PALETTE.dim;
  const labelX = W - 20;
  ctx.fillText(label, labelX, sy);
  if (t >= TICK_AT) {
    const pt = clamp01((t - TICK_AT) / TICK_DUR);
    const lw = ctx.measureText(label).width;
    ctx.save();
    ctx.translate(labelX - lw - 20, sy - 5);
    const s = 0.4 + 0.6 * outBack(pt);
    ctx.scale(s, s);
    ctx.strokeStyle = PALETTE.ok;
    ctx.lineWidth = 1.7 / s;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-3.6, 0.4);
    ctx.lineTo(-1.1, 3.2);
    ctx.lineTo(4.1, -2.9);
    ctx.stroke();
    ctx.restore();
  }
}

function frame(nowMs) {
  render(nowMs);
  requestAnimationFrame(frame);
}

const start = () => {
  layout();
  render(0);
  requestAnimationFrame(frame);
};

Promise.all([document.fonts.ready, document.fonts.load('500 12px "Inter Var"')]).then(start, start);
new ResizeObserver(layout).observe(wrapEl);
