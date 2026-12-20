/**
 * Pitman-style shorthand writes itself down a line: thin and thick strokes with hooks
 * and circles, one outline per word, drawn left to right by a travelling pen. Then each
 * outline unfolds into its roman word beneath, doubling the page into a two-tier
 * transcript closed by a rule and a colophon line. Every frame is a pure function of
 * the page clock, which starts once the fonts are ready.
 */

// --- Tunables ---------------------------------------------------------------------------------
const SLOT_Y = 430;        // shorthand baseline
const S = 150;             // outline scale in the 1280x720 design frame
const WRITE_START = 0.3;   // seconds in, when the first outline starts
const WRITE_STEP = 0.48;   // seconds between outline starts
const WRITE_DUR = 0.42;    // seconds for one outline to write itself
const UNFOLD_AT = 3.9;     // seconds in, when the first roman word unfolds
const UNFOLD_STEP = 0.32;  // seconds between word unfolds
const UNFOLD_DUR = 0.5;    // seconds for one word to unfold
const RULE_AT = 6.05;      // when the transcript rule draws
const NOTE_AT = 6.35;      // when the colophon line appears
const END = 7.0;           // the page holds this state
// ---------------------------------------------------------------------------------------------

const CENTERS = [190, 372, 553, 735, 916, 1098];
const WORDS = [
  { roman: 'I', strokes: [{ t: 0, p: [[0.12, -0.88], [0.5, 0]] }], circles: [{ x: 0.26, y: -0.98, r: 0.09, t: 0 }] },
  { roman: 'can', strokes: [{ t: 1, p: [[0.05, 0], [0.38, -0.92]] }, { t: 0, p: [[0.38, -0.92], [0.72, -0.05]] }], circles: [{ x: 0.18, y: -0.45, r: 0.09, t: 0 }] },
  { roman: 'send', strokes: [{ t: 0, p: [[0.02, -0.3], [0.14, -0.58], [0.28, -0.32], [0.4, -0.58]] }, { t: 1, p: [[0.4, -0.58], [0.62, 0.02]] }, { t: 0, p: [[0.62, 0.02], [0.95, -0.8], [0.86, -0.96], [0.74, -0.8]] }], circles: [] },
  { roman: 'the', strokes: [{ t: 0, p: [[0.04, -0.88], [0.1, -0.3], [0.28, 0.02]] }, { t: 0, p: [[0.28, 0.02], [0.52, -0.62], [0.5, -0.9]] }], circles: [{ x: 0.66, y: -0.42, r: 0.08, t: 0 }] },
  { roman: 'book', strokes: [{ t: 1, p: [[0.06, -0.85], [0.12, -0.05], [0.34, -0.12]] }, { t: 1, p: [[0.34, -0.12], [0.42, -0.78], [0.3, -0.92]] }], circles: [{ x: 0.6, y: -0.55, r: 0.075, t: 0 }, { x: 0.76, y: -0.55, r: 0.075, t: 0 }] },
  { roman: 'back', strokes: [{ t: 1, p: [[0.06, -0.85], [0.12, -0.02], [0.32, -0.08]] }, { t: 0, p: [[0.68, -0.88], [0.32, -0.08]] }, { t: 0, p: [[0.8, -0.45], [0.92, -0.45]] }], circles: [] },
];

const INK = '#241f17';
const GREY = '#756d5e';
const PAPER = '#f6f2e9';
const FONT_HEAD = '600 80px "Mona Sans Var"';
const FONT_SUB = '400 21px "Inter Var"';
const FONT_KICK = '500 12px "Inter Var"';
const FONT_ROMAN = 'italic 500 58px "Lora Var"';
const FONT_MONO = '500 14px ui-monospace, SFMono-Regular, Menlo, monospace';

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
const easeOutCubic = (v) => 1 - (1 - v) ** 3;

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(2, w), Math.max(2, h), r);
}

// Build every outline: primitives in pen order with their lengths, in canvas coordinates.
const built = WORDS.map((w, wi) => {
  const cx0 = CENTERS[wi] - S / 2;
  const prims = [];
  for (const st of w.strokes) {
    const pts = st.p.map(([x, y]) => [cx0 + x * S, SLOT_Y + y * S]);
    let len = 0;
    for (let i = 1; i < pts.length; i++) {
      len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    }
    prims.push({ kind: 'poly', thick: st.t, pts, len });
  }
  for (const c of w.circles) {
    prims.push({ kind: 'circle', thick: c.t, x: cx0 + c.x * S, y: SLOT_Y + c.y * S, r: Math.max(2, c.r * S), len: 2 * Math.PI * c.r * S });
  }
  const total = prims.reduce((sum, p) => sum + p.len, 0);
  return { roman: w.roman, cx0, prims, total };
});

