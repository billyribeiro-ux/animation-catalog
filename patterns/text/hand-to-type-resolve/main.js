/**
 * Hand to type resolve. A pinned postcard, handwritten in a single-stroke
 * print hand. Scroll scrubs its digitisation line by line: each word's ink
 * strokes drain back along the pen path while the same word, measured and set
 * in Lora, fades in on the shared baseline, until the whole card reads as
 * letterpress and a print docket stamps the corner. Everything on the card is
 * a pure function of scroll progress, so the three captures land on planned
 * states.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DESIGN_W = 1280,
  DESIGN_H = 720;
const CARD = { x: 470, y: 92, w: 765, h: 536 };
const TEXT_X = 545,
  TEXT_W = 615,
  BASE0 = 175,
  LEAD = 82;
const TYPE_PX = 38; // the Lora the ink becomes
const HAND_W = 2.4; // pen stroke width
const LINES = [
  'We kept every promise in ink,',
  'each order a small ceremony,',
  'each envelope addressed by hand.',
  'Today that hand sets your type,',
  'drawn letter by letter for print.',
];
const WIN = (i) => 0.06 + i * 0.155; // scroll progress where a line resolves
const WIN_DUR = 0.12; // scroll span of one line's resolve
const RIPPLE = 0.055; // stagger across the words of a line
const WORD_DUR = 0.065; // scroll span of one word's resolve
const DOCKET = { x: 528, y: 540, w: 262, h: 62 };
const PRESS = '#211b13';
const SEAL = '#b3372a';
// ---------------------------------------------------------------------------------------------

// A single-stroke print hand: each letter is a few polyline strokes in a box
// whose baseline is y = 0, x-height -22, ascender -32, descender +13.
const GLYPHS = {
  a: { w: 20, s: [[[16, -22], [16, 0]], [[16, -17], [10, -22], [4, -18], [3, -11], [6, -4], [12, -3], [16, -6]]] },
  b: { w: 19, s: [[[3, -32], [3, 0]], [[3, -17], [9, -22], [15, -19], [16, -11], [14, -4], [9, -1], [3, -5]]] },
  c: { w: 19, s: [[[17, -16], [12, -21], [6, -20], [3, -13], [4, -6], [9, -1], [16, -4]]] },
  d: { w: 22, s: [[[19, -32], [19, 0]], [[19, -17], [13, -22], [7, -20], [4, -13], [6, -5], [12, -2], [19, -6]]] },
  e: { w: 20, s: [[[3, -11], [17, -11]], [[17, -11], [13, -20], [6, -21], [3, -14], [4, -6], [9, -1], [16, -3]]] },
  f: { w: 13, s: [[[13, -28], [8, -32], [5, -28], [5, 7], [8, 11]], [[0, -18], [11, -18]]] },
  g: { w: 20, s: [[[16, -17], [10, -22], [4, -18], [3, -10], [6, -3], [12, -2], [16, -6]], [[16, -6], [13, 7], [8, 13], [3, 9]]] },
  h: { w: 19, s: [[[3, -32], [3, 0]], [[3, -16], [8, -22], [14, -21], [16, -14], [16, 0]]] },
  i: { w: 8, s: [[[4, -22], [4, 0]], [[4, -28]]] },
  j: { w: 10, s: [[[8, -22], [8, 7], [5, 13], [1, 9]], [[8, -28]]] },
  k: { w: 18, s: [[[3, -32], [3, 0]], [[15, -22], [3, -8]], [[8, -13], [16, 0]]] },
  l: { w: 8, s: [[[3, -32], [3, 1], [6, 4]]] },
  m: { w: 27, s: [[[2, -22], [2, 0]], [[2, -17], [7, -22], [11, -20], [12, -13], [12, 0]], [[12, -17], [17, -22], [21, -20], [22, -13], [22, 0]]] },
  n: { w: 20, s: [[[2, -22], [2, 0]], [[2, -17], [8, -22], [13, -20], [15, -13], [15, 0]]] },
  o: { w: 20, s: [[[11, -22], [16, -19], [17, -11], [13, -3], [8, -2], [4, -7], [4, -14], [7, -20], [11, -22]]] },
  p: { w: 19, s: [[[3, -22], [3, 13]], [[3, -17], [9, -22], [14, -19], [15, -11], [12, -4], [7, -2], [3, -6]]] },
  q: { w: 21, s: [[[15, -22], [15, 13]], [[15, -17], [9, -22], [4, -19], [3, -11], [6, -4], [12, -2], [15, -6]]] },
  r: { w: 14, s: [[[3, -22], [3, 0]], [[3, -15], [8, -21], [15, -19]]] },
  s: { w: 15, s: [[[15, -18], [10, -22], [4, -19], [6, -13], [12, -10], [14, -5], [10, -1], [4, -4]]] },
  t: { w: 13, s: [[[5, -30], [5, 1], [9, 5], [13, 2]], [[0, -18], [12, -18]]] },
  u: { w: 18, s: [[[2, -22], [2, -4], [7, 1], [12, -2], [14, -9], [14, 0]]] },
  v: { w: 18, s: [[[2, -22], [10, 1], [17, -22]]] },
  w: { w: 27, s: [[[2, -22], [7, 1], [12, -13], [17, 1], [22, -22]]] },
  x: { w: 17, s: [[[3, -22], [16, 1]], [[16, -22], [3, 1]]] },
  y: { w: 18, s: [[[2, -22], [9, -1], [16, -22]], [[9, -1], [6, 11], [1, 8]]] },
  z: { w: 17, s: [[[3, -22], [16, -22], [3, 1], [16, 1]]] },
  W: { w: 30, s: [[[2, -32], [8, -8], [14, -30], [20, -8], [26, -32]]] },
  T: { w: 23, s: [[[2, -32], [21, -32]], [[11, -32], [11, 1]]] },
  ',': { w: 6, s: [[[2, 1], [0, 6]]] },
  '.': { w: 6, s: [[[2, 3]]] },
};

// Round each stroke into a dense point list so partial pen paths draw smoothly.
const SMOOTH = {};
for (const [ch, g] of Object.entries(GLYPHS)) {
  SMOOTH[ch] = g.s.map((pts) => {
    if (pts.length < 3) return pts.slice();
    const out = [pts[0]];
    let prev = pts[0];
    for (let i = 1; i < pts.length - 1; i++) {
      const A = [(prev[0] + pts[i][0]) / 2, (prev[1] + pts[i][1]) / 2];
      const B = [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2];
      out.push(A);
      for (const t of [0.25, 0.5, 0.75]) {
        out.push([
          (1 - t) * (1 - t) * A[0] + 2 * t * (1 - t) * pts[i][0] + t * t * B[0],
          (1 - t) * (1 - t) * A[1] + 2 * t * (1 - t) * pts[i][1] + t * t * B[1],
        ]);
      }
      prev = pts[i];
    }
    out.push([(pts[pts.length - 2][0] + pts[pts.length - 1][0]) / 2, (pts[pts.length - 2][1] + pts[pts.length - 1][1]) / 2]);
    out.push(pts[pts.length - 1]);
    return out;
  });
}

const frame = document.querySelector('[data-frame]');
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const countEl = document.querySelector('[data-count]');
const fillEl = document.querySelector('[data-fill]');

let u = 1;
let handLayout = null;
let typeLayout = null;
let p = 0;
let lastCount = -1;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const rndSeed = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function measureHand(word) {
  let w = 0;
  for (const ch of word) {
    const g = GLYPHS[ch];
    if (!g) continue;
    w += g.w + 2;
  }
  return Math.max(4, w - 2);
}

function buildLayout() {
  handLayout = LINES.map((line, li) => {
    const words = line.split(' ');
    const widths = words.map(measureHand);
    const total = widths.reduce((a, b) => a + b, 0) + 14 * (words.length - 1);
    const scale = Math.min(1, TEXT_W / total);
    let x = 0;
    const laid = words.map((word, wi) => {
      const o = { word, x: x * scale, w: widths[wi] * scale };
      x += widths[wi] + 14;
      return o;
    });
    return { words: laid, scale, base: BASE0 + li * LEAD };
  });
  ctx.font = `400 ${TYPE_PX}px "Lora Var"`;
  const space = ctx.measureText(' ').width;
  typeLayout = LINES.map((line, li) => {
    const words = line.split(' ');
    const widths = words.map((w) => ctx.measureText(w).width);
    const total = widths.reduce((a, b) => a + b, 0) + space * (words.length - 1);
    const scale = Math.min(1, TEXT_W / total);
    let x = 0;
    const laid = words.map((word, wi) => {
      const o = { word, x: x * scale, w: widths[wi] * scale };
      x += widths[wi] + space;
      return o;
    });
    return { words: laid, scale, base: BASE0 + li * LEAD };
  });
}

// Draw a stroke up to a fraction of its length, pen-path first.
function partialStroke(pts, f, scale) {
  if (f <= 0.02) return;
  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0][0], pts[0][1], 2.1 * scale, 0, Math.PI * 2);
    ctx.fillStyle = ctx.strokeStyle;
    ctx.fill();
    return;
  }
  let total = 0;
  const segs = [];
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    segs.push(l);
    total += l;
  }
  let target = total * f;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    if (segs[i - 1] <= target) {
      ctx.lineTo(pts[i][0], pts[i][1]);
      target -= segs[i - 1];
    } else {
      const t = target / segs[i - 1];
      ctx.lineTo(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t);
      break;
    }
  }
  ctx.stroke();
}

function drawHandWord(hl, hw, d, rnd) {
  const wob = rnd() * 4 - 2;
  const rot = (rnd() * 2 - 1) * 0.02;
  const inkA = 0.78 + rnd() * 0.14;
  if (d >= 1) return;
  ctx.save();
  ctx.translate(TEXT_X + hw.x, hl.base + wob + d * 7);
  ctx.transform(1, 0, -0.12, 1, 0, 0);
  ctx.rotate(rot);
  ctx.strokeStyle = `rgba(58,44,28,${(inkA * (1 - d)).toFixed(3)})`;
  ctx.lineWidth = HAND_W * hl.scale;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const f = 1 - d;
  let lx = 0;
  for (const ch of hw.word) {
    const strokes = SMOOTH[ch];
    if (!strokes) {
      lx += 6;
      continue;
    }
    ctx.save();
    ctx.translate(lx, 0);
    strokes.forEach((pts) => partialStroke(pts, f, hl.scale));
    ctx.restore();
    lx += GLYPHS[ch].w + 2;
  }
  ctx.restore();
}

function drawTypeWord(tl, wi, d) {
  if (d <= 0.01) return;
  const a = Math.pow(d, 1.6);
  const y = tl.base + (1 - d) * 9;
  ctx.font = `400 ${TYPE_PX * tl.scale}px "Lora Var"`;
  ctx.fillStyle = `rgba(255,255,255,${(0.55 * a).toFixed(3)})`;
  ctx.fillText(tl.words[wi].word, TEXT_X + tl.words[wi].x, y + 1.4);
  ctx.fillStyle = `rgba(33,27,19,${a.toFixed(3)})`;
  ctx.fillText(tl.words[wi].word, TEXT_X + tl.words[wi].x, y);
}

function drawPin(x, y) {
  ctx.fillStyle = 'rgba(70,56,34,0.3)';
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 6, 10, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, 8.5, 0, Math.PI * 2);
  ctx.fillStyle = SEAL;
  ctx.fill();
  ctx.strokeStyle = '#7c2016';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x - 2.5, y - 2.5, 2.6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,235,220,0.85)';
  ctx.fill();
}

function drawDocket(prog) {
  const ddo = smooth(0.84, 0.94, prog);
  if (ddo <= 0.01) return;
  const { w, h } = DOCKET;
  ctx.save();
  ctx.translate(DOCKET.x + w / 2, DOCKET.y + h / 2);
  ctx.rotate(-0.055);
  const s = 1.14 - 0.14 * ddo;
  ctx.scale(s, s);
  ctx.globalAlpha = ddo * 0.94;
  ctx.strokeStyle = PRESS;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 4);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 5, -h / 2 + 5, w - 10, h - 10, 3);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-w / 2 + 26, 0, 9, 0, Math.PI * 2);
  ctx.fillStyle = SEAL;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-w / 2 + 26, 0, 5.5, 0, Math.PI * 2);
  ctx.strokeStyle = '#f8f3e3';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = PRESS;
  ctx.textAlign = 'left';
  ctx.font = '700 13px "Inter Var"';
  ctx.letterSpacing = '1.5px';
  ctx.fillText('ALDER & CO. TYPE WORKS', -w / 2 + 44, -6);
  ctx.font = '600 11px "Inter Var"';
  ctx.letterSpacing = '1px';
  ctx.fillText('SET IN LORA · PROOF No. 4', -w / 2 + 44, 12);
  ctx.letterSpacing = '0px';
  ctx.restore();
}

function render(prog) {
  // Desk.
  const bg = ctx.createRadialGradient(640, 300, 160, 640, 380, 940);
  bg.addColorStop(0, '#ede5d1');
  bg.addColorStop(1, '#dfd4bb');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1280, 720);

  // Pinned card.
  ctx.fillStyle = 'rgba(70,56,34,0.22)';
  ctx.beginPath();
  ctx.roundRect(CARD.x + 10, CARD.y + 16, CARD.w, CARD.h, 6);
  ctx.fill();
  ctx.fillStyle = '#f8f3e3';
  ctx.beginPath();
  ctx.roundRect(CARD.x, CARD.y, CARD.w, CARD.h, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(96,80,52,0.3)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  drawPin(CARD.x + 30, CARD.y + 30);
  drawPin(CARD.x + CARD.w - 30, CARD.y + 30);

  // The five lines, each resolving from ink to type.
  LINES.forEach((lineStr, li) => {
    const local = (prog - WIN(li)) / WIN_DUR;
    const hl = handLayout[li];
    const tl = typeLayout[li];
    const rnd = rndSeed(li * 97 + 13);
    hl.words.forEach((hw, wi) => {
      const ws = (wi / hl.words.length) * RIPPLE;
      const d = local <= 0 ? 0 : clamp((local - ws) / WORD_DUR, 0, 1);
      drawHandWord(hl, hw, d, rnd);
      drawTypeWord(tl, wi, d);
    });
  });

  drawDocket(prog);
}

let lastP = -1;
function tick() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  p = max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
  if (Math.abs(p - lastP) > 0.0004) {
    lastP = p;
    render(p);
  }
  const count = LINES.filter((_, i) => p >= WIN(i) + WIN_DUR).length;
  if (count !== lastCount) {
    lastCount = count;
    countEl.textContent = `${count} / 5`;
    fillEl.style.width = `${(count / LINES.length) * 100}%`;
  }
  requestAnimationFrame(tick);
}

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  u = Math.min(w / DESIGN_W, h / DESIGN_H);
  frame.style.transform = `scale(${u})`;
  frame.style.left = `${(w - DESIGN_W * u) / 2}px`;
  frame.style.top = `${(h - DESIGN_H * u) / 2}px`;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.max(2, Math.round(DESIGN_W * u * dpr));
  canvas.height = Math.max(2, Math.round(DESIGN_H * u * dpr));
  ctx.setTransform(dpr * u, 0, 0, dpr * u, 0, 0);
  buildLayout();
  render(p);
}
window.addEventListener('resize', resize);

buildLayout();
resize();
let started = false;
const start = () => {
  if (started) return;
  started = true;
  buildLayout();
  render(p);
};
document.fonts.ready.then(start);
requestAnimationFrame(tick);
