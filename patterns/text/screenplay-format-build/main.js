/**
 * Screenplay format build. A bare script page sets itself as a pure function of the clock:
 * the slugline slams in caps and takes its underline, the action types across the full
 * measure, the character cue centres on its tab, dialogue indents deep and the parenthetical
 * slides in last. Indents follow the standard screenplay tabs on a six-inch measure.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SLAM_AT = 1.2;    // seconds in when the slugline slams in
const SLAM_DUR = 0.18;  // seconds the slam takes
const ACTION_AT = 1.45; // seconds in when the action starts typing
const CPS = 96;         // characters per second while a block types
const CHAR_AT = 2.6;    // seconds in when the character cue centres
const CHAR_DUR = 0.25;  // seconds the character cue takes to slide
const DIAL1_AT = 2.9;   // seconds in when the first dialogue line starts typing
const PAREN_AT = 3.3;   // seconds in when the parenthetical slides in
const PAREN_DUR = 0.2;  // seconds the parenthetical takes to slide
const DIAL2_AT = 3.55;  // seconds in when the last dialogue block starts typing
const REST = 2.4;       // seconds the formatted page rests before the fade
const FADE = 0.45;      // seconds of fade out, then in, around the loop point
const BLINK = 0.53;     // seconds the caret stays on, then off
// ---------------------------------------------------------------------------------------------

const SCENE = {
  slug: 'INT. SIGNAL TOWER - NIGHT',
  action: 'The lamp on the rail swings once, twice, then holds. Frost climbs the windows.',
  character: 'KEEPER',
  paren: '(into the handset)',
  dialogue: ['Signal still holds.', 'Say the word and we light it.'],
};

// Indents as a share of the text measure, from the standard tabs on a six-inch measure:
// dialogue 2.5", parenthetical 3.0", character cue 3.7", all after a 1.5" margin.
const IND = { character: 0.37, paren: 0.25, dialogue: 0.17, dialWidth: 0.55 };

const PAPER = '#f2e8d2';
const PAPER_BACK = '#dfcfae';
const DESK = '#171310';
const INK = '#2b241a';
const MONO = "'Courier New', Courier, monospace";
const INTER = "'Inter Var', sans-serif";

const BLOCKS = {
  slug: { at: SLAM_AT, dur: SLAM_DUR, mode: 'slam' },
  action: { at: ACTION_AT, dur: SCENE.action.length / CPS, mode: 'type' },
  character: { at: CHAR_AT, dur: CHAR_DUR, mode: 'slide' },
  paren: { at: PAREN_AT, dur: PAREN_DUR, mode: 'slide' },
  dialogue0: { at: DIAL1_AT, dur: SCENE.dialogue[0].length / CPS, mode: 'type' },
  dialogue1: { at: DIAL2_AT, dur: SCENE.dialogue[1].length / CPS, mode: 'type' },
};
const LAST_END = Math.max(...Object.values(BLOCKS).map((b) => b.at + b.dur));
const FADE_OUT = LAST_END + REST;
const LOOP = FADE_OUT + FADE * 2;

const deskEl = document.querySelector('[data-desk]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let W = 1;
let H = 1;
let unit = 1;
let pageX = 0;
let pageY = 0;
let pageW = 0;
let pageH = 0;
let innerX = 0;
let innerW = 0;
let font = 13;
let charW = 7.8;
let lineH = 25;
let contentTop = 0;
let slugW = 0;
let rowsPlan = [];

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const outCubic = (p) => 1 - (1 - p) ** 3;

const wrap = (text, maxW) => {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  words.forEach((word) => {
    const attempt = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(attempt).width > maxW) {
      lines.push(line);
      line = word;
    } else {
      line = attempt;
    }
  });
  if (line) lines.push(line);
  return lines;
};

const xFor = (kind) =>
  innerX + innerW * (kind === 'character' ? IND.character : kind === 'paren' ? IND.paren : kind === 'dialogue' ? IND.dialogue : 0);

function plan() {
  rowsPlan = [];
  const push = (kind, block, text, maxW) => {
    const lines = wrap(text, maxW);
    let pre = 0;
    lines.forEach((line, li) => {
      rowsPlan.push({
        kind,
        block,
        line,
        li,
        pre,
        w: ctx.measureText(line).width,
        lastLine: li === lines.length - 1,
      });
      pre += line.length;
    });
  };
  rowsPlan.push({ kind: 'slug', block: 'slug', line: SCENE.slug, pre: 0, w: slugW, lastLine: true });
  rowsPlan.push({ kind: 'blank' });
  push('action', 'action', SCENE.action, innerW);
  rowsPlan.push({ kind: 'blank' });
  push('character', 'character', SCENE.character, innerW);
  push('paren', 'paren', SCENE.paren, innerW);
  push('dialogue', 'dialogue0', SCENE.dialogue[0], innerW * IND.dialWidth);
  push('dialogue', 'dialogue1', SCENE.dialogue[1], innerW * IND.dialWidth);
}

function layout() {
  const box = deskEl.getBoundingClientRect();
  W = Math.max(8, Math.round(box.width));
  H = Math.max(8, Math.round(box.height));
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.6, Math.min(1.25, Math.min(W / 1280, H / 620)));
  pageH = H - Math.round(12 * unit);
  pageW = Math.round(pageH * 0.8);
  const maxPW = Math.round(W * 0.55);
  if (pageW > maxPW) {
    pageW = maxPW;
    pageH = Math.round(pageW / 0.8);
  }
  pageX = Math.round((W - pageW) / 2);
  pageY = Math.round((H - pageH) / 2);
  const marginX = Math.round(pageW * 0.15);
  innerX = pageX + marginX;
  innerW = pageW - marginX * 2;
  font = Math.max(9, Math.min(15, Math.round(innerW / 20)));
  ctx.font = `500 ${font}px ${MONO}`;
  charW = ctx.measureText('0').width;
  lineH = Math.max(12, Math.round(font * 1.95));
  contentTop = pageY + Math.round(pageH * 0.14);
  ctx.font = `700 ${font}px ${MONO}`;
  slugW = ctx.measureText(SCENE.slug).width;
  plan();
}

function render(nowMs) {
  let t = (nowMs / 1000) % LOOP;
  if (t > FADE_OUT + FADE) t -= LOOP; // the tail plays the next loop's bare page
  const fade = t < FADE_OUT ? (t < 0 ? 1 + t / FADE : 1) : 1 - (t - FADE_OUT) / FADE;
  const blink = nowMs % (BLINK * 2000) < BLINK * 1000;
  ctx.clearRect(0, 0, W, H);
  ctx.globalAlpha = fade;

  // A second sheet behind, then the page itself with a soft shadow.
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 26 * unit;
  ctx.shadowOffsetY = 10 * unit;
  ctx.fillStyle = PAPER_BACK;
  ctx.fillRect(pageX + 12 * unit, pageY + 14 * unit, pageW, pageH);
  ctx.fillStyle = PAPER;
  ctx.beginPath();
  ctx.roundRect(pageX, pageY, pageW, pageH, 3);
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = fade;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.lineWidth = 1;
  ctx.strokeRect(pageX + 0.5, pageY + 0.5, pageW - 1, pageH - 1);

  // Punch holes down the left edge.
  const holeR = Math.max(3.5, pageW * 0.018);
  [0.1, 0.5, 0.9].forEach((fy) => {
    ctx.beginPath();
    ctx.arc(pageX + pageW * 0.045, pageY + pageH * fy, holeR, 0, Math.PI * 2);
    ctx.fillStyle = DESK;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.stroke();
  });

  // Page number, part of the bare sheet from the first frame.
  ctx.font = `700 ${Math.max(9, Math.round(font * 0.95))}px ${MONO}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = INK;
  ctx.globalAlpha = fade * 0.9;
  ctx.fillText('12.', pageX + pageW - Math.round(pageW * 0.12), pageY + Math.round(pageH * 0.075));

  // The scene block.
  ctx.textAlign = 'left';
  let caret = null;
  rowsPlan.forEach((row, i) => {
    if (row.kind === 'blank') return;
    const y = contentTop + i * lineH + font * 0.9;
    const block = BLOCKS[row.block];
    const p = clamp01((t - block.at) / block.dur);
    if (p <= 0) return;
    const e = outCubic(p);
    if (row.kind === 'slug') {
      const slam = p * p; // accelerates hard into the page
      const scale = 1 + (1 - slam) * 1.1;
      ctx.save();
      ctx.translate(innerX, y);
      ctx.scale(scale, scale);
      ctx.globalAlpha = fade * slam;
      ctx.font = `700 ${font}px ${MONO}`;
      ctx.fillStyle = INK;
      ctx.fillText(row.line, 0, 0);
      ctx.restore();
      if (p > 0.85) {
        ctx.globalAlpha = fade * (p - 0.85) / 0.15;
        ctx.fillStyle = INK;
        ctx.fillRect(innerX, y + 2.5, slugW, Math.max(1, font * 0.07));
      }
    } else if (row.kind === 'character') {
      ctx.globalAlpha = fade * e;
      ctx.font = `700 ${font}px ${MONO}`;
      ctx.fillStyle = INK;
      ctx.fillText(row.line, innerX + innerW * IND.character * e, y);
    } else if (row.kind === 'paren') {
      ctx.globalAlpha = fade * e;
      ctx.font = `500 ${font}px ${MONO}`;
      ctx.fillStyle = INK;
      ctx.fillText(row.line, innerX - 34 * unit + (innerW * IND.paren + 34 * unit) * e, y);
    } else {
      const count = Math.floor(Math.max(0, t - block.at) * CPS);
      const endCh = row.pre + row.line.length;
      if (count <= row.pre) return;
      const n = Math.min(row.line.length, count - row.pre);
      const x = xFor(row.kind);
      ctx.globalAlpha = fade;
      ctx.font = `500 ${font}px ${MONO}`;
      ctx.fillStyle = INK;
      ctx.fillText(row.line.slice(0, n), x, y);
      caret = { x: x + n * charW, y };
    }
  });
  if (!caret) caret = { x: innerX, y: contentTop + font * 0.9 };

  if (blink && t < FADE_OUT) {
    ctx.globalAlpha = fade * 0.85;
    ctx.fillStyle = INK;
    ctx.fillRect(caret.x + 1, caret.y - font * 0.78, Math.max(5, charW * 0.8), font * 1.02);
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

Promise.all([
  document.fonts.ready,
  document.fonts.load('500 13px "Inter Var"'),
]).then(start, start);
new ResizeObserver(layout).observe(deskEl);
