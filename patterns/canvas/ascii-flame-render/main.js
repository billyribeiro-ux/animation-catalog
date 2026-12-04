/**
 * ASCII fire, rendered as a density ramp of glyphs. The classic heat-propagation field: the
 * bottom fireline stays lit while every cell above inherits heat from the row below it, with
 * horizontal jitter and a random cooling step, so flames lick upward and break apart. Heat
 * indexes a ten-glyph ramp from deep ember red to near-white; short-lived ember glyphs ride
 * the updraft above the fire. The field advances in fixed wall-clock sub-steps, so the flames
 * keep their tempo even when the frame rate sags.
 */

// --- Tunables ---------------------------------------------------------------------------------
const STEP_MS = 45;        // milliseconds per heat-propagation sub-step
const CELL_W = 11;         // glyph cell width, CSS px
const CELL_H = 14;         // glyph cell height, CSS px
const FIRE_PORTION = 0.56; // share of the viewport height the fire fills
const COOL_MIN = 0.012;    // smallest cooling step as heat climbs a row
const COOL_MAX = 0.112;    // largest cooling step as heat climbs a row
const EMBER_COUNT = 44;    // ember glyphs drifting above the fireline
const RAMP = ' .:-=+*#%@'; // glyph ramp, cold to hot (index 0 stays blank)
const RAMP_COLORS = ['#1c0402', '#4a0f03', '#7c1d03', '#aa2f04', '#d14b06', '#ea6e0c', '#f79220', '#ffbb4d', '#ffe08d', '#fff8d9'];
const EMBER_CHARS = ['·', '*', '+'];
// -----------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const GLYPH = 28;

const rndTable = new Uint8Array(8192);
for (let i = 0; i < rndTable.length; i++) rndTable[i] = (Math.random() * 256) | 0;
let rndAt = 0;
const rnd = () => {
  rndAt = (rndAt + 1) & 8191;
  return rndTable[rndAt] / 255;
};

// One sprite per ramp glyph, tinted by its heat colour; drawn once, blitted per cell.
const atlas = document.createElement('canvas');
atlas.width = GLYPH * (RAMP.length - 1);
atlas.height = GLYPH;
{
  const a = atlas.getContext('2d');
  a.font = `700 ${GLYPH - 7}px ${MONO}`;
  a.textAlign = 'center';
  a.textBaseline = 'middle';
  for (let i = 1; i < RAMP.length; i++) {
    a.fillStyle = RAMP_COLORS[i];
    a.fillText(RAMP[i], (i - 1) * GLYPH + GLYPH / 2, GLYPH / 2 + 1);
  }
}
const emberSprites = document.createElement('canvas');
emberSprites.width = GLYPH * EMBER_CHARS.length;
emberSprites.height = GLYPH;
{
  const a = emberSprites.getContext('2d');
  a.font = `700 ${GLYPH - 8}px ${MONO}`;
  a.textAlign = 'center';
  a.textBaseline = 'middle';
  a.fillStyle = '#ffd98c';
  EMBER_CHARS.forEach((ch, i) => a.fillText(ch, i * GLYPH + GLYPH / 2, GLYPH / 2 + 1));
}

let W = 1;
let H = 1;
let cols = 8;
let rows = 6;
let cellW = CELL_W;
let cellH = CELL_H;
let fireTop = 0;
let heat = new Float32Array(cols * rows);
let glow = null;
let fireT = 0;
const embers = {
  x: new Float32Array(EMBER_COUNT), y: new Float32Array(EMBER_COUNT),
  vx: new Float32Array(EMBER_COUNT), vy: new Float32Array(EMBER_COUNT),
  age: new Float32Array(EMBER_COUNT), life: new Float32Array(EMBER_COUNT),
  ci: new Uint8Array(EMBER_COUNT),
};

