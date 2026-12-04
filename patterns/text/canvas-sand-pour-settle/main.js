/**
 * Sand pour settle. Each glyph is sampled once into column stacks of grain targets. A nozzle
 * walks the word letter by letter, dropping grains that fall at constant speed and stamp into
 * a persistent layer when they reach their target, so piles grow upward inside each letter.
 * After a hold, a gust blows the piles away and the pour loops. Everything is a pure function
 * of the clock, so the simulation keeps pace on a slow frame loop.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'DUNE';
const SCALE = 0.55; // internal render scale of the stage
const STEP = 2; // px between grain targets
const RATE = 1300; // grains per second
const FALL_V = 580; // fall speed, internal px/s
const SPAWN_Y = -20;
const GAP_LETTER = 0.3; // seconds between letters
const HOLD = 1.7; // seconds the filled word holds
const GUST = 1.6; // seconds the gust takes
const GRAIN = 1.7; // grain size, internal px
const SAND = ['#e2b06a', '#cf9646', '#efcf98', '#b77e39'];
const BG = '#171008';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const countOut = document.querySelector('[data-count]');
let iW = 1;
let iH = 1;
let accu = null;
let actx = null;
let glow = null;
let grains = []; // sorted by spawnT
let letters = []; // { x0, x1, t0, t1 }
let GUST_AT = Infinity;
let LOOP = Infinity;
let ptr = 0;
let active = [];
let settled = 0;
let gusting = false;
let lastT = 0;

function buildGlow() {
  glow = document.createElement('canvas');
  glow.width = iW;
  glow.height = iH;
  const gc = glow.getContext('2d');
  const g = gc.createRadialGradient(iW / 2, iH * 0.55, 0, iW / 2, iH * 0.55, Math.max(iW, iH) * 0.7);
  g.addColorStop(0, 'rgba(214, 150, 70, 0.13)');
  g.addColorStop(1, 'rgba(214, 150, 70, 0)');
  gc.fillStyle = g;
  gc.fillRect(0, 0, iW, iH);
}

function buildTargets() {
  const m = document.createElement('canvas');
  m.width = iW;
  m.height = iH;
  const mc = m.getContext('2d');
  mc.textBaseline = 'alphabetic';
  const chars = [...WORD];
  let size = Math.round(iH * 0.42);
  mc.font = `800 ${size}px "Mona Sans Var"`;
  const widths = chars.map((ch) => mc.measureText(ch).width);
  const sp = size * 0.06;
  let total = widths.reduce((a, b) => a + b, 0) + sp * (chars.length - 1);
  const limit = iW * 0.8;
  if (total > limit) {
    size = Math.max(30, Math.floor((size * limit) / total));
    mc.font = `800 ${size}px "Mona Sans Var"`;
    widths.forEach((_, i) => (widths[i] = mc.measureText(chars[i]).width));
    total = widths.reduce((a, b) => a + b, 0) + size * 0.06 * (chars.length - 1);
  }
  const baseline = iH / 2 + size * 0.35;
  let cx = (iW - total) / 2;
  const boxes = chars.map((ch, i) => {
    const box = { ch, x0: cx, x1: cx + widths[i] };
    mc.fillStyle = '#fff';
    mc.fillText(ch, box.x0, baseline);
    cx += widths[i] + size * 0.06;
    return box;
  });
  const data = mc.getImageData(0, 0, iW, iH).data;
  let seed = 5;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  grains = [];
  letters = [];
  let t0 = 0.35;
  for (const b of boxes) {
    // column stacks, bottom-up, interleaved so the pile sweeps across the glyph
    const cols = [];
    for (let gx = Math.floor(b.x0); gx < b.x1; gx += STEP) {
      const ys = [];
      for (let gy = 0; gy < iH; gy += STEP) {
        if (data[(gy * iW + gx) * 4 + 3] > 120) ys.push(gy);
      }
      if (ys.length) {
        ys.reverse();
        cols.push({ gx, ys, i: 0 });
      }
    }
    const targets = [];
    let remaining = true;
    while (remaining) {
      remaining = false;
      for (const col of cols) {
        if (col.i < col.ys.length) {
          targets.push({ x: col.gx, y: col.ys[col.i++] });
          remaining = true;
        }
      }
    }
    targets.forEach((tg, k) => {
      const spawnT = t0 + k / RATE;
      grains.push({
        x: tg.x + (rand() - 0.5) * 1.2,
        y: tg.y,
        c: SAND[(rand() * SAND.length) | 0],
        spawnT,
        landT: spawnT + (tg.y - SPAWN_Y) / FALL_V,
        phase: rand() * 6.28,
        amp: 0.5 + rand() * 0.9,
        vx: 320 + rand() * 1000,
        lift: 40 + rand() * 170,
      });
    });
    letters.push({ x0: b.x0, x1: b.x1, t0, t1: t0 + targets.length / RATE });
    t0 += targets.length / RATE + GAP_LETTER;
  }
  const lastLand = grains.reduce((mx, g) => Math.max(mx, g.landT), 0);
  GUST_AT = lastLand + HOLD;
  LOOP = GUST_AT + GUST;
  ptr = 0;
  active = [];
  settled = 0;
  gusting = false;
}

function layout() {
  iW = Math.max(2, Math.round(hero.clientWidth * SCALE));
  iH = Math.max(2, Math.round(hero.clientHeight * SCALE));
  canvas.width = iW;
  canvas.height = iH;
  accu = document.createElement('canvas');
  accu.width = iW;
  accu.height = iH;
  actx = accu.getContext('2d');
  buildGlow();
  buildTargets();
}

function render(t) {
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, iW, iH);
  ctx.drawImage(glow, 0, 0);
  let shown = 0;
  if (t < GUST_AT) {
    while (ptr < grains.length && grains[ptr].spawnT <= t) {
      const g = grains[ptr];
      if (g.landT <= t) {
        actx.fillStyle = g.c;
        actx.fillRect(g.x - GRAIN / 2, g.y - GRAIN / 2, GRAIN, GRAIN);
        settled++;
      } else {
        active.push(g);
      }
      ptr++;
    }
    ctx.drawImage(accu, 0, 0);
    ctx.fillStyle = '#f4d9a0';
    for (let i = active.length - 1; i >= 0; i--) {
      const g = active[i];
      const age = t - g.spawnT;
      if (g.landT <= t) {
        actx.fillStyle = g.c;
        actx.fillRect(g.x - GRAIN / 2, g.y - GRAIN / 2, GRAIN, GRAIN);
        settled++;
        active[i] = active[active.length - 1];
        active.pop();
        continue;
      }
      const y = SPAWN_Y + FALL_V * age;
      const x = g.x + Math.sin(age * 24 + g.phase) * g.amp;
      ctx.fillRect(x - GRAIN / 2, y - GRAIN / 2, GRAIN, GRAIN);
    }
    // nozzle over the letter currently pouring
    const lastSpawn = letters[letters.length - 1];
    if (t < lastSpawn.t1) {
      const letter = letters.find((L) => t >= L.t0 && t < L.t1) || lastSpawn;
      const mix = Math.min(1, Math.max(0, (t - letter.t0) / Math.max(0.001, letter.t1 - letter.t0)));
      const fx = letter.x0 + (letter.x1 - letter.x0) * mix;
      ctx.fillStyle = '#241708';
      ctx.beginPath();
      ctx.moveTo(fx - 10, 6);
      ctx.lineTo(fx + 10, 6);
      ctx.lineTo(fx + 3.5, 26);
      ctx.lineTo(fx - 3.5, 26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(226, 176, 106, 0.85)';
      ctx.fillRect(fx - 10, 4, 20, 2.5);
    }
    shown = settled;
  } else {
    if (!gusting) {
      gusting = true;
      actx.clearRect(0, 0, iW, iH);
    }
    const k = (t - GUST_AT) / GUST;
    ctx.globalAlpha = Math.max(0, 1 - k * 0.9);
    ctx.fillStyle = '#d8a658';
    const travel = k * GUST * 0.9;
    const drop = 2600 * k * k;
    for (const g of grains) {
      const px = g.x + g.vx * travel;
      if (px > iW + 4) continue;
      const py = g.y - g.lift * Math.sin(Math.min(1, k * 1.15) * Math.PI) + drop;
      ctx.fillRect(px - GRAIN / 2, py - GRAIN / 2, GRAIN, GRAIN);
    }
    ctx.globalAlpha = 1;
    shown = Math.max(0, Math.round(settled * (1 - k)));
  }
  const label = `grains ${String(shown).padStart(4, '0')}`;
  if (countOut.textContent !== label) countOut.textContent = label;
}

function frame(now) {
  const t = (now / 1000) % LOOP;
  if (t < lastT - 0.5) {
    ptr = 0;
    active = [];
    settled = 0;
    gusting = false;
    actx.clearRect(0, 0, iW, iH);
  }
  lastT = t;
  render(t);
  requestAnimationFrame(frame);
}

new ResizeObserver(layout).observe(hero);
layout();
render(0);
requestAnimationFrame(frame);
document.fonts.ready.then(() => document.fonts.load('800 100px "Mona Sans Var"')).then(layout);
