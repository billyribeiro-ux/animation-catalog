/**
 * Block-stack loader. The whole run is a pure function of the clock: each stage schedules
 * twelve blocks to drop into the bottom row in a seeded shuffle order, the row flashes white
 * and clears when the stage completes, and the stage checklist, percentage and progress bar
 * all read off the same timeline. After the last stage it holds, then loops.
 */

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 12;
const ROWS = 12;
const STAGES = 6;
const STAGE_TIME = 1.3; // seconds a stage takes to lay its twelve blocks
const CLEAR_PAD = 0.75; // seconds from a stage's start to the next stage's start, minus stage time
const FALL = 0.32; // seconds a block spends falling
const FLASH = 0.22; // seconds the cleared row glows white
const INTRO = 0.25; // seconds of quiet before the first block
const OUTRO = 1.8; // seconds the finished board holds before the loop restarts
const STAGE_COLORS = ['#7c6cff', '#4aa8ff', '#2dd4bf', '#ffb454', '#ff6b57', '#4ade80'];
// ---------------------------------------------------------------------------------------------

const STEP = STAGE_TIME + CLEAR_PAD;
const CLEAR_AT_OFFSET = STAGE_TIME + FALL + 0.08; // when a stage's row flashes, relative to its start
const LOOP = INTRO + STAGES * STEP + OUTRO;
const stageStart = (i) => INTRO + i * STEP;

function seeded(n, seed) {
  const list = Array.from({ length: n }, (_, i) => i);
  let s = seed;
  for (let i = n - 1; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// timed events, all derived from the clock; nothing mutates between frames
const drops = [];
const clears = [];
for (let st = 0; st < STAGES; st++) {
  const t0 = stageStart(st);
  seeded(COLS, 11 + st * 7).forEach((col, k) => {
    drops.push({ at: t0 + 0.06 + (k * STAGE_TIME) / COLS, col, stage: st });
  });
  clears.push({ at: t0 + CLEAR_AT_OFFSET, stage: st });
}

const canvas = document.querySelector('[data-well]');
const ctx = canvas.getContext('2d');
const stageItems = [...document.querySelectorAll('[data-state]')];
const pctEl = document.querySelector('[data-pct]');
const barEl = document.querySelector('[data-bar]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);
let cell = 36;
let W = 0;
let H = 0;

function layout() {
  const size = Math.min(500, Math.floor(Math.min(window.innerWidth * 0.44, window.innerHeight * 0.66)));
  cell = Math.max(14, Math.floor(size / COLS));
  W = cell * COLS;
  H = cell * ROWS;
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener('resize', layout);
layout();

let lastPct = -1;

function syncDom(t) {
  let pct = 0;
  for (let st = 0; st < STAGES; st++) {
    pct += Math.max(0, Math.min(1, (t - stageStart(st)) / STAGE_TIME)) / STAGES;
    let label = 'pending';
    if (t >= clears[st].at + FLASH) label = 'done';
    else if (t >= stageStart(st)) label = 'running';
    if (stageItems[st].dataset.state !== label) {
      stageItems[st].dataset.state = label;
      stageItems[st].classList.remove('pending', 'running', 'done');
      stageItems[st].classList.add(label);
    }
  }
  const shown = Math.round(pct * 100);
  if (shown !== lastPct) {
    lastPct = shown;
    pctEl.textContent = `${shown}%`;
    barEl.style.transform = `scaleX(${pct.toFixed(3)})`;
  }
}

function draw(now) {
  const t = (now / 1000) % LOOP;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
  for (let cx = 1; cx < COLS; cx++) ctx.fillRect(cx * cell - 0.5, 0, 1, H);
  for (let cy = 1; cy < ROWS; cy++) ctx.fillRect(0, cy * cell - 0.5, W, 1);

  // placed and falling blocks; a block disappears when its stage's row flashes
  for (const drop of drops) {
    if (t < drop.at || t >= clears[drop.stage].at) continue;
    const landAt = drop.at + FALL;
    let row = ROWS - 1;
    let scaleY = 1;
    let scaleX = 1;
    if (t < landAt) {
      const p = (t - drop.at) / FALL;
      row = ROWS - 1 - (1 - p * p) * 1.9; // gravity: accelerating fall from above the well
    } else {
      const k = Math.min(1, (t - landAt) / 0.14);
      scaleY = 1 - 0.16 * (1 - k); // landing squash, easing back to full size
      scaleX = 1 + 0.1 * (1 - k);
    }
    const x = drop.col * cell + (cell * (1 - scaleX)) / 2 + 2;
    const y = row * cell + (cell * (1 - scaleY)) / 2 + 2;
    const w = (cell - 4) * scaleX;
    const h = (cell - 4) * scaleY;
    ctx.fillStyle = STAGE_COLORS[drop.stage];
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, Math.min(7, cell * 0.18));
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.beginPath();
    ctx.roundRect(x + 1, y + 1, w - 2, Math.max(2, h * 0.24), 4);
    ctx.fill();
  }

  // white flash across the row a stage just completed
  for (const clear of clears) {
    if (t < clear.at || t >= clear.at + FLASH) continue;
    const a = 1 - (t - clear.at) / FLASH;
    ctx.fillStyle = `rgba(255, 255, 255, ${(a * 0.95).toFixed(3)})`;
    ctx.beginPath();
    ctx.roundRect(1, (ROWS - 1) * cell + 1, W - 2, cell - 2, 6);
    ctx.fill();
  }

  syncDom(t);
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
