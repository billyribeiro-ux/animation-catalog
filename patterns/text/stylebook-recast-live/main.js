/**
 * Live house-style recast. A proofing pass re-sets a messy headline to house style:
 * numerals spell out, title case sinks to sentence case, abbreviations and months
 * expand. Each substitution raises a red style-rule callout wired to its word with a
 * leader, the line re-flows as words change, the rules strip ticks each rule off and
 * a RECAST stamp lands when the pass is done. Every frame is a pure function of the
 * page clock, which starts once the fonts are ready.
 */

// --- Tunables ---------------------------------------------------------------------------------
const HEAD_SIZE = 80;          // headline size in the 1280x720 design frame
const LINE_Y = [258, 378];     // baselines of the two headline lines
const SWAPS = [
  { token: 0, at: 1.2, dur: 0.65 }, // 9 -> Nine
  { token: 1, at: 1.95, dur: 0.5 }, // Editors -> editors
  { token: 2, at: 2.25, dur: 0.5 }, // Visit -> visit
  { token: 4, at: 2.55, dur: 0.4 }, // In -> in
  { token: 3, at: 2.9, dur: 0.7 },  // DC -> Washington
  { token: 5, at: 3.6, dur: 0.7 },  // Oct. -> October.
];
const CALL_IN = 0.25;   // seconds a callout takes to appear
const CALL_HOLD = 0.35; // seconds a callout holds after its rule's last word is re-set
const CALL_FADE = 0.25; // seconds a callout takes to leave
const STAMP_AT = 4.4;   // seconds in, when the RECAST stamp lands
const END = 5.2;        // the page holds this state
// ---------------------------------------------------------------------------------------------

const TOKENS = [
  { line: 0, raw: '9', final: 'Nine', rule: 0 },
  { line: 0, raw: 'Editors', final: 'editors', rule: 1 },
  { line: 0, raw: 'Visit', final: 'visit', rule: 1 },
  { line: 1, raw: 'DC', final: 'Washington', rule: 2 },
  { line: 1, raw: 'In', final: 'in', rule: 1 },
  { line: 1, raw: 'Oct.', final: 'October.', rule: 3 },
];
const RULES = [
  { no: '01', text: 'Numerals spell out', chip: 'Numerals — spell out' },
  { no: '02', text: 'Sentence case', chip: 'Case — sentence case' },
  { no: '03', text: 'Expand abbreviations', chip: 'Abbreviation — expand' },
  { no: '04', text: 'Spell months out', chip: 'Month — spell out' },
];

const INK = '#211d16';
const GREY = '#7a7263';
const RED = '#c73b2b';
const PAPER = '#f4efe5';
const FONT_HEAD = `600 ${HEAD_SIZE}px "Mona Sans Var"`;
const FONT_STAMP = '700 27px "Mona Sans Var"';
const FONT_CHIP = '600 18px "Inter Var"';
const FONT_RULE = '600 17px "Inter Var"';
const FONT_KICK = '500 13px "Inter Var"';
const FONT_MONO = '500 15px ui-monospace, SFMono-Regular, Menlo, monospace';
const FONT_MONO_S = '500 13px ui-monospace, SFMono-Regular, Menlo, monospace';

const swapOf = TOKENS.map((tk, i) => SWAPS.find((s) => s.token === i));
const ORDER = [...SWAPS].sort((a, b) => a.at - b.at).map((s) => s.token);
const ruleTokens = RULES.map((r, ri) =>
  TOKENS.map((t, i) => ({ t, i })).filter((x) => x.t.rule === ri).map((x) => x.i)
);
const ruleWin = ruleTokens.map((ids) => ({
  first: Math.min(...ids.map((i) => swapOf[i].at)),
  end: Math.max(...ids.map((i) => swapOf[i].at + swapOf[i].dur)),
}));

const stage = document.querySelector('.stage');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
let vw = 1;
let vh = 1;
let dpr = 1;
let unit = 1;
let ox = 0;
let oy = 0;

