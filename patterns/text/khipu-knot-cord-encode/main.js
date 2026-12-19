/**
 * Khipu knot cord encode. Five pendant cords hang from a main cord on a dark wall; each
 * cord's knot cinches tight at its letter's number on an A-to-Z count, then a reading ring
 * walks the strands so KHIPU spells itself into a cream panel below. Every frame is a pure
 * function of a clock latched when the fonts are ready, so the staged beats land where the
 * captures are scheduled.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'KHIPU';
const VALUES = [11, 8, 9, 16, 21]; // a=1 … z=26: k=11 h=8 i=9 p=16 u=21
const TIE_START = 1.15;   // seconds in, the first knot starts cinching
const TIE_STAGGER = 0.4;  // seconds between cords, left to right
const TIE_DUR = 0.7;      // seconds a knot takes to pull tight
const READ_START = 3.45;  // seconds in, the ring reaches the first cord
const READ_STEP = 0.26;   // seconds the ring spends walking cord to cord
const LAND_DUR = 0.16;    // seconds a letter takes to land in its cell
const HOLD_END = 7.4;     // seconds the finished read holds before the fade
const FADE_END = 7.95;    // seconds the fade-out completes
const LOOP = 8.4;         // seconds of the whole loop
const BONE = '#e8dfcc';
const CREAM = '#ece2cf';
const INK = '#20180f';
const ACCENT = '#e2a83d';
const CORDS = ['#d9a441', '#c65f3d', '#4e9a8a', '#9c6b9e', '#7a8c49'];
const RULER_MARKS = [[1, 'A'], [5, 'E'], [10, 'J'], [15, 'O'], [20, 'T'], [25, 'Y']];
// ---------------------------------------------------------------------------------------------

const COUNT = WORD.length;
const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const phaseText = document.querySelector('[data-phase] b');
const countText = document.querySelector('[data-count]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeInOut = (p) => (p < 0.5 ? 2 * p * p : 1 - ((-2 * p + 2) ** 2) / 2);

let W = 1;
let H = 1;
let U = 1;
let yTop = 0;
let yBot = 0;
let rulerX = 0;
let panelY = 0;
let panelH = 0;
let cellW = 0;
let cellH = 0;
let gap = 0;
let cellX0 = 0;
let glow = null;
const ax = [];

// Knot heights on the A-to-Z count: 1 sits near the cord's foot, 26 just under the main cord.
const valY = (v) => yBot - 8 * U - (v - 1) * ((yBot - 8 * U - (yTop + 30 * U)) / 25);

function layout() {
  W = Math.max(320, hero.clientWidth);
  H = Math.max(240, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.max(0.55, Math.min(1.25, Math.min(W / 1280, H / 720)));
  yTop = H * 0.4;
  yBot = H * 0.72;
  rulerX = W * 0.14;
  for (let i = 0; i < COUNT; i++) ax[i] = W * 0.26 + (i * (W * 0.56)) / (COUNT - 1);
  gap = 16 * U;
  cellW = Math.max(40 * U, Math.min(118 * U, (W * 0.8 - (COUNT - 1) * gap) / COUNT));
  const total = COUNT * cellW + (COUNT - 1) * gap;
  cellX0 = (W - total) / 2;
  panelY = H * 0.775;
  panelH = H * 0.16;
  cellH = panelH * 0.62;
  glow = ctx.createRadialGradient(W * 0.52, H * 0.45, 0, W * 0.52, H * 0.45, Math.max(W, H) * 0.72);
  glow.addColorStop(0, 'rgba(255, 240, 214, 0.10)');
  glow.addColorStop(1, 'rgba(255, 240, 214, 0)');
}

// The pendant cords sway; every mark on a cord is placed by this one mapping.
const bowAt = (i, t) => Math.sin(t * 0.85 + i * 1.5) * 6 * U;
const bowF = [1, 1, 1, 1, 1]; // cinching pulls each cord taut
const cordX = (i, y, t) => ax[i] + bowAt(i, t) * bowF[i] * Math.sin((Math.PI * (y - yTop)) / (yBot - yTop));

let t0 = null;
document.fonts.ready.then(() => {
  t0 = performance.now();
});

let lastPhase = '';
let lastCount = -1;

function bead(x, y, rx, ry, alpha) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#e6dcc4';
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(32, 24, 15, 0.45)';
  ctx.stroke();
}

function render(now) {
  const t = t0 === null ? 0 : (Math.max(0, now - t0) / 1000) % LOOP;
  const env = t <= HOLD_END ? 1 : Math.max(0, 1 - (t - HOLD_END) / (FADE_END - HOLD_END));
  ctx.clearRect(0, 0, W, H);
  if (env <= 0) return;

  ctx.globalAlpha = env;
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const tied = [];
  for (let i = 0; i < COUNT; i++) tied[i] = clamp01((t - (TIE_START + i * TIE_STAGGER)) / TIE_DUR);
  for (let i = 0; i < COUNT; i++) bowF[i] = 1 - 0.55 * tied[i];
  const f = Math.min(COUNT - 1, Math.max(0, (t - READ_START) / READ_STEP));
  const idx = Math.min(COUNT - 1, Math.floor(f));
  const nxt = Math.min(COUNT - 1, idx + 1);
  const travel = easeInOut(Math.min(1, f - idx) / 0.72);

  // Main cord with a slight sag, and a suspension ring where each pendant hangs.
  ctx.strokeStyle = '#c8bda6';
  ctx.globalAlpha = 0.95 * env;
  ctx.lineWidth = 8 * U;
  ctx.beginPath();
  ctx.moveTo(W * 0.235, yTop);
  ctx.quadraticCurveTo(W * 0.53, yTop + 9 * U, W * 0.845, yTop);
  ctx.stroke();
  ctx.lineWidth = 2 * U;
  for (let i = 0; i < COUNT; i++) {
    ctx.beginPath();
    ctx.arc(ax[i], yTop + 2 * U, 5.2 * U, 0, Math.PI * 2);
    ctx.stroke();
  }

  // The count: a vertical A-to-Z ruler whose lit ticks mark the tied letters.
  ctx.strokeStyle = BONE;
  ctx.globalAlpha = 0.45 * env;
  ctx.lineWidth = 1.5 * U;
  ctx.beginPath();
  ctx.moveTo(rulerX, valY(1));
  ctx.lineTo(rulerX, valY(26));
  ctx.stroke();
  ctx.font = `600 ${Math.round(12 * U)}px 'Inter Var'`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let v = 1; v <= 26; v++) {
    const mark = RULER_MARKS.find(([m]) => m === v);
    ctx.globalAlpha = 0.4 * env;
    ctx.beginPath();
    ctx.moveTo(rulerX - (mark ? 7 : 4) * U, valY(v));
    ctx.lineTo(rulerX, valY(v));
    ctx.lineWidth = mark ? 1.6 * U : 1 * U;
    ctx.stroke();
    if (mark) {
      ctx.globalAlpha = 0.6 * env;
      ctx.fillStyle = BONE;
      ctx.fillText(`${mark[1]} · ${mark[0]}`, rulerX - 10 * U, valY(v));
    }
  }

  // Pendant cords, cluster knots, and each cord's knot pulling tight one by one.
  for (let i = 0; i < COUNT; i++) {
    const reading = t >= READ_START && idx === i;
    const ky = valY(VALUES[i]);
    const kx = cordX(i, ky, t);
    const cs = tied[i];
    ctx.strokeStyle = CORDS[i];
    ctx.globalAlpha = env * (reading ? 1 : 0.92);
    ctx.lineWidth = (reading ? 4 : 3.4) * U;
    ctx.beginPath();
    for (let s = 0; s <= 14; s++) {
      const y = yTop + ((yBot - yTop) * s) / 14;
      const x = cordX(i, y, t);
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    const bx = cordX(i, yBot, t);
    ctx.lineWidth = 2 * U;
    ctx.globalAlpha = env * 0.8;
    for (const off of [-6, 0, 6]) {
      ctx.beginPath();
      ctx.moveTo(bx, yBot);
      ctx.lineTo(bx + off * U, yBot + 15 * U);
      ctx.stroke();
    }
    for (const dy of [12, 20, 28]) {
      bead(cordX(i, yTop + dy * U, t), yTop + dy * U, 4.5 * U, 6.2 * U, env * 0.9);
    }
    // The loose loop rests at the cord's foot, climbs to its letter's number, then cinches.
    const footY = yBot - 34 * U;
    const slideP = easeInOut(clamp01(cs / 0.45));
    const cinch = clamp01((cs - 0.45) / 0.55);
    const ly = footY + (ky - footY) * slideP;
    const lx = cordX(i, ly, t);
    if (cs <= 0) {
      ctx.globalAlpha = env * 0.95;
      ctx.strokeStyle = CORDS[i];
      ctx.lineWidth = 3.4 * U;
      ctx.beginPath();
      ctx.ellipse(lx, ly, (17 + Math.sin(t * 2.1 + i) * 1.2) * U, 23 * U, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      if (cinch < 1) {
        ctx.globalAlpha = env * (1 - cinch) * 0.95;
        ctx.strokeStyle = CORDS[i];
        ctx.lineWidth = 3.4 * U;
        ctx.beginPath();
        ctx.ellipse(lx, ly, 17 * U * (1 - cinch * 0.6), 23 * U * (1 - cinch * 0.6), 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = env * (1 - cinch) * 0.55;
        ctx.beginPath();
        ctx.moveTo(lx + 8 * U, ly + 14 * U);
        ctx.lineTo(lx + 24 * U, ly + 32 * U);
        ctx.stroke();
      }
      bead(lx, ly, 14 * U * cinch, 19 * U * cinch, env * cinch);
      if (cinch > 0.55) {
        ctx.strokeStyle = 'rgba(32, 24, 15, 0.5)';
        ctx.lineWidth = 1.8 * U;
        ctx.globalAlpha = env * cinch;
        for (const dy of [-5, 5]) {
          ctx.beginPath();
          ctx.moveTo(lx - 11 * U * cinch, ly + dy * U * cinch);
          ctx.lineTo(lx + 11 * U * cinch, ly + dy * U * cinch);
          ctx.stroke();
        }
      }
    }
    if (cs >= 1) {
      ctx.globalAlpha = env;
      ctx.strokeStyle = ACCENT;
      ctx.lineWidth = 3 * U;
      ctx.beginPath();
      ctx.moveTo(rulerX - 9 * U, ky);
      ctx.lineTo(rulerX, ky);
      ctx.stroke();
    }
  }

  // Leaders from the knot being read down to its cell in the panel.
  for (let i = 0; i < COUNT; i++) {
    const rs = READ_START + i * READ_STEP;
    if (t < rs) continue;
    const fade = clamp01(1 - (t - (rs + READ_STEP)) / 0.22);
    if (fade <= 0) continue;
    const ky = valY(VALUES[i]);
    const kx = cordX(i, ky, t);
    const cx = cellX0 + i * (cellW + gap) + cellW / 2;
    ctx.strokeStyle = ACCENT;
    ctx.globalAlpha = 0.8 * fade * env;
    ctx.lineWidth = 2 * U;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(kx, ky + 22 * U);
    ctx.lineTo(cx, panelY + 8);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // The read-out panel: dashed cells that fill with their letters as the ring passes.
  ctx.globalAlpha = env * 0.97;
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.roundRect(cellX0 - 26 * U, panelY, COUNT * cellW + (COUNT - 1) * gap + 52 * U, panelH, 10 * U);
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(32, 24, 15, 0.22)';
  ctx.stroke();
  ctx.textAlign = 'center';
  for (let i = 0; i < COUNT; i++) {
    const cx = cellX0 + i * (cellW + gap) + cellW / 2;
    const cy = panelY + panelH / 2;
    const lp = clamp01((t - (READ_START + i * READ_STEP + 0.04)) / LAND_DUR);
    ctx.globalAlpha = env * (0.35 + 0.25 * lp);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6 * U;
    if (lp < 1) ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.roundRect(cx - cellW / 2, cy - cellH / 2, cellW, cellH, 6 * U);
    ctx.stroke();
    ctx.setLineDash([]);
    if (lp > 0) {
      ctx.globalAlpha = env * lp;
      ctx.fillStyle = INK;
      ctx.font = `700 ${Math.round(72 * U * (1.28 - 0.28 * lp))}px 'Mona Sans Var'`;
      ctx.textBaseline = 'middle';
      ctx.fillText(WORD[i], cx, cy + 1);
    }
  }

  // The reader's ring, walking the strands.
  const ringOn = clamp01((t - READ_START) / 0.22) * env;
  if (ringOn > 0) {
    const yIdx = valY(VALUES[idx]);
    const yNxt = valY(VALUES[nxt]);
    const rx = cordX(idx, yIdx, t) + (cordX(nxt, yNxt, t) - cordX(idx, yIdx, t)) * travel;
    const ry = yIdx + (yNxt - yIdx) * travel;
    ctx.globalAlpha = ringOn;
    ctx.strokeStyle = BONE;
    ctx.lineWidth = 3 * U;
    ctx.beginPath();
    ctx.arc(rx, ry, 30 * U, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rx, ry, 3.2 * U, 0, Math.PI * 2);
    ctx.fillStyle = BONE;
    ctx.fill();
  }

  // Chips follow the drawing.
  const doneCount = tied.filter((c) => c >= 1).length;
  const allIn = t >= READ_START + (COUNT - 1) * READ_STEP + 0.04 + LAND_DUR;
  const phase = t < TIE_START ? 'cords at rest' : t < READ_START ? 'tying the count' : allIn ? 'the word reads out' : 'reading the strands';
  if (phase !== lastPhase) {
    lastPhase = phase;
    phaseText.textContent = phase;
  }
  if (doneCount !== lastCount) {
    lastCount = doneCount;
    countText.textContent = `${doneCount}/${COUNT}`;
  }
}

new ResizeObserver(layout).observe(hero);
layout();
render(performance.now());

function frame(now) {
  render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