function layout() {
  W = Math.max(320, hero.clientWidth);
  H = Math.max(240, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cols = Math.max(8, Math.round(W / CELL_W));
  cellW = W / cols;
  const fireH = H * FIRE_PORTION;
  rows = Math.max(6, Math.round(fireH / CELL_H));
  cellH = fireH / rows;
  fireTop = H - fireH;
  heat = new Float32Array(cols * rows);
  glow = document.createElement('canvas');
  glow.width = Math.max(2, Math.round(W / 2));
  glow.height = Math.max(2, Math.round(fireH * 1.25));
  const g = glow.getContext('2d');
  const grad = g.createRadialGradient(glow.width / 2, glow.height, 8, glow.width / 2, glow.height, glow.width * 0.75);
  grad.addColorStop(0, 'rgba(255, 122, 31, 0.3)');
  grad.addColorStop(0.5, 'rgba(214, 62, 10, 0.13)');
  grad.addColorStop(1, 'rgba(120, 20, 4, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, glow.width, glow.height);
}

function respawn(i) {
  embers.x[i] = rnd() * W;
  embers.y[i] = H - rnd() * (H - fireTop) * 0.5;
  embers.vx[i] = (rnd() - 0.5) * 22;
  embers.vy[i] = -(24 + rnd() * 46);
  embers.age[i] = 0;
  embers.life[i] = 1.4 + rnd() * 1.4;
  embers.ci[i] = (rnd() * EMBER_CHARS.length) | 0;
}

function step() {
  const lastRow = (rows - 1) * cols;
  for (let y = 0; y < rows - 1; y++) {
    const out = y * cols;
    const src = out + cols;
    for (let x = 0; x < cols; x++) {
      const r1 = rnd();
      const r2 = rnd();
      let j = x + ((r1 * 3) | 0) - 1;
      if (j < 0) j = 0;
      else if (j >= cols) j = cols - 1;
      const h = heat[src + j] - (COOL_MIN + r2 * r2 * (COOL_MAX - COOL_MIN));
      heat[out + x] = h > 0 ? h : 0;
    }
  }
  for (let x = 0; x < cols; x++) {
    const tongue = 0.6 + 0.4 * (0.5 + 0.5 * Math.sin(x * 0.5 + fireT * 2.1)) * (0.55 + 0.45 * Math.sin(x * 1.9 - fireT * 3.3));
    heat[lastRow + x] = tongue;
  }
}

function draw(dt, elapsed) {
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(glow, 0, H - glow.height, W, glow.height);
  for (let y = 0; y < rows; y++) {
    const rowO = y * cols;
    const py = fireTop + y * cellH;
    for (let x = 0; x < cols; x++) {
      const h = heat[rowO + x];
      if (h < 0.085) continue;
      const i = Math.min(9, 1 + ((h * 9) | 0));
      ctx.drawImage(atlas, (i - 1) * GLYPH, 0, GLYPH, GLYPH, x * cellW - 0.4, py - 0.4, cellW + 0.8, cellH + 0.8);
    }
  }
  for (let i = 0; i < EMBER_COUNT; i++) {
    embers.age[i] += dt;
    if (embers.age[i] > embers.life[i]) respawn(i);
    embers.vy[i] = Math.max(-70, embers.vy[i] - 10 * dt);
    embers.vx[i] += Math.sin(embers.age[i] * 3.1 + i * 1.7) * 26 * dt;
    embers.x[i] += embers.vx[i] * dt;
    embers.y[i] += embers.vy[i] * dt;
    if (embers.y[i] < fireTop + (H - fireTop) * 0.3) { respawn(i); continue; }
    const fade = Math.min(1, embers.age[i] * 4, (embers.life[i] - embers.age[i]) * 1.6);
    if (fade <= 0) continue;
    ctx.globalAlpha = fade * 0.7;
    ctx.drawImage(emberSprites, embers.ci[i] * GLYPH, 0, GLYPH, GLYPH, embers.x[i], embers.y[i], GLYPH * 0.5, GLYPH * 0.5);
  }
  ctx.globalAlpha = 1;
  ctx.font = `500 11px ${MONO}`;
  ctx.fillStyle = 'rgba(255, 205, 150, 0.5)';
  ctx.textAlign = 'right';
  ctx.fillText(`field ${cols}×${rows} · step ${STEP_MS} ms · t ${elapsed.toFixed(1)} s`, W - 22, H - 18);
  ctx.textAlign = 'left';
}

new ResizeObserver(layout).observe(hero);
layout();
for (let i = 0; i < 110; i++) { step(); fireT += STEP_MS / 1000; }
for (let i = 0; i < EMBER_COUNT; i++) { respawn(i); embers.age[i] = rnd() * embers.life[i]; }

let last = null;
let elapsed = 0;
let acc = 0;
function frame(now) {
  if (last === null) last = now;
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  elapsed += dt;
  acc += dt * 1000;
  let steps = 0;
  while (acc >= STEP_MS && steps < 8) { step(); fireT += STEP_MS / 1000; acc -= STEP_MS; steps++; }
  if (steps === 8) acc = 0;
  draw(dt, elapsed);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
