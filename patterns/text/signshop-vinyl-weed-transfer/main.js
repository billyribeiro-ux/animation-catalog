/**
 * Sign-shop bench, scroll-scrubbed. A knife plotter scores the word OPEN into signal-red
 * vinyl, the weed peels away into curls, transfer tape lifts the word off its backing, and
 * a felt squeegee presses it onto the glass pane, chasing the air bubbles out. The whole
 * bench is one canvas redrawn as a pure function of scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'OPEN';
const SCORE_END = 0.26; // progress where the plotter lifts off
const KNIFE_LEAD = 0.15; // share of the word already scored at progress 0
const WEED_T0 = 0.27; // progress the first weed strip starts peeling
const WEED_STEP = 0.014; // stagger between strips
const WEED_LEN = 0.08; // length of one strip's peel
const TAPE_DROP = [0.46, 0.53]; // tape slides down over the word
const TRAVEL = [0.58, 0.66]; // tape carries the word to the glass
const GLASS_SCALE = 1.3; // the word is set larger on the glass than on the vinyl
const SWEEP = [0.68, 0.8]; // squeegee pass, left to right
const TAPE_PEEL = [0.82, 0.88]; // transfer tape lifts away
const WORD_FONT = '800 {size}px "Mona Sans Var", sans-serif';
// ---------------------------------------------------------------------------------------------

const stageEl = document.querySelector('[data-stage]');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const statusEl = document.querySelector('[data-status]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const STAGE_NAMES = [
  [0.27, 'WEED'],
  [0.46, 'TAPE'],
  [0.58, 'APPLY'],
  [0.88, 'DONE'],
];

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const seg = (p, a, b) => clamp01((p - a) / (b - a));
const easeInOut = (t) => t * t * (3 - 2 * t);
const easeOut = (t) => 1 - (1 - t) * (1 - t);
const easeIn = (t) => t * t;
const lerp = (a, b, t) => a + (b - a) * t;

// deterministic air bubbles trapped under the film
const bubbles = [];
{
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 12; i++) {
    bubbles.push({ rx: (rnd() - 0.5) * 0.84, ry: (rnd() - 0.5) * 0.6, r: 4 + rnd() * 5 });
  }
}

let W = 1;
let H = 1;
let geo = null;
let progress = 0;
let drawnAt = -1;

function layout() {
  W = Math.max(1, stageEl.clientWidth);
  H = Math.max(1, stageEl.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const fs = Math.min(H * 0.145, W * 0.115);
  ctx.font = WORD_FONT.replace('{size}', String(Math.round(fs)));
  const whole = ctx.measureText(WORD);
  const letters = [...WORD].map((c) => ctx.measureText(c).width);
  const sp = fs * 0.14;
  const wordW = letters.reduce((a, b) => a + b, 0) + sp * (letters.length - 1);
  const ascent = whole.actualBoundingBoxAscent || fs * 0.72;
  const descent = whole.actualBoundingBoxDescent || fs * 0.02;
  const sheet = { x: W * 0.1, y: H * 0.265, w: W * 0.8, h: H * 0.235 };
  const bed = { x: W * 0.06, y: H * 0.225, w: W * 0.88, h: H * 0.285 };
  const glass = { x: W * 0.06, y: H * 0.6, w: W * 0.88, h: H * 0.33 };
  const word = { cx: sheet.x + sheet.w * 0.5, cy: sheet.y + sheet.h * 0.55 };
  const glassWord = { cx: glass.x + glass.w * 0.42, cy: glass.y + glass.h * 0.55 };
  const wordL = word.cx - wordW / 2 - fs * 0.08;
  const wordR = word.cx + wordW / 2 + fs * 0.08;
  const wordT = word.cy - ascent - fs * 0.06;
  const wordB = word.cy + descent + fs * 0.06;
  const strips = [];
  strips.push({ x: sheet.x, y: sheet.y, w: sheet.w, h: Math.max(6, wordT - sheet.y) });
  let lx = word.cx - wordW / 2;
  for (let i = 0; i < letters.length - 1; i++) {
    const gx = lx + letters[i];
    strips.push({ x: gx, y: wordT, w: sp, h: wordB - wordT });
    lx = gx + sp;
  }
  strips.push({ x: sheet.x, y: wordT, w: Math.max(6, wordL - sheet.x), h: wordB - wordT });
  strips.push({ x: wordR, y: wordT, w: Math.max(6, sheet.x + sheet.w - wordR), h: wordB - wordT });
  strips.push({ x: sheet.x, y: wordB, w: sheet.w, h: Math.max(6, sheet.y + sheet.h - wordB) });
  // weed cells: the scored waste around each letter, padded to the cut lines at the word's ends
  const cells = [];
  const pad = fs * 0.08;
  let cx0 = wordL;
  for (let i = 0; i < letters.length; i++) {
    const cw = letters[i] + (i === 0 ? pad : 0) + (i === letters.length - 1 ? pad : 0);
    cells.push({ x: cx0, y: wordT, w: cw, h: wordB - wordT });
    cx0 += cw + (i < letters.length - 1 ? sp : 0);
  }
  geo = { fs, letters, sp, wordW, ascent, descent, sheet, bed, glass, word, glassWord, strips, cells };
}

function drawGlass() {
  const g = geo.glass;
  ctx.save();
  ctx.fillStyle = '#d5e1e4';
  ctx.beginPath();
  ctx.roundRect(g.x, g.y, g.w, g.h, 10);
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.beginPath();
  ctx.moveTo(g.x + g.w * 0.2, g.y - 20);
  ctx.lineTo(g.x + g.w * 0.35, g.y - 20);
  ctx.lineTo(g.x + g.w * 0.23, g.y + g.h + 20);
  ctx.lineTo(g.x + g.w * 0.08, g.y + g.h + 20);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.beginPath();
  ctx.moveTo(g.x + g.w * 0.55, g.y - 20);
  ctx.lineTo(g.x + g.w * 0.63, g.y - 20);
  ctx.lineTo(g.x + g.w * 0.51, g.y + g.h + 20);
  ctx.lineTo(g.x + g.w * 0.43, g.y + g.h + 20);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#161b21';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(g.x + 2, g.y + 2, g.w - 4, g.h - 4, 8);
  ctx.stroke();
}

function drawBed() {
  const b = geo.bed;
  ctx.fillStyle = '#14171b';
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, 10);
  ctx.clip();
  ctx.beginPath();
  for (let gx = b.x + 44; gx < b.x + b.w; gx += 44) {
    ctx.moveTo(gx, b.y + 6);
    ctx.lineTo(gx, b.y + b.h - 6);
  }
  for (let gy = b.y + 44; gy < b.y + b.h; gy += 44) {
    ctx.moveTo(b.x + 6, gy);
    ctx.lineTo(b.x + b.w - 6, gy);
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.font = '600 10px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('PLOTTER BED 01 — CUT AREA', b.x + 14, b.y + 18);
}

function drawStrips(p) {
  // weeding: the scored waste lifts off the red vinyl face, revealing the pale liner below
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(geo.sheet.x, geo.sheet.y, geo.sheet.w, geo.sheet.h, 6);
  ctx.clip();
  ctx.fillStyle = '#e9e0c9';
  geo.strips.forEach((s, i) => {
    const t = easeInOut(seg(p, WEED_T0 + i * WEED_STEP, WEED_T0 + i * WEED_STEP + WEED_LEN));
    const peeled = s.h * t;
    // grown a hair so abutting liner reveals seal each other's anti-aliased edge
    if (peeled > 1.5) ctx.fillRect(s.x - 0.6, s.y + s.h - peeled - 0.6, s.w + 1.2, peeled + 1.2);
  });
  const cellT = easeInOut(seg(p, WEED_T0, WEED_T0 + 0.065)); // the cells around the letters weed first
  geo.cells.forEach((c) => {
    const peeled = c.h * cellT;
    if (peeled > 1.5) ctx.fillRect(c.x - 0.6, c.y + c.h - peeled - 0.6, c.w + 1.2, peeled + 1.2);
  });
  ctx.restore();
  geo.strips.forEach((s, i) => {
    const t = easeInOut(seg(p, WEED_T0 + i * WEED_STEP, WEED_T0 + i * WEED_STEP + WEED_LEN));
    if (t > 0.2) {
      // the peeled weed rests as a rolled tube along the sheet's top edge
      const tw = Math.min(Math.max(s.w * 0.7, 14), 46);
      const th = 9;
      ctx.fillStyle = '#962015';
      ctx.beginPath();
      ctx.roundRect(s.x + s.w / 2 - tw / 2, geo.sheet.y - th - 4, tw, th, 4.5);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.fillRect(s.x + s.w / 2 - tw / 2 + 3, geo.sheet.y - th - 2, tw - 6, 2);
    }
  });
}

function drawWord(cx, cy, scale, style, reveal) {
  const { letters, sp, wordW, ascent, descent, fs } = geo;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.font = WORD_FONT.replace('{size}', String(Math.round(fs)));
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const chars = [...WORD];
  let x = -wordW / 2;
  const local = reveal !== undefined ? -wordW / 2 + reveal * wordW : wordW / 2 + 1;
  for (let i = 0; i < letters.length; i++) {
    const lw = letters[i];
    const lx = x;
    x += lw + sp;
    const fully = local >= lx + lw;
    const partly = local > lx;
    ctx.save();
    if (fully || partly) {
      if (!fully) {
        ctx.beginPath();
        ctx.rect(lx - 1, -ascent - fs * 0.2, local - lx + 1, ascent + descent + fs * 0.4);
        ctx.clip();
      }
      ctx.fillStyle = style.fill;
      ctx.fillText(chars[i], lx, 0);
      if (style.stroke) {
        ctx.strokeStyle = style.stroke;
        ctx.lineWidth = style.lw;
        ctx.strokeText(chars[i], lx, 0);
      }
    } else if (style.guides) {
      ctx.strokeStyle = 'rgba(40, 8, 4, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 7]);
      ctx.strokeText(chars[i], lx, 0);
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawTape(cx, cy, scale, alpha, lift) {
  if (alpha <= 0.01) return;
  const { wordW, ascent, descent, fs } = geo;
  const w = wordW + fs * 0.9;
  const h = ascent + descent + fs * 0.7;
  ctx.save();
  ctx.translate(cx, cy - lift);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 8);
  ctx.fillStyle = 'rgba(253, 253, 255, 0.34)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.clip();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.lineWidth = 10;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(-w / 2 + w * (0.3 + i * 0.3), -h / 2 - 20);
    ctx.lineTo(-w / 2 + w * (0.48 + i * 0.3), h / 2 + 20);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTapeRoll(p) {
  const alpha = 1 - seg(p, TAPE_DROP[0] - 0.02, TAPE_DROP[0] + 0.02);
  if (alpha <= 0.01) return;
  const s = geo.sheet;
  const cx = s.x + s.w - 46;
  const cy = s.y + s.h * 0.5;
  ctx.save();
  ctx.globalAlpha = alpha * 0.9;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.beginPath();
  ctx.arc(cx, cy, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlotter(p, reveal) {
  const fade = 1 - seg(p, SCORE_END + 0.02, SCORE_END + 0.08);
  if (fade <= 0.01) return;
  const b = geo.bed;
  const railY = geo.sheet.y - 16;
  const knifeX = geo.word.cx - geo.wordW / 2 + reveal * geo.wordW;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(b.x + 8, railY);
  ctx.lineTo(b.x + b.w - 8, railY);
  ctx.stroke();
  ctx.fillStyle = '#3a444f';
  ctx.beginPath();
  ctx.roundRect(knifeX - 15, railY - 10, 30, 20, 5);
  ctx.fill();
  ctx.fillStyle = '#ff6a3d';
  ctx.beginPath();
  ctx.arc(knifeX, railY, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(knifeX, railY + 10);
  ctx.lineTo(knifeX, geo.sheet.y + 4);
  ctx.stroke();
  ctx.restore();
}

function squeegeeState(p) {
  const g = geo.glass;
  const gw = geo.glassWord;
  const half = (geo.wordW * GLASS_SCALE) / 2;
  const x0 = gw.cx - half - geo.fs * 0.4;
  const x1 = gw.cx + half + geo.fs * 0.4;
  const park1 = { x: g.x + g.w * 0.1, y: g.y + g.h * 0.86, a: -0.18 };
  const park2 = { x: g.x + g.w - geo.fs * 0.7, y: g.y + g.h * 0.8, a: -0.34 };
  if (p < 0.62) return { ...park1 };
  if (p < 0.66) {
    const t = easeInOut(seg(p, 0.62, 0.66));
    return { x: lerp(park1.x, x0, t), y: lerp(park1.y, gw.cy, t), a: lerp(park1.a, 0, t) };
  }
  if (p < SWEEP[1]) {
    const t = seg(p, SWEEP[0], SWEEP[1]);
    return { x: lerp(x0, x1, t), y: gw.cy, a: 0 };
  }
  if (p < 0.86) {
    const t = easeInOut(seg(p, SWEEP[1], 0.86));
    return { x: lerp(x1, park2.x, t), y: lerp(gw.cy, park2.y, t), a: lerp(0, park2.a, t) };
  }
  return { ...park2 };
}

function drawSqueegee(p) {
  const s = squeegeeState(p);
  const bw = geo.fs * 1.15;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.a);
  ctx.fillStyle = '#2e3742';
  ctx.beginPath();
  ctx.roundRect(-bw / 2, 0, bw, 10, 3);
  ctx.fill();
  ctx.fillStyle = '#4a5563';
  ctx.beginPath();
  ctx.roundRect(-bw / 2, -12, bw, 14, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillRect(-bw / 2 + 4, -10, bw - 8, 3);
  ctx.fillStyle = '#8a6440';
  ctx.beginPath();
  ctx.roundRect(-11, -78, 22, 64, 8);
  ctx.fill();
  ctx.fillStyle = '#333b45';
  ctx.beginPath();
  ctx.roundRect(-13, -86, 26, 14, 6);
  ctx.fill();
  ctx.restore();
}

function drawBubbles(p) {
  if (p < TRAVEL[1] + 0.01) return;
  const gw = geo.glassWord;
  const half = (geo.wordW * GLASS_SCALE) / 2;
  const x0 = gw.cx - half - geo.fs * 0.4;
  const x1 = gw.cx + half + geo.fs * 0.4;
  ctx.save();
  bubbles.forEach((b) => {
    const bx = gw.cx + b.rx * geo.wordW * GLASS_SCALE;
    const by = gw.cy + b.ry * (geo.ascent + geo.descent) * GLASS_SCALE;
    const popT = SWEEP[0] + ((bx - x0) / (x1 - x0)) * (SWEEP[1] - SWEEP[0]);
    if (p < popT) {
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(bx, by, b.r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fill();
    } else if (p < popT + 0.02) {
      const q = (p - popT) / 0.02;
      ctx.globalAlpha = 0.8 * (1 - q);
      ctx.beginPath();
      ctx.ellipse(bx, by, b.r * (1 + q * 0.8), b.r * Math.max(0.15, 1 - q), 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  });
  ctx.restore();
}

function draw(p) {
  if (!geo) return;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#262b31';
  ctx.fillRect(0, 0, W, H);
  const vg = ctx.createRadialGradient(W / 2, H * 0.42, H * 0.2, W / 2, H * 0.5, H * 0.95);
  vg.addColorStop(0, 'rgba(12, 14, 17, 0)');
  vg.addColorStop(1, 'rgba(12, 14, 17, 0.55)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);

  drawGlass();
  drawBed();

  const s = geo.sheet;
  ctx.fillStyle = '#e9e0c9';
  ctx.beginPath();
  ctx.roundRect(s.x, s.y, s.w, s.h, 6);
  ctx.fill();
  ctx.fillStyle = '#cf3a2a'; // the signal-red vinyl face; liner shows only where weed is pulled
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 40, 20, 0.3)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // hairline score seams tracing the cut through each letter and the waste around it
  const seamWaste = 1 - seg(p, WEED_T0 - 0.02, WEED_T0 + 0.04);
  if (seamWaste > 0.02) {
    ctx.save();
    ctx.globalAlpha = 0.7 * seamWaste;
    ctx.strokeStyle = '#5d0f06';
    ctx.lineWidth = 1;
    geo.strips.forEach((r) => ctx.strokeRect(r.x, r.y, r.w, r.h));
    geo.cells.forEach((c) => ctx.strokeRect(c.x, c.y, c.w, c.h));
    ctx.restore();
  }

  drawStrips(p);
  drawTapeRoll(p);

  const e = easeInOut(seg(p, TRAVEL[0], TRAVEL[1]));
  const cx = lerp(geo.word.cx, geo.glassWord.cx, e);
  const cy = lerp(geo.word.cy, geo.glassWord.cy, e);
  const sc = lerp(1, GLASS_SCALE, e);
  const reveal = KNIFE_LEAD + (1 - KNIFE_LEAD) * easeInOut(seg(p, 0, SCORE_END));
  const seamA = 1 - seg(p, SCORE_END, SCORE_END + 0.06);
  let style;
  if (p < TAPE_DROP[0]) {
    // solid vinyl pieces; while the knife runs, a hairline seam traces each scored letter
    style = {
      fill: '#cf3a2a',
      stroke: seamA > 0.02 ? `rgba(93, 15, 6, ${(0.85 * seamA).toFixed(3)})` : null,
      lw: 1.5,
      guides: p < SCORE_END + 0.06,
    };
  } else if (e < 1) {
    style = { fill: '#cf3a2a', stroke: 'rgba(70, 10, 4, 0.35)', lw: 2 };
  } else {
    style = { fill: '#d03424', stroke: 'rgba(255, 255, 255, 0.18)', lw: 2 };
  }
  drawWord(cx, cy, sc, style, reveal);

  const dropT = easeOut(seg(p, TAPE_DROP[0], TAPE_DROP[1]));
  const peelT = seg(p, TAPE_PEEL[0], TAPE_PEEL[1]);
  const tapeAlpha = seg(p, TAPE_DROP[0], TAPE_DROP[0] + 0.05) * (1 - peelT);
  if (tapeAlpha > 0.01) {
    const tx = e > 0 ? cx : geo.word.cx;
    const ty = e > 0 ? cy : lerp(geo.word.cy - geo.fs * 1.7, geo.word.cy, dropT);
    drawTape(tx, ty, sc, tapeAlpha, easeIn(peelT) * geo.fs * 1.2);
  }

  drawPlotter(p, reveal);
  drawBubbles(p);
  drawSqueegee(p);

  ctx.fillStyle = 'rgba(20, 30, 36, 0.4)';
  ctx.font = '600 10px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('FLOAT GLASS — 8 MM — BAY 3', geo.glass.x + geo.glass.w - 14, geo.glass.y + geo.glass.h - 12);
}

function render() {
  draw(progress);
  drawnAt = progress;
}

function frame() {
  if (progress !== drawnAt) render();
  requestAnimationFrame(frame);
}

layout();
render();
requestAnimationFrame(frame);

new ResizeObserver(() => {
  layout();
  render();
}).observe(stageEl);

document.fonts.load('800 100px "Mona Sans Var"').then(() => {
  layout();
  render();
});

gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: 0.6,
    onUpdate(self) {
      progress = self.progress;
      let name = 'CUT';
      for (const [threshold, label] of STAGE_NAMES) {
        if (progress >= threshold) name = label;
      }
      if (statusEl.textContent !== name) statusEl.textContent = name;
      statusEl.classList.toggle('done', name === 'DONE');
      render();
    },
  },
});
