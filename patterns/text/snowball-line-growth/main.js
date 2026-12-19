/**
 * Snowball line growth. A snowball poem types itself down a measured staircase: eleven
 * lines, each exactly one letter longer than the last, arriving letter by letter under a
 * block cursor, one indent step further out each time, with a ruled panel counting the
 * line, the letters on the page and the running total. The stage is set from the first
 * frame — a dotted rail marks every slot the staircase will fill. The whole page is a pure
 * function of a clock that latches when the fonts are ready, so it loops and captures
 * cleanly.
 */

// --- Tunables ---------------------------------------------------------------------------------
const POEM = [
  'I',
  'am',
  'one',
  'step',
  'ahead',
  'onward',
  'further',
  'climbing',
  'carefully',
  'typography',
  'typesetting',
]; // line k holds exactly k letters
const TYPE_PER_LETTER = 0.03; // seconds between letters while a line types
const MIN_LINE = 0.18; // shortest time a line may take to type
const PAUSE_PER_LINE = 0.18; // seconds a completed line rests before the next begins
const FIRST_HOLD = 1.05; // extra seconds the single first line holds alone
const HOLD_END = 2.2; // seconds the finished staircase holds before the fade
const FADE = 0.5; // seconds the fade out takes before the loop restarts
const POEM_SIZE = 34; // px size of a poem line at 1280x720
const LEAD = 40; // px between line baselines
const INDENT = 44; // px of extra indent each line earns
const LEFT = 96; // left margin of the page
const TOP = 236; // baseline of the first poem line
const PAPER = '#f3eee2';
const INK = '#1d1a13';
const DIM = '#6f6759';
const FAINT = 'rgba(29, 26, 19, 0.34)';
const HAIR = 'rgba(29, 26, 19, 0.13)';
const RAIL = 'rgba(29, 26, 19, 0.22)';
const ACCENT = '#b8451a';
const CARD = '#d4b98c';
const CARDLABEL = '#4f4839';
const SANS = '"Inter Var", system-ui, sans-serif';
const WIDE = '"Mona Sans Var", "Inter Var", system-ui, sans-serif';
const SERIF = '"Lora Var", Georgia, serif';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
// ---------------------------------------------------------------------------------------------

const TOTAL = POEM.reduce((a, w) => a + w.length, 0); // letters when complete: 66

// Compile the schedule: every line gets a start and a done time, all derived from the tunables.
const sched = [];
{
  let clock = 0.4;
  POEM.forEach((word, i) => {
    const dur = Math.max(MIN_LINE, word.length * TYPE_PER_LETTER);
    sched.push({ start: clock, done: clock + dur });
    clock += dur + PAUSE_PER_LINE;
    if (i === 0) clock += FIRST_HOLD;
  });
}
const BUILD_END = sched[sched.length - 1].done;
const FADE_START = BUILD_END + HOLD_END;
const LOOP = FADE_START + FADE + 0.35;

const pad2 = (n) => String(n).padStart(2, '0');
const pad3 = (n) => String(n).padStart(3, '0');

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
let W = 2;
let H = 2;
let u = 1;