// Draw an outline up to `budget` px of ink; returns the pen point.
function drawOutline(word, budget) {
  let remain = budget;
  let pen = null;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  for (const p of word.prims) {
    if (remain <= 0) break;
    const f = Math.min(1, remain / p.len);
    ctx.lineWidth = p.thick ? S * 0.085 : S * 0.042;
    if (p.kind === 'poly') {
      const pts = p.pts;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      pen = pts[0];
      let acc = 0;
      for (let i = 1; i < pts.length; i++) {
        const seg = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        if (acc + seg <= remain + 0.001) {
          ctx.lineTo(pts[i][0], pts[i][1]);
          acc += seg;
          pen = pts[i];
        } else {
          const r = (remain - acc) / (seg || 1);
          const px = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * r;
          const py = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * r;
          ctx.lineTo(px, py);
          pen = [px, py];
          break;
        }
      }
      ctx.stroke();
    } else {
      const a0 = -Math.PI / 2;
      const a1 = a0 + f * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, a0, a1);
      ctx.stroke();
      pen = [p.x + p.r * Math.cos(a1), p.y + p.r * Math.sin(a1)];
    }
    remain -= p.len;
  }
  return pen;
}

function writeProgress(wi, t) {
  return clamp01((t - (WRITE_START + wi * WRITE_STEP)) / WRITE_DUR);
}

function drawStage(t) {
  // Kicker, counter, headline, sub-line.
  ctx.font = FONT_KICK;
  ctx.fillStyle = GREY;
  ctx.fillText('STENOGRAPHIC BUREAU · PITMAN · PASS 1', 90, 64);
  const outlinesDone = built.filter((w, i) => writeProgress(i, t) >= 1).length;
  let wordsDone = 0;
  built.forEach((w, i) => {
    if (t >= UNFOLD_AT + i * UNFOLD_STEP + UNFOLD_DUR) wordsDone++;
  });
  ctx.font = FONT_MONO;
  ctx.fillStyle = '#59523f';
  ctx.textAlign = 'right';
  ctx.fillText(
    t < UNFOLD_AT ? `OUTLINES ${outlinesDone} / ${built.length}` : `WORDS ${wordsDone} / ${built.length}`,
    1190,
    64
  );
  ctx.textAlign = 'left';
  ctx.font = FONT_HEAD;
  ctx.fillStyle = INK;
  ctx.fillText('Taken down in shorthand', 90, 158);
  ctx.font = FONT_SUB;
  ctx.fillStyle = GREY;
  ctx.fillText('Six outlines, then each unfolds into its roman word beneath.', 90, 202);

  // The transcript sheet: a tonal panel that carries both tiers.
  roundRect(64, 246, 1152, 422, 8);
  ctx.fillStyle = '#efe7d6';
  ctx.fill();

  // Ground lines under both tiers, drawn before what rides on them.
  ctx.strokeStyle = 'rgba(154, 146, 132, 0.35)';
  ctx.lineWidth = 1;
  [SLOT_Y, 590].forEach((y) => {
    ctx.beginPath();
    ctx.moveTo(90, y);
    ctx.lineTo(1190, y);
    ctx.stroke();
  });

  // The shorthand tier.
  built.forEach((w, i) => {
    const bi = writeProgress(i, t);
    if (bi <= 0) return;
    const pen = drawOutline(w, bi * w.total);
    if (bi < 1 && pen) {
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(pen[0], pen[1], 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // The roman tier: each word unfolds downward out of its own clip.
  built.forEach((w, i) => {
    const rp = clamp01((t - (UNFOLD_AT + i * UNFOLD_STEP)) / UNFOLD_DUR);
    if (rp <= 0) return;
    const e = easeOutCubic(rp);
    ctx.save();
    ctx.beginPath();
    ctx.rect(w.cx0 - 14, 496, S + 28, Math.max(2, 132 * e));
    ctx.clip();
    ctx.font = FONT_ROMAN;
    ctx.fillStyle = INK;
    ctx.fillText(w.roman, w.cx0 + 2, 590 + (1 - e) * 18);
    ctx.restore();
  });

  // Closing rule and colophon.
  const rl = easeOutCubic(clamp01((t - RULE_AT) / 0.35));
  if (rl > 0) {
    ctx.strokeStyle = '#d8d0bf';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(90, 650);
    ctx.lineTo(90 + 1100 * rl, 650);
    ctx.stroke();
  }
  const na = clamp01((t - NOTE_AT) / 0.3);
  if (na > 0) {
    ctx.globalAlpha = na;
    ctx.font = FONT_KICK;
    ctx.fillStyle = GREY;
    ctx.fillText('ONE LINE, TWO SCRIPTS — THE STROKE AND THE WORD IT BECAME', 90, 692);
    ctx.globalAlpha = 1;
  }
}

function draw(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(dpr * unit, 0, 0, dpr * unit, dpr * ox, dpr * oy);
  ctx.strokeStyle = 'rgba(192, 57, 43, 0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(56, 24);
  ctx.lineTo(56, 696);
  ctx.stroke();
  drawStage(t);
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
  'italic 500 58px "Lora Var"',
  '400 21px "Inter Var"',
  '500 12px "Inter Var"',
];
Promise.all(FACES.map((f) => document.fonts.load(f))).then(() => {
  layoutCanvas();
  start = performance.now();
});
