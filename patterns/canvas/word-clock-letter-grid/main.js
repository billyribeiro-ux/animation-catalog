/**
 * Word clock. A 10×11 letter grid where the lit words spell the current time at five-minute
 * resolution. When the minute bucket changes, the outgoing words dim while the new sentence
 * illuminates word by word with a soft halo; lit letters breathe in a slow wave across the
 * grid and a small dot traces the seconds along the panel's lower edge.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD_STAGGER = 0.22; // seconds between words switching on
const RISE = 0.5; // seconds a word takes to reach full glow
const FALL = 0.55; // seconds an outgoing word takes to dim
const BREATHE = 0.22; // glow breathing amplitude around its base
const BREATHE_HZ = 1.1; // breathing frequency and spatial wave rate
// ---------------------------------------------------------------------------------------------

const GRID = [
  'ITLISASAMPM',
  'ACQUARTERDC',
  'TWENTYFIVEX',
  'HALFSTENFTO',
  'PASTERUNINE',
  'ONESIXTHREE',
  'FOURFIVETWO',
  'EIGHTELEVEN',
  'SEVENTWELVE',
  'TENSEOCLOCK',
];

// Word keys map to [row, colStart, colEnd] in the grid.
const CELLS = {
  IT: [0, 0, 1], IS: [0, 3, 4], A: [1, 0, 0], QUARTER: [1, 2, 8],
  TWENTY: [2, 0, 5], MFIVE: [2, 6, 9], HALF: [3, 0, 3], MTEN: [3, 5, 7], TO: [3, 9, 10],
  PAST: [4, 0, 3], NINE: [4, 7, 10], ONE: [5, 0, 2], SIX: [5, 3, 5], THREE: [5, 6, 10],
  FOUR: [6, 0, 3], HFIVE: [6, 4, 7], TWO: [6, 8, 10], EIGHT: [7, 0, 4], ELEVEN: [7, 5, 10],
  SEVEN: [8, 0, 4], TWELVE: [8, 5, 10], HTEN: [9, 0, 2], OCLOCK: [9, 5, 10],
};
const HOUR_WORD = ['', 'ONE', 'TWO', 'THREE', 'FOUR', 'HFIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'HTEN', 'ELEVEN', 'TWELVE'];
const MIN_WORD = { 5: ['MFIVE'], 10: ['MTEN'], 15: ['A', 'QUARTER'], 20: ['TWENTY'], 25: ['TWENTY', 'MFIVE'], 30: ['HALF'] };
const READABLE = { MFIVE: 'five', MTEN: 'ten', HFIVE: 'five', HTEN: 'ten', A: 'a' };

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const phraseEl = document.querySelector('[data-phrase]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
let panel = { x: 0, y: 0, w: 0, h: 0, pad: 0, cell: 0 };
let gridFont = 30;
let halos = {};
let panelGrad = null;
let bandSprite = null;
let lit = []; // { key, cells, born }
let fading = []; // { key, cells, born }
let lastBucket = '';
let booted = false;
let readText = '';

function phraseFor(hour, minute) {
  const r = Math.round(minute / 5) * 5;
  let h = hour % 12 || 12;
  const words = ['IT', 'IS'];
  if (r === 0 || r === 60) {
    if (r === 60) h = (hour % 12) + 1;
    words.push(HOUR_WORD[h], 'OCLOCK');
  } else if (r <= 30) {
    for (const w of MIN_WORD[r]) words.push(w);
    words.push('PAST', HOUR_WORD[h]);
  } else {
    const m = 60 - r;
    for (const w of MIN_WORD[m]) words.push(w);
    words.push('TO', HOUR_WORD[(hour % 12) + 1]);
  }
  return words;
}

function cellsFor(key) {
  const [r, c0, c1] = CELLS[key];
  const cells = [];
  for (let c = c0; c <= c1; c++) cells.push([r, c]);
  return cells;
}

function setPhrase(words, t, stagger) {
  const nextKeys = new Set(words);
  for (const w of lit) {
    if (!nextKeys.has(w.key)) fading.push({ key: w.key, cells: w.cells, born: t });
  }
  lit = words.map((key, i) => ({ key, cells: cellsFor(key), born: t + i * stagger }));
  fading = fading.filter((w) => !nextKeys.has(w.key));
}

function phraseText(words) {
  return words.map((w) => READABLE[w] || w.toLowerCase()).join(' ');
}

function sprite(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w));
  c.height = Math.max(2, Math.round(h));
  draw(c.getContext('2d'), c.width, c.height);
  return c;
}

function buildHalos() {
  halos = {};
  const size = panel.cell * 2.3;
  for (const row of GRID) {
    for (const ch of row) {
      if (halos[ch]) continue;
      halos[ch] = sprite(size, size, (c) => {
        c.font = '550 ' + Math.round(gridFont) + 'px "Mona Sans Var"';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.shadowColor = 'rgba(255, 170, 70, 0.9)';
        c.shadowBlur = panel.cell * 0.45;
        c.fillStyle = '#ffc879';
        c.fillText(ch, size / 2, size / 2);
        c.fillText(ch, size / 2, size / 2);
      });
    }
  }
}

function buildSprites() {
  bandSprite = sprite(160, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(255, 220, 160, 0)');
    g.addColorStop(0.5, 'rgba(255, 220, 160, 0.9)');
    g.addColorStop(1, 'rgba(255, 220, 160, 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.55, Math.min(1.35, Math.min(width / 1280, height / 720)));
  panel.w = Math.min(width * 0.5, height * 0.82);
  panel.cell = panel.w / 11;
  panel.pad = panel.cell * 0.62;
  panel.h = panel.cell * 10 + panel.pad * 2;
  panel.x = width * 0.655 - panel.w / 2;
  panel.y = height * 0.5 - panel.h / 2;
  gridFont = panel.cell * 0.6;
  panelGrad = ctx.createLinearGradient(0, panel.y, 0, panel.y + panel.h);
  panelGrad.addColorStop(0, '#221a10');
  panelGrad.addColorStop(1, '#140f08');
  buildSprites();
  buildHalos();
}

function render(t) {
  const d = new Date();
  const bucket = d.getHours() + ':' + Math.floor(d.getMinutes() / 5);
  if (!booted || bucket !== lastBucket) {
    const words = phraseFor(d.getHours(), d.getMinutes());
    if (!booted) {
      setPhrase(words, t, WORD_STAGGER);
      booted = true;
    } else {
      setPhrase(words, t, WORD_STAGGER);
    }
    lastBucket = bucket;
    const text = phraseText(words);
    if (text !== readText) {
      readText = text;
      phraseEl.textContent = text;
    }
  }

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#0c0a08';
  ctx.fillRect(0, 0, width, height);

  // the mounted panel
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(panel.x, panel.y, panel.w, panel.h, 16 * unit);
  ctx.fillStyle = panelGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 200, 140, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(panel.x + 2, panel.y + 2, panel.w - 4, panel.h - 4, 14 * unit);
  ctx.stroke();
  // a slow sheen crossing the face
  ctx.clip();
  const bandW = panel.w * 0.34;
  const bandX = panel.x - bandW + ((t * 34 * unit) % (panel.w + 2 * bandW));
  ctx.globalAlpha = 0.05;
  ctx.drawImage(bandSprite, bandX, panel.y, bandW, panel.h);
  ctx.globalAlpha = 1;
  ctx.restore();
  // corner screws
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  for (const [sx, sy] of [[panel.x + 16, panel.y + 16], [panel.x + panel.w - 16, panel.y + 16], [panel.x + 16, panel.y + panel.h - 16], [panel.x + panel.w - 16, panel.y + panel.h - 16]]) {
    ctx.beginPath();
    ctx.arc(sx, sy, 3.2 * unit, 0, Math.PI * 2);
    ctx.fill();
  }

  // grid letters
  ctx.font = '550 ' + Math.round(gridFont) + 'px "Mona Sans Var"';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const litMap = new Map();
  for (const w of lit) {
    const a = Math.min(1, Math.max(0, (t - w.born) / RISE));
    if (a > 0) for (const [r, c] of w.cells) litMap.set(r * 11 + c, a);
  }
  const fadeMap = new Map();
  for (const w of fading) {
    const a = 1 - Math.min(1, Math.max(0, (t - w.born) / FALL));
    if (a > 0.01) for (const [r, c] of w.cells) fadeMap.set(r * 11 + c, a);
  }
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 11; c++) {
      const ch = GRID[r][c];
      const x = panel.x + panel.pad + (c + 0.5) * panel.cell;
      const y = panel.y + panel.pad + (r + 0.5) * panel.cell;
      const id = r * 11 + c;
      const up = litMap.get(id) || 0;
      const down = fadeMap.get(id) || 0;
      if (up <= 0 && down <= 0) {
        ctx.fillStyle = 'rgba(214, 190, 150, 0.13)';
        ctx.fillText(ch, x, y);
        continue;
      }
      const a = Math.max(up, down);
      const wave = 1 - BREATHE + BREATHE * (0.5 + 0.5 * Math.sin(t * BREATHE_HZ * 2 + (r * 0.9 + c * 0.55)));
      const glow = a * wave;
      const size = panel.cell * 2.3;
      ctx.globalAlpha = Math.min(1, glow * 0.85);
      ctx.drawImage(halos[ch], x - size / 2, y - size / 2, size, size);
      ctx.globalAlpha = Math.min(1, 0.25 + glow);
      ctx.fillStyle = glow > 0.55 ? '#ffe2ae' : '#ffc879';
      ctx.fillText(ch, x, y);
      ctx.globalAlpha = 1;
    }
  }

  // seconds dot tracing the lower edge
  const sec = d.getSeconds() + d.getMilliseconds() / 1000;
  const dx = panel.x + panel.pad * 0.4 + (sec / 60) * (panel.w - panel.pad * 0.8);
  const dy = panel.y + panel.h - panel.pad * 0.24;
  ctx.globalAlpha = 0.5;
  ctx.drawImage(halos['I'], dx - panel.cell, dy - panel.cell * 0.9, panel.cell * 2, panel.cell * 1.8);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffc879';
  ctx.beginPath();
  ctx.arc(dx, dy, 2.6 * unit, 0, Math.PI * 2);
  ctx.fill();
}

function frame(now) {
  render(now / 1000);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
document.fonts.load('550 30px "Mona Sans Var"').then(buildHalos).catch(() => {});
requestAnimationFrame(frame);
