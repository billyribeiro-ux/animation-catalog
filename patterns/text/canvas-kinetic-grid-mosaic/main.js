/**
 * Kinetic grid mosaic: the display word is sampled to a lattice and every occupied cell draws a
 * small rotating bar. Two travelling wavefronts — one anchored at the word's centre, one
 * drifting on a lissajous path — set each cell's brightness, bar length and spin rate, so waves
 * of turning bars keep rolling through the letterforms. Everything is a pure function of the
 * clock, so the motion never stretches on a slow gate.
 */

// --- Tunables ---------------------------------------------------------------------------------
const WORD = 'PULSE';
const CELL = 9; // px between lattice cells
const WAVE_SPEED = 2.4; // rad/s of the main wavefront
const WAVE_LENGTH = 0.048; // spatial frequency: rad per px of radius
const DRIFT_SPEED = 1.7; // rad/s of the drifting wavefront
const SPIN = 1.4; // base bar rotation, rad/s
const TWIST = 2.6; // extra rotation a cell gains at the wave's peak
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const cellsEl = document.querySelector('[data-cells]');
const tEl = document.querySelector('[data-t]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// quantised brightness buckets: precomputed fill colours and alphas, no allocation in the loop
const BUCKETS = 20;
const bucketColor = [];
const bucketAlpha = [];
{
  const c0 = [150, 178, 40];
  const c1 = [235, 255, 150];
  for (let i = 0; i < BUCKETS; i++) {
    const k = i / (BUCKETS - 1);
    const r = Math.round(c0[0] + (c1[0] - c0[0]) * k);
    const g = Math.round(c0[1] + (c1[1] - c0[1]) * k);
    const b = Math.round(c0[2] + (c1[2] - c0[2]) * k);
    bucketColor.push(`rgb(${r}, ${g}, ${b})`);
    bucketAlpha.push(0.22 + k * 0.78);
  }
}

let cells = []; // [x, y] in word-box coordinates
let gridLayer = null; // pre-rendered faint lattice behind the bars
let W = 1;
let H = 1;
let wordW = 0;
let wordH = 0;
let wordFont = '';

function build() {
  W = Math.max(1, hero.clientWidth);
  H = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const probe = document.createElement('canvas');
  const pctx = probe.getContext('2d');
  const font100 = "900 100px 'Mona Sans Var', 'Inter Var', sans-serif";
  pctx.font = font100;
  const measured = pctx.measureText(WORD).width;
  const fontSize = Math.min((W * 0.78) / (measured / 100), (H * 0.42) / 1.4, 330);
  wordFont = `900 ${Math.round(fontSize)}px 'Mona Sans Var', 'Inter Var', sans-serif`;
  const off = document.createElement('canvas');
  const og = off.getContext('2d');
  og.font = wordFont;
  wordW = Math.ceil(og.measureText(WORD).width) + 4;
  wordH = Math.ceil(fontSize * 1.4);
  off.width = wordW;
  off.height = wordH;
  og.font = wordFont;
  og.textBaseline = 'middle';
  og.fillStyle = '#fff';
  og.fillText(WORD, 2, wordH / 2);
  const data = og.getImageData(0, 0, wordW, wordH).data;

  cells = [];
  for (let y = 0; y < wordH; y += CELL) {
    for (let x = 0; x < wordW; x += CELL) {
      if (data[(y * wordW + x) * 4 + 3] > 120) cells.push([x, y]);
    }
  }
  cellsEl.textContent = String(cells.length);

  // faint empty lattice band behind the word, drawn once to an offscreen layer
  gridLayer = document.createElement('canvas');
  gridLayer.width = Math.round(W * DPR);
  gridLayer.height = Math.round(H * DPR);
  const gg = gridLayer.getContext('2d');
  gg.setTransform(DPR, 0, 0, DPR, 0, 0);
  const ox = W / 2 - wordW / 2;
  const oy = H * 0.5 - wordH / 2;
  gg.fillStyle = 'rgba(217, 255, 77, 0.07)';
  const pad = 3 * CELL;
  for (let y = -pad; y < wordH + pad; y += CELL) {
    for (let x = -pad; x < wordW + pad; x += CELL) {
      gg.fillRect(ox + x - 1, oy + y - 1, 2, 2);
    }
  }
}

function frame(nowMs) {
  requestAnimationFrame(frame);
  const t = nowMs / 1000;
  const ox = W / 2 - wordW / 2;
  const oy = H * 0.5 - wordH / 2;
  const cx = wordW / 2;
  const cy = wordH / 2;
  const dox = cx + Math.cos(t * 0.4) * wordW * 0.42; // drifting wavefront origin
  const doy = cy + Math.sin(t * 0.53) * wordH * 0.5;

  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(gridLayer, 0, 0, W, H);
  ctx.font = wordFont;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(217, 255, 77, 0.04)';
  ctx.fillText(WORD, ox, oy + wordH / 2);

  for (let i = 0; i < cells.length; i++) {
    const x = cells[i][0];
    const y = cells[i][1];
    const d1 = Math.hypot(x - cx, y - cy);
    const d2 = Math.hypot(x - dox, y - doy);
    const w1 = 0.5 + 0.5 * Math.sin(d1 * WAVE_LENGTH - t * WAVE_SPEED);
    const w2 = 0.5 + 0.5 * Math.sin(d2 * WAVE_LENGTH * 1.15 - t * DRIFT_SPEED);
    const v = Math.max(w1 * 0.72, w2 * 0.9);
    const bucket = Math.min(BUCKETS - 1, Math.max(0, Math.floor(v * BUCKETS)));
    const angle = t * SPIN + v * TWIST + i * 0.37;
    const len = CELL * (0.4 + v * 0.52);
    const th = 1.6 + v * 2.4;
    ctx.save();
    ctx.translate(ox + x, oy + y);
    ctx.rotate(angle);
    ctx.globalAlpha = bucketAlpha[bucket];
    ctx.fillStyle = bucketColor[bucket];
    ctx.fillRect(-len / 2, -th / 2, len, th);
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  const label = `t ${t.toFixed(1)}s`;
  if (label !== tEl.textContent) tEl.textContent = label;
}

let resizeTimer = 0;
async function start() {
  try {
    await document.fonts.load("900 100px 'Mona Sans Var'");
  } catch (err) {
    // font load is best-effort; the sampling stack still works
  }
  build();
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(build, 220);
  });
  requestAnimationFrame(frame);
}
start();
