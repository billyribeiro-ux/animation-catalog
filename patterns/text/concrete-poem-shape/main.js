/**
 * Concrete poem as a calligram. Eighteen display-sized words stack line by line INSIDE each
 * silhouette, so the block of text itself is the picture: wide lines for the bird's spread
 * wings over a tapering body, a round bow of short lines above a long stem of single words
 * for the key, and a plain justified rectangle for the set-down block. Each word travels on
 * its own curved path from its old post to its new one; a single clock drives everything.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MORPH_S = 1.5; // seconds one shape-to-shape glide takes
const STAG_S = 0.02; // seconds between successive words leaving their posts
const CURVE = 0.16; // how far a word's path bows sideways, as a share of its travel
const FLOAT_AMP = 2.2; // px of idle drift while a shape holds
const FIRST_HOLD = 0.7; // seconds the opening shape holds before the first glide
const HOLD_S = 2.0; // seconds each later shape holds
const BLOCK_HOLD = 2.2; // seconds the justified block holds
// ---------------------------------------------------------------------------------------------

const WORDS = [
  'the', 'sky', 'is', 'a', 'door', 'of', 'light', 'and', 'we', 'are',
  'small', 'keys', 'turning', 'over', 'water', 'open', 'wide', 'bright',
];
const ACCENT = new Set(['light', 'bright']);
const CAPTIONS = ['a bird, in flight', 'the same words, a key', 'set down — a justified block'];

// Each shape is a list of lines: the word indices on the line, its vertical post, and for
// bird/key lines a target width the words justify across (0 = the word alone, centred).
// The bird: a small head line, two long wide wing lines, then body and tail tapering away.
const SHAPES = [
  [
    { w: [0, 1], y: 0.33, tw: 0.22 },
    { w: [2, 3, 4, 5, 6], y: 0.412, tw: 0.6 },
    { w: [7, 8, 9, 10], y: 0.494, tw: 0.54 },
    { w: [11, 12], y: 0.576, tw: 0.3 },
    { w: [13, 14], y: 0.658, tw: 0.26 },
    { w: [15, 16], y: 0.74, tw: 0.2 },
    { w: [17], y: 0.822, tw: 0.1 },
  ],
  [
    { w: [0, 1], y: 0.14, tw: 0.26 },
    { w: [2, 3, 4, 5], y: 0.225, tw: 0.46 },
    { w: [6, 7, 8, 9], y: 0.31, tw: 0.56 },
    { w: [10, 11], y: 0.395, tw: 0.46 },
    { w: [12], y: 0.48, tw: 0.26 },
    { w: [13], y: 0.585, tw: 0 },
    { w: [14], y: 0.655, tw: 0 },
    { w: [15], y: 0.725, tw: 0 },
    { w: [16], y: 0.795, tw: 0 },
    { w: [17], y: 0.865, tw: 0 },
  ],
  [
    { w: [0, 1, 2, 3, 4], y: 0.37 },
    { w: [5, 6, 7, 8, 9], y: 0.44 },
    { w: [10, 11, 12], y: 0.51 },
    { w: [13, 14, 15], y: 0.58 },
    { w: [16, 17], y: 0.65 },
  ],
];
const BLOCK_SPAN = [0.2, 0.8]; // the justified rectangle's measure, as a share of the width

const TAU = Math.PI * 2;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 + ((2 * t - 2) * (2 * t - 2) * (2 * t - 2)) / 2);

const hero = document.querySelector('.hero');
const stage = document.querySelector('[data-poem]');
const caption = document.querySelector('[data-caption]');

const spans = WORDS.map((word) => {
  const el = document.createElement('span');
  el.className = 'w' + (ACCENT.has(word) ? ' acc' : '');
  el.textContent = word;
  stage.appendChild(el);
  return el;
});

const measurer = document.createElement('canvas').getContext('2d');
let layoutPts = [];

function buildLayout() {
  const w = Math.max(1, hero.clientWidth);
  const h = Math.max(1, hero.clientHeight);
  const fs = Math.max(52, Math.min(60, h * 0.078));
  spans.forEach((el, i) => {
    el.style.fontSize = `${(ACCENT.has(WORDS[i]) ? fs * 1.06 : fs).toFixed(1)}px`;
  });
  const widths = WORDS.map((wd) => {
    if (ACCENT.has(wd)) {
      measurer.font = `italic 700 ${(fs * 1.06).toFixed(1)}px "Lora Var", Georgia, serif`;
      return measurer.measureText(wd).width;
    }
    measurer.font = `700 ${fs.toFixed(1)}px "Mona Sans Var", "Inter Var", sans-serif`;
    return measurer.measureText(wd).width * 1.03;
  });

  layoutPts = SHAPES.map((shape) => {
    const pts = [];
    for (const line of shape) {
      const y = h * line.y;
      const n = line.w.length;
      if (n === 1) {
        pts[line.w[0]] = [w * 0.5, y];
        continue;
      }
      let sum = 0;
      for (const wi of line.w) sum += widths[wi];
      const min = line.tw ? line.tw * w : (BLOCK_SPAN[1] - BLOCK_SPAN[0]) * w;
      const span = Math.max(min, sum + fs * 0.35);
      const x0 = w * 0.5 - span / 2;
      line.w.forEach((wi, i) => {
        pts[wi] = [x0 + span * (i / (n - 1)), y];
      });
    }
    return pts;
  });

  for (const seg of segs) {
    if (seg.type !== 'morph') continue;
    const A = layoutPts[seg.a];
    const B = layoutPts[seg.b];
    seg.paths = A.map((p, i) => {
      const q = B[i];
      const dx = q[0] - p[0];
      const dy = q[1] - p[1];
      const d = Math.hypot(dx, dy) || 1;
      const s = (i % 2 ? 1 : -1) * CURVE * d;
      return { x0: p[0], y0: p[1], cx: (p[0] + q[0]) / 2 + (-dy / d) * s, cy: (p[1] + q[1]) / 2 + (dx / d) * s, x1: q[0], y1: q[1] };
    });
  }
}

const segs = [
  { type: 'hold', li: 0, dur: FIRST_HOLD },
  { type: 'morph', a: 0, b: 1, dur: MORPH_S },
  { type: 'hold', li: 1, dur: HOLD_S },
  { type: 'morph', a: 1, b: 2, dur: MORPH_S },
  { type: 'hold', li: 2, dur: BLOCK_HOLD },
  { type: 'morph', a: 2, b: 0, dur: MORPH_S },
];
const LOOP = segs.reduce((s, seg) => s + seg.dur, 0);

let curShape = 0;
function frame(nowMs) {
  const time = nowMs / 1000;
  const t = time % LOOP;
  let acc = 0;
  let seg = segs[0];
  let local = 0;
  for (const s of segs) {
    if (t < acc + s.dur) {
      seg = s;
      local = t - acc;
      break;
    }
    acc += s.dur;
  }
  spans.forEach((el, i) => {
    let x;
    let y;
    if (seg.type === 'hold') {
      const p = layoutPts[seg.li][i];
      x = p[0];
      y = p[1];
    } else {
      const ph = seg.paths[i];
      const k = easeInOut(Math.max(0, Math.min(1, (local - i * STAG_S) / MORPH_S)));
      const a = 1 - k;
      const b0 = a * a;
      const c = 2 * a * k;
      x = b0 * ph.x0 + c * ph.cx + k * k * ph.x1;
      y = b0 * ph.y0 + c * ph.cy + k * k * ph.y1;
    }
    x += Math.cos(time * 1.1 + i * 2.3) * FLOAT_AMP * 0.8;
    y += Math.sin(time * 0.9 + i * 1.7) * FLOAT_AMP;
    el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
  });
  const shape = seg.type === 'hold' ? seg.li : seg.b;
  if (shape !== curShape) {
    curShape = shape;
    caption.textContent = CAPTIONS[shape];
  }
  requestAnimationFrame(frame);
}

await Promise.all([
  document.fonts.load('700 56px "Mona Sans Var"'),
  document.fonts.load('italic 700 56px "Lora Var"'),
  document.fonts.ready,
]);
buildLayout();
spans.forEach((el, i) => {
  const p = layoutPts[0][i];
  el.style.transform = `translate3d(${p[0]}px, ${p[1]}px, 0) translate(-50%, -50%)`;
});
window.addEventListener('resize', buildLayout);
requestAnimationFrame(frame);
