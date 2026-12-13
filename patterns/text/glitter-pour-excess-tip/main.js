/**
 * Glitter pour. A word is written in wet glue on an ivory card, buried under a poured
 * cascade of glitter, then the card tips so every loose fleck slides off and only the
 * glued word remains, crystalline, with the shed glitter heaped beside the card. Scroll
 * scrubs the craft; every frame is a pure function of progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 420;    // scroll range of the page, in viewport heights (matches .track)
const WORD = 'shine';    // the glue-written word
const POUR_START = 0.1;  // progress where the glitter stream starts
const POUR_END = 0.62;   // progress where the stream stops
const TIP_START = 0.62;  // progress where the card begins to tip
const TIP_END = 0.92;    // progress where the card reaches its tipped rest
const TIP_DEG = 5;       // degrees the card ends up tipped
const TIP_SETTLE = 12;   // px the card settles down as it reaches its tipped rest
const FALL_DUR = 0.055;  // progress a fleck takes to fall from the lip to the card
// ---------------------------------------------------------------------------------------------

const PALETTE = ['#e9b94e', '#f6e0a2', '#c9862a', '#a8641e', '#fff3d6'];
const pick = (r) => (r < 0.3 ? 0 : r < 0.52 ? 1 : r < 0.72 ? 2 : r < 0.86 ? 3 : 4);

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const chipLabel = document.querySelector('[data-chip-label]');
const chipValue = document.querySelector('[data-chip-value]');
const chipBar = document.querySelector('[data-chip-bar]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const state = { p: 0 };
let W = 1;
let H = 1;
let table = null;
let cardTex = null;
let glue = null;
let glueBox = null;
let glueFont = 100;
let cw = 0;
let chh = 0;
let cx = 0;
let cy = 0;
let wordW = 0;
let letters = [];
let excess = [];
let fallers = [];
let pile = [];

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ramp = (p, a, b) => clamp01((p - a) / (b - a));
const smooth = (t) => t * t * (3 - 2 * t);
let seed = 91;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function buildTable() {
  table = document.createElement('canvas');
  table.width = canvas.width;
  table.height = canvas.height;
  const s = table.getContext('2d');
  s.setTransform(DPR, 0, 0, DPR, 0, 0);
  s.fillStyle = '#1a1920';
  s.fillRect(0, 0, W, H);
  seed = 55;
  for (let i = 0; i < 500; i++) {
    s.fillStyle = rnd() > 0.5 ? 'rgba(255,250,240,0.03)' : 'rgba(0,0,0,0.28)';
    s.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 1.6, 1 + rnd() * 1.2);
  }
  const g = s.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.3, W / 2, H * 0.5, Math.max(W, H) * 0.72);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.5)');
  s.fillStyle = g;
  s.fillRect(0, 0, W, H);
}

function buildCard() {
  cardTex = document.createElement('canvas');
  cardTex.width = Math.round(cw * DPR);
  cardTex.height = Math.round(chh * DPR);
  const s = cardTex.getContext('2d');
  s.setTransform(DPR, 0, 0, DPR, 0, 0);
  s.fillStyle = '#f2ead9';
  s.fillRect(0, 0, cw, chh);
  seed = 77;
  for (let i = 0; i < 600; i++) {
    s.fillStyle = rnd() > 0.5 ? 'rgba(255,252,244,0.5)' : 'rgba(150,132,104,0.1)';
    s.fillRect(rnd() * cw, rnd() * chh, 1 + rnd() * 1.6, 1 + rnd() * 1.2);
  }
  s.strokeStyle = 'rgba(120,100,72,0.25)';
  s.lineWidth = 2;
  s.beginPath();
  s.roundRect(1, 1, cw - 2, chh - 2, 15);
  s.stroke();
}

// The wet glue word: a soft pale stroke with a shaded under-edge and a wet highlight.
function buildGlue() {
  const gw = Math.ceil(wordW) + 16;
  const gh = Math.ceil(glueFont * 1.3);
  glue = document.createElement('canvas');
  glue.width = Math.round(gw * DPR);
  glue.height = Math.round(gh * DPR);
  const g = glue.getContext('2d');
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.font = `600 ${Math.round(glueFont)}px "Lora Var", serif`;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  const bx = gw / 2;
  const by = glueFont * 0.98;
  g.fillStyle = 'rgba(206,200,188,0.95)';
  g.fillText(WORD, bx, by);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = 'rgba(120,108,92,0.5)';
  g.fillText(WORD, bx + 2.5, by + 3);
  g.fillStyle = 'rgba(255,255,252,0.65)';
  g.fillText(WORD, bx - 2, by - 2.5);
  g.globalCompositeOperation = 'source-over';
  glueBox = { w: gw, h: gh, bx, by };
}

// Sample the glue stroke for glitter anchor points, and seed the loose flecks.
function sample() {
  const off = document.createElement('canvas');
  off.width = glueBox.w;
  off.height = glueBox.h;
  const o = off.getContext('2d');
  o.font = `600 ${Math.round(glueFont)}px "Lora Var", serif`;
  o.textAlign = 'center';
  o.textBaseline = 'alphabetic';
  o.fillStyle = '#fff';
  o.fillText(WORD, glueBox.bx, glueBox.by);
  const data = o.getImageData(0, 0, glueBox.w, glueBox.h).data;
  const area = wordW * glueFont * 0.38;
  const stride = Math.max(4, Math.ceil(Math.sqrt(area / 4200)));
  seed = 91;
  letters = [];
  for (let y = 0; y < glueBox.h; y += stride) {
    for (let x = 0; x < glueBox.w; x += stride) {
      if (data[(y * glueBox.w + x) * 4 + 3] > 140) {
        const t = 0.18 + rnd() * 0.3;
        letters.push({
          lx: x - glueBox.bx,
          ly: chh * 0.04 + (y - glueBox.by),
          t,
          c: PALETTE[pick(rnd())],
          s: 2.2 + rnd() * 2,
        });
      }
    }
  }
  excess = [];
  for (let i = 0; i < 4800; i++) {
    excess.push({
      lx: (rnd() - 0.5) * (cw - 36),
      ly: (rnd() - 0.5) * (chh - 36),
      t: 0.15 + rnd() * 0.42,
      delay: rnd() * 0.22,
      c: PALETTE[pick(rnd())],
      s: 2.4 + rnd() * 2.8,
    });
  }
  fallers = [];
  letters.forEach((f) => fallers.push({ lx: f.lx, ly: f.ly, spawn: f.t - FALL_DUR, c: f.c, jit: rnd() * 16 }));
  excess.forEach((f) => fallers.push({ lx: f.lx, ly: f.ly, spawn: f.t - FALL_DUR, c: f.c, jit: rnd() * 16 }));
  seed = 133;
  pile = [];
  for (let i = 0; i < 320; i++) {
    pile.push({
      x: cx + cw * 0.42 + (rnd() + rnd() + rnd() - 1.5) * W * 0.09,
      y: cy + chh * 0.52 + (rnd() + rnd() + rnd() - 1.5) * H * 0.04,
      c: PALETTE[pick(rnd())],
      s: 2 + rnd() * 2.4,
    });
  }
}

function layout() {
  W = Math.max(1, window.innerWidth);
  H = Math.max(1, window.innerHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildTable();
  cw = Math.round(W * 0.72);
  chh = Math.round(H * 0.58);
  cx = Math.round(W / 2);
  cy = Math.round(H * 0.6);
  glueFont = Math.min(cw * 0.28, chh * 0.56);
  ctx.font = `600 ${Math.round(glueFont)}px "Lora Var", serif`;
  wordW = ctx.measureText(WORD).width;
  buildCard();
  buildGlue();
  sample();
}

function drawPile(p, tipT) {
  const n = Math.floor(pile.length * clamp01((tipT - 0.3) / 0.6));
  for (let i = 0; i < n; i++) {
    const f = pile[i];
    ctx.fillStyle = f.c;
    ctx.fillRect(f.x, f.y, f.s, f.s);
  }
  if (n > 0) {
    const a = ramp(p, 0.8, 0.95) * 0.9;
    ctx.strokeStyle = `rgba(255,252,238,${a.toFixed(3)})`;
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 5; i++) {
      const f = pile[Math.floor((i * pile.length) / 5)];
      const r = 4 + (i % 3) * 2;
      ctx.beginPath();
      ctx.moveTo(f.x - r, f.y);
      ctx.lineTo(f.x + r, f.y);
      ctx.moveTo(f.x, f.y - r);
      ctx.lineTo(f.x, f.y + r);
      ctx.stroke();
    }
  }
}

// The pour emerges at the card's top edge (never above it, so the copy stays clear)
// and cascades down the card face to each fleck's landing point.
function drawStream(p) {
  const lip = cy - chh / 2 - 4;
  for (let i = 0; i < fallers.length; i++) {
    const f = fallers[i];
    const fp = (p - f.spawn) / FALL_DUR;
    if (fp <= 0 || fp >= 1) continue;
    const k = fp * fp * 0.65 + fp * 0.35;
    const y0 = lip + f.jit;
    const y = y0 + (cy + f.ly - y0) * k;
    const sx = cx + Math.sin(f.spawn * 640 + f.lx * 0.11) * W * 0.035 + f.lx * 0.12;
    const x = sx + (cx + f.lx - sx) * k;
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = f.c;
    ctx.fillRect(x - 1, y - 1, 3, 3);
    ctx.globalAlpha = 0.4;
    ctx.fillRect(x - 1, y - 13, 3, 12);
  }
  ctx.globalAlpha = 1;
}

function draw() {
  const p = state.p;
  ctx.drawImage(table, 0, 0, W, H);
  if (!glueBox) return;
  const tipT = smooth(ramp(p, TIP_START, TIP_END));
  const theta = ((TIP_DEG * Math.PI) / 180) * tipT;

  ctx.save();
  ctx.translate(cx, cy + tipT * TIP_SETTLE);
  ctx.rotate(theta);
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.roundRect(-cw / 2 + 12, -chh / 2 + 18, cw, chh, 16);
  ctx.fill();
  ctx.drawImage(cardTex, -cw / 2, -chh / 2, cw, chh);
  ctx.font = `600 ${Math.round(glueFont)}px "Lora Var", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  // The glue layer carries its own shaded under-edge and highlight; no extra fillText
  // shadow here, or the word reads doubled.
  ctx.drawImage(glue, -glueBox.w / 2, chh * 0.04 - glueBox.by, glueBox.w, glueBox.h);

  // glued letter glitter, appearing as the pour lands, staying through the tip
  letters.forEach((f) => {
    if (p < f.t) return;
    ctx.fillStyle = f.c;
    ctx.fillRect(f.lx, f.ly, f.s, f.s);
  });
  // loose glitter, still on the card until the tip sheds it toward the lower edge
  const halfW = cw / 2 - 3;
  const halfH = chh / 2 - 3;
  excess.forEach((f) => {
    if (p < f.t) return;
    const sp = Math.max(0, Math.min(1, (tipT - f.delay * 0.4) / 0.6));
    const x = f.lx + sp * sp * 0.94 * cw * 1.1;
    const y = f.ly + sp * sp * 0.34 * cw * 1.1;
    if (x < -halfW || x > halfW || y < -halfH || y > halfH) return;
    ctx.fillStyle = f.c;
    ctx.fillRect(x, y, f.s, f.s);
  });
  // crystalline glints on the finished word
  if (letters.length) {
    const glint = 0.16 + 0.84 * ramp(p, 0.86, 0.98);
    ctx.strokeStyle = `rgba(255,252,238,${glint.toFixed(3)})`;
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 14; i++) {
      const f = letters[Math.floor((i * letters.length) / 14)];
      const r = 6 + (i % 3) * 3;
      ctx.beginPath();
      ctx.moveTo(f.lx - r, f.ly);
      ctx.lineTo(f.lx + r, f.ly);
      ctx.moveTo(f.lx, f.ly - r);
      ctx.lineTo(f.lx, f.ly + r);
      ctx.stroke();
    }
  }
  ctx.restore();

  drawPile(p, tipT);
  drawStream(p);
}

function updateChip(p) {
  let label = 'Glue down';
  if (p >= TIP_END) label = 'Done';
  else if (p >= TIP_START) label = 'Tipping';
  else if (p >= POUR_START) label = 'Pouring';
  chipLabel.textContent = label;
  chipValue.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
  chipBar.style.transform = `scaleX(${p})`;
}

ScrollTrigger.create({
  trigger: '.track',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    state.p = self.progress;
    updateChip(self.progress);
  },
});

function frame() {
  draw();
  requestAnimationFrame(frame);
}

layout();
updateChip(state.p);
requestAnimationFrame(frame);
document.fonts.load('600 80px "Lora Var"').then(layout);
window.addEventListener('resize', layout);