function layoutCanvas() {
  vw = Math.max(1, stage.clientWidth);
  vh = Math.max(1, stage.clientHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(vw * dpr);
  canvas.height = Math.round(vh * dpr);
  unit = Math.max(0.16, Math.min(vw / 1280, vh / 720));
  ox = (vw - 1280 * unit) / 2;
  oy = (vh - 720 * unit) / 2;
}
new ResizeObserver(layoutCanvas).observe(stage);
layoutCanvas();

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOut = (v) => 1 - (1 - v) ** 3;

function measure(text) {
  ctx.font = FONT_HEAD;
  return ctx.measureText(text).width;
}

function layout(texts) {
  const res = new Array(TOKENS.length);
  for (const line of [0, 1]) {
    let x = 90;
    TOKENS.forEach((t, i) => {
      if (t.line !== line) return;
      res[i] = x;
      x += measure(texts[i]) + HEAD_SIZE * 0.32;
    });
  }
  return res;
}

// Rebuilt once the real fonts are ready: measuring before that gives fallback metrics
// and words that overlap.
let layouts = null;
function buildLayouts() {
  const texts = TOKENS.map((t) => t.raw);
  const res = [layout(texts)];
  for (const idx of ORDER) {
    texts[idx] = TOKENS[idx].final;
    res.push(layout(texts));
  }
  layouts = res;
}
buildLayouts();

function tokenX(i, t) {
  let k = 0;
  ORDER.forEach((idx, j) => {
    if (t >= swapOf[idx].at) k = j + 1;
  });
  if (k === 0) return layouts[0][i];
  const at = swapOf[ORDER[k - 1]].at;
  const a = layouts[k - 1][i];
  const b = layouts[k][i];
  return a + (b - a) * easeOut(clamp01((t - at) / 0.3));
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(2, w), Math.max(2, h), r);
}

function drawKicker(t) {
  ctx.font = FONT_KICK;
  ctx.fillStyle = GREY;
  ctx.fillText('THE LEDGER · STYLE DESK', 90, 84);
  const subs = SWAPS.filter((s) => t >= s.at + s.dur).length;
  ctx.font = FONT_MONO;
  ctx.fillStyle = '#57503f';
  ctx.textAlign = 'right';
  ctx.fillText(`SUBSTITUTIONS ${subs} / ${TOKENS.length}`, 1190, 84);
  ctx.textAlign = 'left';
}

