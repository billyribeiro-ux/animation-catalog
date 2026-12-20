/**
 * An IPA vowel trapezoid sounds a word: a glowing glyph lands on the chart coordinate
 * of each vowel in turn and glides between them, the grid lighting beneath it as it
 * passes, while the word set above lights each vowel letter and shows its IPA tag. A
 * transcription draws in when the glide rests. Every frame is a pure function of the
 * page clock, which starts once the fonts are ready.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CHART = { x0: 640, x1: 1210, y0: 120, y1: 600 };
const ENTER_AT = 0.9;     // seconds in, when the glyph blooms onto its first vowel
const GLIDE_START = 1.4;  // seconds in, when the glyph leaves the first vowel
const GLIDE_DUR = 3.0;    // seconds for the whole glide across the three vowels
const LIGHT_AT = [1.0, 2.9, 4.5]; // when each vowel letter lights
const TRANS_AT = 4.8;     // seconds in, when the transcription draws in
const TRANS_DUR = 0.6;
const END = 6.0;          // the page holds this state
// ---------------------------------------------------------------------------------------------

const BG = '#0e1116';
const WORD = 'harmony';
const TRANS = '/ˈhɑː.mə.ni/';
const VOWELS = { 1: ['ɑː', 0], 4: ['ə', 1], 6: ['i', 2] };
const FONT_WORD = '600 116px "Mona Sans Var"';
const FONT_TRANS = 'italic 500 42px "Lora Var", "Inter Var", sans-serif';
const FONT_TAG = '500 26px ui-monospace, SFMono-Regular, Menlo, monospace';
const FONT_LABEL = '500 22px ui-monospace, SFMono-Regular, Menlo, monospace';
const FONT_KICK = '500 12px "Inter Var"';
const FONT_NOTE = '400 18px "Inter Var"';
const FONT_MONO = '500 15px ui-monospace, SFMono-Regular, Menlo, monospace';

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

// A point on the trapezoid: fx 0 (front) to 1 (back), fy 0 (close) to 1 (open).
function P(fx, fy) {
  const left = 0.18 * fy;
  const right = 1 - 0.14 * fy;
  const nx = left + fx * (right - left);
  return [CHART.x0 + nx * (CHART.x1 - CHART.x0), CHART.y0 + fy * (CHART.y1 - CHART.y0)];
}
const TARGETS = [P(0.88, 0.96), P(0.5, 0.45), P(0.07, 0.07)];

// The glide path: two gently curved legs, sampled.
const pathPts = [];
{
  const ctrl = (a, b, off) => {
    const mx = (a[0] + b[0]) / 2;
    const my = (a[1] + b[1]) / 2;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    return [mx + (-dy / len) * off, my + (dx / len) * off];
  };
  const legs = [
    [TARGETS[0], ctrl(TARGETS[0], TARGETS[1], 26), TARGETS[1]],
    [TARGETS[1], ctrl(TARGETS[1], TARGETS[2], -30), TARGETS[2]],
  ];
  legs.forEach((seg, li) => {
    const n = 40;
    for (let i = li === 0 ? 0 : 1; i <= n; i++) {
      const u = i / n;
      const v = 1 - u;
      pathPts.push([
        v * v * seg[0][0] + 2 * v * u * seg[1][0] + u * u * seg[2][0],
        v * v * seg[0][1] + 2 * v * u * seg[1][1] + u * u * seg[2][1],
      ]);
    }
  });
}

function glyphPos(t) {
  if (t <= GLIDE_START) return TARGETS[0];
  if (t >= GLIDE_START + GLIDE_DUR) return TARGETS[2];
  const u = (t - GLIDE_START) / GLIDE_DUR;
  const f = u * (pathPts.length - 1);
  const i = Math.min(pathPts.length - 2, Math.floor(f));
  const r = f - i;
  const a = pathPts[i];
  const b = pathPts[i + 1];
  return [a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r];
}

// Grid: the trapezoid edges and its interior pair lines.
const segs = [];
{
  const levels = [0, 1 / 3, 2 / 3, 1];
  segs.push([P(0, 0), P(1, 0)]);
  segs.push([P(0, 0), P(0, 1)]);
  segs.push([P(1, 0), P(1, 1)]);
  for (let li = 0; li < 3; li++) {
    const ya = levels[li];
    const yb = levels[li + 1];
    for (const fx of [1 / 3, 2 / 3]) segs.push([P(fx, ya), P(fx, yb)]);
    segs.push([P(0, yb), P(1, yb)]);
  }
}
function distToSeg(p, a, b) {
  const abx = b[0] - a[0];
  const aby = b[1] - a[1];
  const tt = Math.max(0, Math.min(1, ((p[0] - a[0]) * abx + (p[1] - a[1]) * aby) / (abx * abx + aby * aby || 1)));
  return Math.hypot(p[0] - (a[0] + abx * tt), p[1] - (a[1] + aby * tt));
}

let letterX = [];
let letterW = [];
function layoutWord() {
  ctx.font = FONT_WORD;
  letterX = [];
  letterW = [];
  let x = 80;
  for (const ch of WORD) {
    const w = ctx.measureText(ch).width;
    letterX.push(x);
    letterW.push(w);
    x += w + 2;
  }
}
layoutWord();

let amb = null;
function draw(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(dpr * unit, 0, 0, dpr * unit, dpr * ox, dpr * oy);
  if (!amb) {
    amb = ctx.createRadialGradient(900, 320, 60, 900, 360, 940);
    amb.addColorStop(0, 'rgba(40, 52, 72, 0.5)');
    amb.addColorStop(1, 'rgba(40, 52, 72, 0)');
  }
  ctx.fillStyle = amb;
  ctx.fillRect(0, 0, 1280, 720);

  const g = glyphPos(t);

  // The chart: title, grid, labels.
  ctx.font = FONT_KICK;
  ctx.fillStyle = '#7e8794';
  ctx.fillText('CARDINAL VOWEL TRAPEZOID', CHART.x0, 104);
  for (const s of segs) {
    const d = distToSeg(g, s[0], s[1]);
    const boost = Math.exp(-(d * d) / (2 * 150 * 150));
    ctx.strokeStyle = `rgba(174, 185, 200, ${0.2 + 0.1 * boost})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(s[0][0], s[0][1]);
    ctx.lineTo(s[1][0], s[1][1]);
    ctx.stroke();
    if (boost > 0.04) {
      ctx.strokeStyle = `rgba(255, 170, 80, ${0.6 * boost})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(s[0][0], s[0][1]);
      ctx.lineTo(s[1][0], s[1][1]);
      ctx.stroke();
    }
  }
  ctx.font = FONT_LABEL;
  ctx.fillStyle = '#9aa4b2';
  ctx.textAlign = 'right';
  ctx.fillText('i', CHART.x0 - 16, CHART.y0 + 8);
  ctx.fillText('a', P(0, 1)[0] - 16, CHART.y1 + 8);
  ctx.textAlign = 'left';
  ctx.fillText('u', CHART.x1 + 16, CHART.y0 + 8);
  ctx.fillText('ɑ', P(1, 1)[0] + 16, CHART.y1 + 8);
  ctx.fillText('ə', TARGETS[1][0] + 18, TARGETS[1][1] + 7);

  // The trail behind the glyph.
  const trav = t <= GLIDE_START ? 0 : clamp01((t - GLIDE_START) / GLIDE_DUR) * (pathPts.length - 1);
  if (trav > 0.5) {
    const k = Math.floor(trav);
    ctx.strokeStyle = 'rgba(255, 165, 75, 0.28)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pathPts[0][0], pathPts[0][1]);
    for (let i = 1; i <= k; i++) ctx.lineTo(pathPts[i][0], pathPts[i][1]);
    ctx.lineTo(g[0], g[1]);
    ctx.stroke();
    const h0 = Math.max(0, k - 10);
    ctx.strokeStyle = 'rgba(255, 190, 110, 0.6)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(pathPts[h0][0], pathPts[h0][1]);
    for (let i = h0 + 1; i <= k; i++) ctx.lineTo(pathPts[i][0], pathPts[i][1]);
    ctx.lineTo(g[0], g[1]);
    ctx.stroke();
  }

  // The vowel coordinates: dim rings until sounded, then lit dots.
  TARGETS.forEach((p, i) => {
    const la = clamp01((t - LIGHT_AT[i]) / 0.3);
    ctx.lineWidth = 1.6;
    if (la <= 0) {
      ctx.strokeStyle = 'rgba(255, 179, 92, 0.4)';
      ctx.beginPath();
      ctx.arc(p[0], p[1], 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 179, 92, 0.5)';
      ctx.beginPath();
      ctx.arc(p[0], p[1], 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#ffb35c';
      ctx.beginPath();
      ctx.arc(p[0], p[1], 7 + la * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 179, 92, ${0.8 - la * 0.35})`;
      ctx.beginPath();
      ctx.arc(p[0], p[1], 13 + la * 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  });

  // Sound rings while the glyph travels.
  if (t > GLIDE_START && t < GLIDE_START + GLIDE_DUR) {
    for (let k = 0; k < 2; k++) {
      const ph = (((t - GLIDE_START) / 0.7) + k * 0.5) % 1;
      ctx.strokeStyle = `rgba(255, 179, 92, ${0.32 * (1 - ph)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(g[0], g[1], 24 + ph * 62, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // The glowing glyph.
  const ga = clamp01((t - ENTER_AT) / 0.4);
  if (ga > 0) {
    const pulse = t > GLIDE_START + GLIDE_DUR ? 1 + 0.05 * Math.sin((t - GLIDE_START - GLIDE_DUR) * 6) : 1;
    ctx.globalAlpha = ga;
    let gr = ctx.createRadialGradient(g[0], g[1], 2, g[0], g[1], 130 * pulse);
    gr.addColorStop(0, 'rgba(255, 150, 60, 0.32)');
    gr.addColorStop(1, 'rgba(255, 130, 40, 0)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(g[0], g[1], 130 * pulse, 0, Math.PI * 2);
    ctx.fill();
    gr = ctx.createRadialGradient(g[0], g[1], 2, g[0], g[1], 44 * pulse);
    gr.addColorStop(0, 'rgba(255, 190, 100, 0.7)');
    gr.addColorStop(1, 'rgba(255, 160, 70, 0)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(g[0], g[1], 44 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3d8';
    ctx.shadowColor = 'rgba(255, 170, 80, 0.9)';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(g[0], g[1], 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  // The copy column: kicker, counter, the word, tags, transcription, note.
  ctx.font = FONT_KICK;
  ctx.fillStyle = '#8d95a1';
  ctx.fillText('PHONETICS DESK · IPA VOWELS', 80, 72);
  const lit = LIGHT_AT.filter((lt) => t >= lt).length;
  ctx.font = FONT_MONO;
  ctx.fillStyle = '#aeb6c2';
  ctx.textAlign = 'right';
  ctx.fillText(`VOWELS ${lit} / ${TARGETS.length}`, 610, 72);
  ctx.textAlign = 'left';
  ctx.font = FONT_WORD;
  ctx.textBaseline = 'alphabetic';
  [...WORD].forEach((ch, i) => {
    const v = VOWELS[i];
    let fill = '#e9edf3';
    let glow = 0;
    if (v) {
      const la = clamp01((t - LIGHT_AT[v[1]]) / 0.3);
      if (la <= 0) fill = '#78818d';
      else {
        fill = '#ffb35c';
        glow = la;
      }
    }
    if (glow > 0) {
      ctx.shadowColor = 'rgba(255, 150, 60, 0.85)';
      ctx.shadowBlur = 26 * glow;
    }
    ctx.fillStyle = fill;
    ctx.fillText(ch, letterX[i], 262);
    ctx.shadowBlur = 0;
  });
  ctx.font = FONT_TAG;
  ctx.textAlign = 'center';
  for (const [idx, [sym, wi]] of Object.entries(VOWELS)) {
    const la = clamp01((t - LIGHT_AT[wi]) / 0.3);
    if (la <= 0) continue;
    const i = Number(idx);
    const cx = letterX[i] + letterW[i] / 2;
    ctx.globalAlpha = la * 0.6;
    ctx.strokeStyle = '#ffb35c';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx, 296);
    ctx.lineTo(cx, 314);
    ctx.stroke();
    ctx.globalAlpha = la;
    ctx.fillStyle = '#ffb35c';
    ctx.fillText(sym, cx, 342);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
  const tp = clamp01((t - TRANS_AT) / TRANS_DUR);
  if (tp > 0) {
    ctx.font = FONT_TRANS;
    const tw = ctx.measureText(TRANS).width;
    ctx.save();
    ctx.beginPath();
    ctx.rect(78, 512, Math.max(2, (tw + 6) * easeOutCubic(tp)), 64);
    ctx.clip();
    ctx.fillStyle = '#d9dfe8';
    ctx.fillText(TRANS, 80, 560);
    ctx.restore();
  }
  ctx.font = FONT_NOTE;
  ctx.fillStyle = '#97a0ac';
  ctx.fillText('The glyph rides each vowel\u2019s chart', 80, 622);
  ctx.fillText('coordinates while the grid lights beneath.', 80, 650);
}

let start = null;
function frame(now) {
  const t = start === null ? 0 : Math.min((now - start) / 1000, END);
  draw(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

const FACES = [
  '600 116px "Mona Sans Var"',
  'italic 500 42px "Lora Var"',
  '400 18px "Inter Var"',
  '500 12px "Inter Var"',
];
Promise.all(FACES.map((f) => document.fonts.load(f))).then(() => {
  layoutCanvas();
  layoutWord();
  start = performance.now();
});
