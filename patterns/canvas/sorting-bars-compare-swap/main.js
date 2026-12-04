/**
 * Bubble sort, bar by bar. Each loop iteration shuffles a seeded array, replays the exact
 * comparison/swap schedule of bubble sort over a fixed window, then celebrates the sorted
 * run with a green sweep and scrambles into the next race. Bars chase their array value with
 * an exponential ease, so swaps read as two bars crossing, and the compared pair is held
 * lit until the next comparison. The sim advances in fixed sub-steps, so low frame rates
 * never slow the schedule.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BARS = 40; // bars in the array
const SORT_TIME = 5.5; // seconds one sort takes, however many ops it needs
const CELEBRATE = 1.8; // seconds the sorted sweep takes
const SHUFFLE = 1.0; // seconds spent scrambling into the next race
const WARMUP = 1.6; // seconds into the race when the page opens
const CHASE = 16; // per-second rate at which bar heights chase their array value
const BASE = '#e6e1d3';
const HOT = '#ff5a1f';
const DONE = '#57c48f';
const DIM = '#8b93a6';
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const cmpEl = document.querySelector('[data-cmp]');
const swpEl = document.querySelector('[data-swp]');
const passEl = document.querySelector('[data-pass]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const LOOP = SORT_TIME + CELEBRATE + SHUFFLE;
const n = BARS;
const plot = { x: 0, y: 0, w: 0, h: 0 };
let width = 1;
let height = 1;
let unit = 1;

function seededValues(seed) {
  let s = (Math.abs(seed) * 7919 + 13) % 2147483647;
  if (s === 0) s = 1;
  const arr = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    s = (s * 48271) % 2147483647;
    arr[i] = 0.16 + (s / 2147483647) * 0.84;
  }
  return arr;
}

// Replay bubble sort once and record every comparison and swap, with running counters.
function bubbleOps(values) {
  const arr = Float64Array.from(values);
  const ops = [];
  let cmp = 0;
  let swaps = 0;
  let lastPass = 0;
  for (let i = 0; i < n - 1; i++) {
    let swapped = false;
    for (let j = 0; j < n - 1 - i; j++) {
      cmp++;
      ops.push({ t: 'c', j, cmp, swaps, pass: i + 1 });
      if (arr[j] > arr[j + 1]) {
        const tmp = arr[j];
        arr[j] = arr[j + 1];
        arr[j + 1] = tmp;
        swaps++;
        swapped = true;
        ops.push({ t: 's', j, cmp, swaps, pass: i + 1 });
      }
    }
    lastPass = i + 1;
    if (!swapped) break;
  }
  return { ops, totalCmp: cmp, totalSwaps: swaps, lastPass };
}

const state = {
  loop: -1,
  ops: [],
  applied: 0,
  arr: new Float64Array(n),
  disp: new Float64Array(n),
  phase: 'sorting',
  activePair: -1,
  cmp: 0,
  swaps: 0,
  pass: 0,
};
const nextValues = new Float64Array(n);

function enterLoop(loop) {
  state.loop = loop;
  const values = seededValues(loop);
  const run = bubbleOps(values);
  state.ops = run.ops;
  state.arr.set(values);
  state.disp.set(values);
  state.applied = 0;
  state.cmp = 0;
  state.swaps = 0;
  state.pass = 0;
}

function pad(value, len) {
  return String(Math.max(0, Math.round(value))).padStart(len, '0');
}

let lastStats = '';

function draw(nowMs) {
  const tt = (nowMs / 1000 + WARMUP) % LOOP;
  const loop = Math.floor((nowMs / 1000 + WARMUP) / LOOP);
  if (loop !== state.loop) enterLoop(loop);
  const { ops } = state;

  state.phase = 'sorting';
  state.activePair = -1;
  if (tt < SORT_TIME) {
    const target = Math.min(ops.length, Math.floor((tt / SORT_TIME) * ops.length));
    while (state.applied < target) {
      const op = ops[state.applied];
      if (op.t === 's') {
        const tmp = state.arr[op.j];
        state.arr[op.j] = state.arr[op.j + 1];
        state.arr[op.j + 1] = tmp;
      }
      state.applied++;
    }
    if (state.applied < ops.length) {
      const op = ops[state.applied];
      state.activePair = op.j;
      state.cmp = op.cmp;
      state.swaps = op.swaps;
      state.pass = op.pass;
    } else if (ops.length > 0) {
      const op = ops[ops.length - 1];
      state.cmp = op.cmp;
      state.swaps = op.swaps;
      state.pass = op.pass;
    }
  } else if (tt < SORT_TIME + CELEBRATE) {
    while (state.applied < ops.length) {
      const op = ops[state.applied];
      if (op.t === 's') {
        const tmp = state.arr[op.j];
        state.arr[op.j] = state.arr[op.j + 1];
        state.arr[op.j + 1] = tmp;
      }
      state.applied++;
    }
    state.phase = 'sorted';
    if (ops.length > 0) {
      const op = ops[ops.length - 1];
      state.cmp = op.cmp;
      state.swaps = op.swaps;
      state.pass = op.pass;
    }
  } else {
    nextValues.set(seededValues(loop + 1));
    state.arr.set(nextValues);
    state.phase = 'shuffling';
    state.pass = 0;
  }

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#14161d';
  ctx.fillRect(0, 0, width, height);

  // Bars chase the array so swaps read as two bars crossing.
  const k = 1 - Math.exp(-CHASE * frameDt);
  const slot = plot.w / n;
  const barW = Math.max(2, slot * 0.62);
  const sweep = state.phase === 'sorted' ? (tt - SORT_TIME) / CELEBRATE : 0;
  const sweepEnd = sweep * (n + 10) - 5;
  ctx.fillStyle = 'rgba(230, 225, 211, 0.14)';
  ctx.fillRect(plot.x, plot.y + plot.h + 8 * unit, plot.w, 1);

  for (let i = 0; i < n; i++) {
    state.disp[i] += (state.arr[i] - state.disp[i]) * k;
    const h = Math.max(3, state.disp[i] * plot.h);
    const x = plot.x + i * slot + (slot - barW) / 2;
    const y = plot.y + plot.h - h;
    let color = BASE;
    if (state.phase === 'sorted') {
      const d = i - sweepEnd;
      color = d < 0 ? DONE : BASE;
    } else if (state.phase === 'sorting' && (i === state.activePair || i === state.activePair + 1)) {
      color = HOT;
    }
    ctx.fillStyle = color;
    ctx.fillRect(x, y, barW, h);
    if (state.phase === 'sorting' && (i === state.activePair || i === state.activePair + 1)) {
      ctx.beginPath();
      ctx.moveTo(x + barW / 2 - 5 * unit, y - 12 * unit);
      ctx.lineTo(x + barW / 2 + 5 * unit, y - 12 * unit);
      ctx.lineTo(x + barW / 2, y - 5 * unit);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Readouts.
  const statsKey = `${state.phase}|${state.cmp}|${state.swaps}|${state.pass}`;
  if (statsKey !== lastStats) {
    lastStats = statsKey;
    cmpEl.textContent = pad(state.cmp, 4);
    swpEl.textContent = pad(state.swaps, 4);
    passEl.textContent = state.phase === 'shuffling' ? '\u2014' : pad(state.pass, 2);
  }
  ctx.font = `500 ${Math.round(12 * unit)}px ${MONO}`;
  ctx.fillStyle = DIM;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const label =
    state.phase === 'sorting'
      ? 'sorting'
      : state.phase === 'sorted'
        ? 'sorted \u2014 sweep'
        : 'reshuffling';
  ctx.fillText(label, plot.x, plot.y - 14 * unit);
  ctx.textAlign = 'right';
  ctx.fillText(
    `bubble sort · ${n} bars · O(n\u00b2)`,
    plot.x + plot.w,
    plot.y - 14 * unit
  );
  ctx.textAlign = 'left';
}

let frameDt = 1 / 60;
let lastNow = 0;
function frame(nowMs) {
  frameDt = Math.min(0.1, Math.max(0.001, (nowMs - lastNow) / 1000));
  lastNow = nowMs;
  draw(nowMs);
  requestAnimationFrame(frame);
}

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.25, Math.min(width / 1280, height / 720)));
  plot.x = Math.round(width * 0.08);
  plot.y = Math.round(height * 0.4);
  plot.w = Math.round(width * 0.84);
  plot.h = Math.round(height * 0.42);
}

layout();
enterLoop(0);
draw(0);
const ready = ['400 16px "Inter Var"', '500 13px "Inter Var"'].map((f) => document.fonts.load(f));
Promise.all(ready).then(() => {
  layout();
  draw(0);
});
requestAnimationFrame(frame);

new ResizeObserver(layout).observe(hero);