function drawTokens(t) {
  TOKENS.forEach((tk, i) => {
    const sw = swapOf[i];
    const x = tokenX(i, t);
    const y = LINE_Y[tk.line];
    const oldA = t < sw.at ? 1 : 1 - clamp01((t - sw.at) / (sw.dur * 0.3));
    const newA = clamp01((t - sw.at - sw.dur * 0.3) / (sw.dur * 0.4));
    ctx.font = FONT_HEAD;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    if (oldA > 0) {
      ctx.globalAlpha = oldA;
      ctx.fillStyle = INK;
      ctx.fillText(tk.raw, x, y);
    }
    if (newA > 0) {
      ctx.globalAlpha = newA;
      ctx.fillStyle = INK;
      ctx.fillText(tk.final, x, y - (1 - newA) * 14);
    }
    ctx.globalAlpha = 1;
    if (oldA > 0 && tk.raw !== tk.final) {
      const w = ctx.measureText(tk.raw).width;
      ctx.strokeStyle = 'rgba(199, 59, 43, 0.8)';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(x, y + 22);
      ctx.lineTo(x + w, y + 22);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  });
}

function drawCallouts(t) {
  RULES.forEach((r, ri) => {
    const win = ruleWin[ri];
    const a =
      clamp01((t - (win.first - 0.15)) / CALL_IN) *
      (1 - clamp01((t - (win.end + CALL_HOLD)) / CALL_FADE));
    if (a <= 0.01) return;
    const ids = ruleTokens[ri].filter((i) => TOKENS[i].line === (ri < 2 ? 0 : 1));
    ctx.font = FONT_HEAD;
    const ax =
      ids.reduce((sum, i) => {
        const tk = TOKENS[i];
        const text = t >= swapOf[i].at + swapOf[i].dur ? tk.final : tk.raw;
        return sum + tokenX(i, t) + ctx.measureText(text).width / 2;
      }, 0) / ids.length;
    ctx.globalAlpha = a;
    ctx.strokeStyle = 'rgba(199, 59, 43, 0.7)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (ri < 2) {
      ctx.moveTo(ax, 170);
      ctx.lineTo(ax, LINE_Y[0] - HEAD_SIZE * 0.72 - 8);
    } else {
      ctx.moveTo(ax, LINE_Y[1] + 26);
      ctx.lineTo(ax, 448);
    }
    ctx.stroke();
    ctx.font = FONT_CHIP;
    const cw = Math.min(340, ctx.measureText(r.chip).width + 44);
    const ch = 44;
    const cx = Math.min(Math.max(100, ax - cw / 2), 1180 - cw);
    const cy = ri < 2 ? 126 : 448;
    roundRect(cx, cy, cw, ch, 9);
    ctx.fillStyle = 'rgba(250, 233, 226, 0.96)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(199, 59, 43, 0.6)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = RED;
    ctx.beginPath();
    ctx.arc(cx + 18, cy + ch / 2, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a52f20';
    ctx.fillText(r.chip, cx + 32, cy + 29);
    ctx.globalAlpha = 1;
  });
}

function drawStrip(t) {
  ctx.font = FONT_KICK;
  ctx.fillStyle = GREY;
  ctx.fillText('HOUSE STYLE — PASS 2', 90, 572);
  RULES.forEach((r, ri) => {
    const x = 90 + ri * 276;
    const y = 592;
    const w = 262;
    const h = 76;
    roundRect(x, y, w, h, 10);
    ctx.fillStyle = '#f9f4ea';
    ctx.fill();
    ctx.strokeStyle = '#d9d2c2';
    ctx.lineWidth = 1;
    ctx.stroke();
    const pop = clamp01((t - ruleWin[ri].end) / 0.25);
    const cx = x + 34;
    const cy = y + h / 2;
    ctx.lineWidth = 2;
    ctx.strokeStyle = pop > 0 ? RED : '#b9b19f';
    ctx.beginPath();
    ctx.arc(cx, cy, 13 * (1 + (1 - easeOut(pop)) * 0.4), 0, Math.PI * 2);
    ctx.stroke();
    if (pop > 0) {
      ctx.fillStyle = RED;
      ctx.beginPath();
      ctx.arc(cx, cy, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f9f4ea';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy + 0.5);
      ctx.lineTo(cx - 1.5, cy + 5.5);
      ctx.lineTo(cx + 6.5, cy - 5);
      ctx.stroke();
    }
    ctx.font = FONT_MONO_S;
    ctx.fillStyle = RED;
    ctx.fillText(r.no, x + 62, y + 32);
    ctx.font = FONT_RULE;
    ctx.fillStyle = INK;
    ctx.fillText(r.text, x + 62, y + 56);
  });
}

function drawStamp(t) {
  const p = clamp01((t - STAMP_AT) / 0.4);
  if (p <= 0) return;
  const scale = 1 + (1 - easeOut(p)) * 0.3;
  ctx.save();
  ctx.translate(1100, 468);
  ctx.rotate(-0.09);
  ctx.scale(scale, scale);
  ctx.globalAlpha = easeOut(p);
  roundRect(-105, -33, 210, 66, 10);
  ctx.strokeStyle = RED;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.font = FONT_STAMP;
  ctx.fillStyle = RED;
  ctx.textAlign = 'center';
  ctx.fillText('RECAST ✓', 0, 10);
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
}

function draw(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(dpr * unit, 0, 0, dpr * unit, dpr * ox, dpr * oy);
  // The proof sheet: a tonal panel that gives the headline block its own ground.
  roundRect(64, 104, 1152, 436, 8);
  ctx.fillStyle = '#ebe3d2';
  ctx.fill();
  ctx.strokeStyle = 'rgba(199, 59, 43, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(64, 24);
  ctx.lineTo(64, 696);
  ctx.stroke();
  drawKicker(t);
  drawTokens(t);
  drawCallouts(t);
  drawStrip(t);
  drawStamp(t);
}

let start = null;
function frame(now) {
  const t = start === null ? 0 : Math.min((now - start) / 1000, END);
  draw(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

const FACES = [
  '600 80px "Mona Sans Var"',
  '700 27px "Mona Sans Var"',
  '600 18px "Inter Var"',
  '500 13px "Inter Var"',
];
Promise.all(FACES.map((f) => document.fonts.load(f))).then(() => {
  layoutCanvas();
  buildLayouts();
  start = performance.now();
});