function layout() {
  W = Math.max(2, hero.clientWidth);
  H = Math.max(2, hero.clientHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  u = Math.max(0.6, Math.min(1.35, Math.min(W / 1280, H / 720)));
}
new ResizeObserver(layout).observe(hero);
layout();

// Where line i sits: its start x and baseline y.
const slotX = (i) => LEFT * u + i * INDENT * u;
const slotY = (i) => TOP * u + i * LEAD * u;

function render(t) {
  const FS = POEM_SIZE * u;
  const leftX = LEFT * u;
  const fade = t >= FADE_START ? Math.max(0, 1 - (t - FADE_START) / FADE) : 1;

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);

  // How much of each line is on the page at this instant, and the derived counters.
  let letters = 0;
  let typingLine = -1;
  let activeIdx = -1;
  const drawn = POEM.map((word, i) => {
    const { start, done } = sched[i];
    let n;
    if (t < start) n = 0;
    else if (t >= done) n = word.length;
    else {
      n = Math.min(word.length, Math.floor(((t - start) / (done - start)) * word.length));
      typingLine = i;
    }
    if (t >= start) activeIdx = i;
    letters += n;
    return n;
  });
  const lineNo = typingLine >= 0 ? typingLine + 1 : Math.min(POEM.length, activeIdx + 1);

  // Kicker, headline, lede — the copy block never fades with the poem.
  ctx.fillStyle = ACCENT;
  ctx.fillRect(leftX, 74 * u, 9, 9);
  ctx.fillStyle = DIM;
  ctx.font = `600 ${Math.max(9, 11 * u)}px ${SANS}`;
  ctx.letterSpacing = `${2.4 * u}px`;
  ctx.fillText('CONSTRAINT POETRY · SNOWBALL FORM', leftX + 21 * u, 84 * u);
  ctx.letterSpacing = '0px';

  ctx.fillStyle = INK;
  ctx.font = `650 ${Math.max(30, 62 * u)}px ${WIDE}`;
  ctx.letterSpacing = `${-1.1 * u}px`;
  ctx.fillText('One letter more', leftX, 146 * u);
  ctx.letterSpacing = '0px';

  ctx.fillStyle = 'rgba(29, 26, 19, 0.8)';
  ctx.font = `400 ${Math.max(12, 19 * u)}px ${SANS}`;
  ctx.fillText('Eleven lines, each exactly one letter longer than the last, typing down the page.', leftX, 192 * u);

  ctx.globalAlpha = fade;

  // The measured rail: a dotted diagonal through every slot, with a tick at each line start.
  ctx.save();
  ctx.strokeStyle = RAIL;
  ctx.lineWidth = 1;
  ctx.setLineDash([3 * u, 8 * u]);
  ctx.beginPath();
  ctx.moveTo(slotX(0), slotY(0) + 10 * u);
  ctx.lineTo(slotX(POEM.length - 1) + 30 * u, slotY(POEM.length - 1) + 10 * u);
  ctx.stroke();
  ctx.restore();
  POEM.forEach((word, i) => {
    ctx.fillStyle = RAIL;
    ctx.fillRect(slotX(i) - 16 * u, slotY(i) + 9 * u, 9 * u, 2 * u);
  });

  // The staircase: each completed letter is drawn, each line keeps a growing measure rule.
  POEM.forEach((word, i) => {
    const n = drawn[i];
    if (!n) return;
    const x = slotX(i);
    const y = slotY(i);
    const text = word.slice(0, n);
    ctx.font = `600 ${FS}px ${SERIF}`;
    ctx.fillStyle = INK;
    ctx.fillText(text, x, y);
    const w = ctx.measureText(text).width;
    ctx.fillStyle = FAINT;
    ctx.fillRect(x, y + 10 * u, w, 1);
    if (n === word.length) {
      ctx.fillStyle = ACCENT;
      ctx.font = `600 ${Math.max(9, 13 * u)}px ${MONO}`;
      ctx.fillText(String(i + 1), x + w + 14 * u, y);
    }
  });

  // Block cursor: solid while a line types, blinking at the start of the next line.
  const cursorLine = typingLine >= 0 ? typingLine : Math.min(POEM.length - 1, activeIdx + 1);
  const cursorVisible = typingLine >= 0 || t < BUILD_END;
  if (cursorVisible) {
    const x = slotX(cursorLine);
    const y = slotY(cursorLine);
    ctx.font = `600 ${FS}px ${SERIF}`;
    const w = ctx.measureText(POEM[cursorLine].slice(0, drawn[cursorLine])).width;
    const on = typingLine >= 0 ? true : (t * 1000) % 1060 < 530;
    if (on) {
      ctx.globalAlpha = fade * (typingLine >= 0 ? 0.95 : 0.8);
      ctx.fillStyle = ACCENT;
      ctx.fillRect(x + w + 2 * u, y - FS * 0.78, FS * 0.55, FS * 1.06);
      ctx.globalAlpha = fade;
    }
  }

  // The ruled panel: the rule of the form, live counters and the progress of the whole.
  const px = W - 64 * u - 408 * u;
  const py = 252 * u;
  const pw = 408 * u;
  const ph = 272 * u;
  const pad = 26 * u;
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 10 * u);
  ctx.fillStyle = CARD;
  ctx.fill();
  ctx.strokeStyle = FAINT;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = CARDLABEL;
  ctx.font = `600 ${Math.max(9, 11 * u)}px ${MONO}`;
  ctx.letterSpacing = `${2 * u}px`;
  ctx.fillText('THE RULE', px + pad, py + 34 * u);
  ctx.letterSpacing = '0px';

  ctx.fillStyle = 'rgba(29, 26, 19, 0.82)';
  ctx.font = `400 ${Math.max(11, 15 * u)}px ${SANS}`;
  ctx.fillText('Snowball: each line carries exactly one', px + pad, py + 64 * u);
  ctx.fillText('letter more than the line above — eleven', px + pad, py + 88 * u);
  ctx.fillText('lines, one to eleven letters.', px + pad, py + 112 * u);

  ctx.fillStyle = 'rgba(29, 26, 19, 0.28)';
  ctx.fillRect(px + pad, py + 132 * u, pw - pad * 2, 1);

  ctx.fillStyle = CARDLABEL;
  ctx.font = `600 ${Math.max(8, 11 * u)}px ${SANS}`;
  ctx.letterSpacing = `${1.5 * u}px`;
  ctx.fillText('LINE', px + pad, py + 162 * u);
  ctx.fillText('LETTERS ON PAGE', px + pad + (pw - pad * 2) / 2, py + 162 * u);
  ctx.letterSpacing = '0px';

  ctx.fillStyle = INK;
  ctx.font = `600 ${Math.max(16, 26 * u)}px ${MONO}`;
  ctx.fillText(`${pad2(lineNo)} / ${POEM.length}`, px + pad, py + 198 * u);
  ctx.fillText(`${pad3(letters)} / ${TOTAL}`, px + pad + (pw - pad * 2) / 2, py + 198 * u);

  const trackW = pw - pad * 2;
  ctx.fillStyle = 'rgba(29, 26, 19, 0.18)';
  ctx.fillRect(px + pad, py + 230 * u, trackW, 4 * u);
  ctx.fillStyle = ACCENT;
  ctx.fillRect(px + pad, py + 230 * u, trackW * (letters / TOTAL), 4 * u);

  ctx.fillStyle = CARDLABEL;
  ctx.font = `600 ${Math.max(9, 12 * u)}px ${MONO}`;
  ctx.fillText(`COMPLETE AT ${TOTAL} LETTERS`, px + pad, py + 258 * u);

  ctx.globalAlpha = 1;

  // Footer plinth: a full-width band of the card stock carries the colophon line.
  const bandY = H - 60 * u;
  ctx.fillStyle = CARD;
  ctx.fillRect(0, bandY, W, 60 * u);
  ctx.fillStyle = 'rgba(29, 26, 19, 0.22)';
  ctx.fillRect(0, bandY, W, 1);
  ctx.fillStyle = CARDLABEL;
  ctx.font = `600 ${Math.max(10, 13 * u)}px ${SANS}`;
  ctx.letterSpacing = `${1.2 * u}px`;
  ctx.fillText('READ THE STAIRCASE — ONE LETTER, ONE INDENT STEP', leftX, bandY + 36 * u);
  ctx.letterSpacing = '0px';
  ctx.font = `600 ${Math.max(9, 12 * u)}px ${MONO}`;
  ctx.textAlign = 'right';
  ctx.fillText(`SNOWBALL FORM · ${POEM.length} LINES · ${TOTAL} LETTERS`, W - leftX, bandY + 36 * u);
  ctx.textAlign = 'left';
}

// The loop's time zero latches when the fonts are ready, so the gate's captures land on
// the planned stages: the single first line, mid-poem typing, the finished staircase.
let t0 = null;
document.fonts.ready.then(() => {
  t0 = performance.now();
});

function frame(now) {
  const t = t0 === null ? 0 : ((((now - t0) / 1000) % LOOP) + LOOP) % LOOP;
  render(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
