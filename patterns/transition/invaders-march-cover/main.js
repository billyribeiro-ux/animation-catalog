/**
 * Invaders march cover. On launch, a formation of pixel invaders steps down the screen in
 * classic two-frame shuffle: a dark backdrop descends with it, so the leading row of sprites
 * becomes the edge of a cover that hides the whole scene. Once the cover seals the viewport
 * the scene swaps behind it, and the formation keeps marching until it exits the bottom,
 * revealing the new view. A reset control restores the first view for another run.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 10; // invaders per row
const ROWS = 5; // rows in the formation
const BEAT = 0.1; // seconds per march step
const STEP_Y = 40; // px the formation drops each beat
const SWAY = 24; // px the formation shifts sideways each beat
const SPRITE_SCALE = 4; // canvas px per sprite pixel
const SEED = 11; // deterministic starfield
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-march]');
const ctx = canvas.getContext('2d');
const viewA = document.querySelector('#view-a');
const viewB = document.querySelector('#view-b');
const start = document.querySelector('[data-start]');
const reset = document.querySelector('[data-reset]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
const SQUID = {
  a: ['00011000', '00111100', '01111110', '11011011', '11111111', '01011010', '10000001', '01000010'],
  b: ['00011000', '00111100', '01111110', '11011011', '11111111', '00100100', '01011010', '10100101'],
};
const CRAB = {
  a: ['00100000100', '00010001000', '00111111100', '01101110110', '11111111111', '10111111101', '10100000101', '00011011000'],
  b: ['00100000100', '10010001001', '10111111101', '11101110111', '11111111111', '01111111110', '00100000100', '01000000010'],
};
const OCTO = {
  a: ['000011110000', '001111111100', '011111111110', '111011110111', '111111111111', '000110011000', '001101101100', '110000000011'],
  b: ['000011110000', '001111111100', '011111111110', '111011110111', '111111111111', '001100001100', '011001100110', '001100001100'],
};
const ROW_SPRITES = [SQUID, CRAB, CRAB, OCTO, OCTO];
const ROW_COLORS = ['#5eea7a', '#5ad1ff', '#5ad1ff', '#c48aff', '#c48aff'];

let W = 1;
let H = 1;
let sprites = []; // sprites[row][frame] -> offscreen canvas
let stars = [];
let colGap = 0;
let rowGap = 64;
let spriteH = 0;
let formationH = 0;
let mode = 'idle'; // 'idle' | 'marching'
let t0 = 0;
let covered = false;

let seed = SEED;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function buildSprite(map, color) {
  const c = document.createElement('canvas');
  c.width = map[0].length * SPRITE_SCALE;
  c.height = map.length * SPRITE_SCALE;
  const g = c.getContext('2d');
  g.fillStyle = color;
  map.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] === '1') g.fillRect(x * SPRITE_SCALE, y * SPRITE_SCALE, SPRITE_SCALE, SPRITE_SCALE);
    }
  });
  return c;
}

function layout() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  sprites = ROW_SPRITES.map((map, r) => [
    buildSprite(map.a, ROW_COLORS[r]),
    buildSprite(map.b, ROW_COLORS[r]),
  ]);
  colGap = W / COLS;
  spriteH = sprites[0][0].height;
  rowGap = Math.max(58, Math.min(72, H / 11));
  formationH = (ROWS - 1) * rowGap + spriteH;
  seed = SEED;
  stars = [];
  for (let i = 0; i < 120; i++) {
    stars.push({ x: rnd() * W, y: rnd() * H, r: 0.6 + rnd() * 1.4, ph: rnd() * Math.PI * 2 });
  }
}

function swapViews() {
  viewA.style.visibility = 'hidden';
  viewB.style.visibility = 'visible';
}

function restoreViews() {
  viewA.style.visibility = 'visible';
  viewB.style.visibility = 'hidden';
}

function drawBackdrop(bottomPx, nowMs) {
  if (bottomPx <= 0) return;
  const grad = ctx.createLinearGradient(0, 0, 0, bottomPx);
  grad.addColorStop(0, '#090a12');
  grad.addColorStop(1, '#131830');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, bottomPx);
  for (const s of stars) {
    if (s.y > bottomPx - 4) continue;
    ctx.globalAlpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(nowMs * 0.002 + s.ph));
    ctx.fillStyle = '#cdd6ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(94,234,122,0.9)';
  ctx.fillRect(0, bottomPx - 3, W, 3);
  ctx.fillStyle = 'rgba(94,234,122,0.22)';
  ctx.fillRect(0, bottomPx, W, 14);
}

function frame(nowMs) {
  ctx.clearRect(0, 0, W, H);
  if (mode === 'marching') {
    const beats = Math.floor((nowMs - t0) / (BEAT * 1000));
    const top = -formationH - 90 + beats * STEP_Y;
    const sway = (beats % 2 === 0 ? -1 : 1) * SWAY;
    const frameIdx = beats % 2;
    const bottom = top + formationH;
    drawBackdrop(Math.min(H, bottom + 26), nowMs);
    for (let r = 0; r < ROWS; r++) {
      const py = top + r * rowGap;
      if (py + spriteH < 0 || py > H) continue;
      const sprite = sprites[r][frameIdx];
      const offX = (colGap - sprite.width) / 2;
      for (let c = 0; c < COLS; c++) {
        ctx.drawImage(sprite, sway + c * colGap + offX, py);
      }
    }
    if (!covered && bottom >= H) {
      covered = true;
      swapViews();
    }
    if (top > H + 60) {
      mode = 'idle';
      ctx.clearRect(0, 0, W, H);
    }
  }
  requestAnimationFrame(frame);
}

start.addEventListener('click', () => {
  if (mode === 'marching') return;
  mode = 'marching';
  covered = false;
  t0 = performance.now();
});

reset.addEventListener('click', () => {
  mode = 'idle';
  covered = false;
  restoreViews();
  ctx.clearRect(0, 0, W, H);
});

layout();
window.addEventListener('resize', layout);
requestAnimationFrame(frame);
