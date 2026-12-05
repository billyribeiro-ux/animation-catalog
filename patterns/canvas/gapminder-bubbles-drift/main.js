/**
 * Gapminder-style bubble scatter. The chart is a pure function of a clock: a year counter
 * sweeps from 1810 to 2024, each nation's income, life expectancy and population are eased
 * between hand-entered anchor decades, and the bubbles drift across log-linear axes. Nothing
 * is integrated per frame, so the sweep can warm-start, hold on the final year and loop
 * without carrying state.
 */

// --- Tunables ---------------------------------------------------------------------------------
const START_YEAR = 1810;
const END_YEAR = 2024;
const YEARS_PER_SECOND = 7; // sweep speed: years advanced per second
const HOLD = 2.4; // seconds resting on the final year before restarting
const WARMUP = 16.4; // seconds into the sweep when the page opens (about year 1925)
const ANCHORS = [1800, 1900, 1950, 1980, 2020]; // years the statistics are anchored to
const LIFE_MIN = 20;
const LIFE_MAX = 85;
const INCOME_MIN = 500;
const INCOME_MAX = 90000;
const REGION_COLORS = {
  Europe: '#7aa5ff',
  Americas: '#ffd166',
  Asia: '#ff8a5c',
  Africa: '#85dd8a',
  'Middle East': '#c99cff',
  Oceania: '#63d3ce',
};
// [name, region, income per anchor ($), life expectancy per anchor (years), population per anchor (millions)]
const NATIONS = [
  ['United Kingdom', 'Europe', [2100, 6400, 9500, 15500, 36000], [34, 47, 68, 74, 81], [10.5, 38, 50, 56, 67]],
  ['Germany', 'Europe', [1900, 5600, 6800, 16000, 38000], [32, 44, 67, 75, 81], [18, 56, 68, 78, 83]],
  ['France', 'Europe', [1800, 4900, 7500, 17000, 40000], [31, 45, 66, 76, 83], [27, 39, 42, 54, 67]],
  ['Sweden', 'Europe', [1700, 4600, 9000, 18000, 46000], [29, 50, 71, 77, 83], [2.4, 5.1, 7, 8.3, 10.4]],
  ['Spain', 'Europe', [1600, 3600, 4500, 12000, 32000], [29, 41, 63, 76, 83], [11, 19, 28, 38, 47]],
  ['Italy', 'Europe', [1600, 3300, 5400, 16000, 35000], [29, 41, 65, 75, 83], [18, 34, 47, 57, 59]],
  ['Russia', 'Europe', [1500, 2600, 4000, 11000, 25000], [25, 33, 63, 69, 72], [30, 90, 102, 139, 144]],
  ['United States', 'Americas', [2100, 8600, 13000, 24000, 55000], [33, 48, 68, 74, 79], [5.3, 76, 152, 230, 331]],
  ['Mexico', 'Americas', [1400, 2400, 3800, 8000, 18000], [26, 31, 50, 66, 75], [6, 14, 28, 68, 129]],
  ['Brazil', 'Americas', [1300, 2000, 3100, 7500, 15000], [27, 32, 50, 63, 76], [5.4, 18, 52, 121, 213]],
  ['China', 'Asia', [1300, 1200, 900, 1600, 17000], [29, 32, 41, 62, 78], [330, 400, 544, 982, 1412]],
  ['India', 'Asia', [1200, 1200, 1100, 1500, 7200], [25, 27, 36, 53, 70], [170, 280, 359, 696, 1380]],
  ['Japan', 'Asia', [1600, 2300, 3800, 15000, 40000], [33, 40, 62, 77, 85], [31, 45, 83, 117, 126]],
  ['South Korea', 'Asia', [1200, 1200, 1300, 5000, 36000], [26, 28, 45, 66, 83], [9, 12, 20, 38, 52]],
  ['Indonesia', 'Asia', [1000, 1300, 1300, 2100, 11000], [26, 30, 40, 56, 72], [12, 38, 68, 148, 273]],
  ['Bangladesh', 'Asia', [1000, 1000, 900, 1000, 5600], [24, 26, 33, 48, 73], [25, 35, 46, 80, 169]],
  ['Pakistan', 'Asia', [1000, 1000, 1000, 1300, 5900], [25, 27, 35, 51, 69], [18, 24, 39, 79, 221]],
  ['Turkey', 'Middle East', [1300, 1800, 2600, 6500, 24000], [26, 32, 48, 61, 78], [8, 14, 21, 45, 84]],
  ['Iran', 'Middle East', [1000, 1300, 2400, 6800, 18000], [26, 30, 40, 57, 77], [6, 10, 17, 39, 84]],
  ['Saudi Arabia', 'Middle East', [900, 1000, 2200, 22000, 46000], [25, 28, 40, 63, 75], [2, 2.4, 4, 9, 35]],
  ['Qatar', 'Middle East', [900, 1100, 4000, 55000, 70000], [26, 30, 50, 70, 80], [0.02, 0.03, 0.05, 0.6, 2.9]],
  ['Egypt', 'Africa', [1000, 1100, 1400, 3100, 10000], [26, 31, 41, 55, 72], [4, 9, 21, 42, 102]],
  ['Nigeria', 'Africa', [900, 900, 1100, 1800, 5000], [24, 26, 34, 47, 55], [12, 25, 39, 71, 206]],
  ['Ethiopia', 'Africa', [800, 800, 800, 900, 2300], [23, 25, 31, 42, 66], [6, 11, 19, 37, 115]],
  ['Kenya', 'Africa', [800, 900, 1000, 1600, 4400], [23, 25, 36, 56, 66], [2, 3, 6, 17, 54]],
  ['South Africa', 'Africa', [1100, 1600, 2900, 6500, 12000], [27, 33, 47, 60, 65], [2, 5, 13, 28, 59]],
  ['Australia', 'Oceania', [1800, 7500, 11000, 19000, 48000], [34, 52, 69, 75, 83], [0.5, 3.8, 8.3, 14.9, 25.7]],
  ['New Zealand', 'Oceania', [1700, 6300, 10000, 17000, 42000], [33, 51, 69, 75, 82], [0.1, 0.8, 1.9, 3.1, 5.1]],
];
const GRID_INCOME = [500, 1000, 2000, 5000, 10000, 20000, 50000];
const GRID_LIFE = [20, 30, 40, 50, 60, 70, 80];
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const yearEl = document.querySelector('[data-year]');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const count = NATIONS.length;
const nations = NATIONS.map(([name, region, income, life, pop]) => ({
  name,
  color: REGION_COLORS[region],
  income,
  life,
  pop,
}));
const scratch = {
  income: new Float64Array(count),
  life: new Float64Array(count),
  pop: new Float64Array(count),
  x: new Float64Array(count),
  y: new Float64Array(count),
  r: new Float64Array(count),
};
const order = new Array(count);
for (let i = 0; i < count; i++) order[i] = i;

const plot = { x: 0, y: 0, w: 0, h: 0 };
let width = 1;
let height = 1;
let unit = 1;
let rScale = 1;
let axisLabelY = 0;
const labelW = new Float64Array(count);
let lastShownYear = -1;

const LX0 = Math.log10(INCOME_MIN);
const LX1 = Math.log10(INCOME_MAX);

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.7, Math.min(1.25, Math.min(width / 1280, height / 720)));
  plot.x = Math.round(width * 0.055);
  plot.y = Math.round(height * 0.3);
  plot.w = width - plot.x - Math.round(width * 0.07);
  plot.h = height - plot.y - Math.round(height * 0.14);
  rScale = Math.max(0.8, Math.min(plot.w, plot.h) / 420);
  // Keep the y-axis note clear of the intro copy, which owns the plot's top-left corner.
  axisLabelY = plot.y + 18;
  const copyRect = document.querySelector('.copy').getBoundingClientRect();
  const copyBottom = copyRect.bottom - hero.getBoundingClientRect().top;
  if (copyBottom + 22 > axisLabelY) axisLabelY = Math.round(copyBottom + 22);
  ctx.font = `600 ${Math.round(11 * unit)}px "Inter Var"`;
  for (let i = 0; i < count; i++) labelW[i] = ctx.measureText(nations[i].name).width;
}

// Smooth interpolation of an anchored series at an arbitrary year.
function series(values, year) {
  if (year <= ANCHORS[0]) return values[0];
  const last = ANCHORS.length - 1;
  if (year >= ANCHORS[last]) return values[last];
  let k = 0;
  while (year > ANCHORS[k + 1]) k++;
  const u = (year - ANCHORS[k]) / (ANCHORS[k + 1] - ANCHORS[k]);
  const e = u * u * (3 - 2 * u);
  return values[k] + (values[k + 1] - values[k]) * e;
}

function draw(nowMs) {
  const sweep = (END_YEAR - START_YEAR) / YEARS_PER_SECOND;
  const loop = sweep + HOLD;
  const time = (nowMs / 1000 + WARMUP) % loop;
  const year = Math.min(END_YEAR, START_YEAR + time * YEARS_PER_SECOND);
  const shownYear = Math.round(year);
  if (shownYear !== lastShownYear) {
    yearEl.textContent = String(shownYear);
    lastShownYear = shownYear;
  }

  // Sample every nation at this year and map to the plot.
  for (let i = 0; i < count; i++) {
    const n = nations[i];
    const income = series(n.income, year);
    scratch.income[i] = income;
    scratch.life[i] = series(n.life, year);
    scratch.pop[i] = series(n.pop, year);
    scratch.x[i] = plot.x + ((Math.log10(income) - LX0) / (LX1 - LX0)) * plot.w;
    scratch.y[i] = plot.y + plot.h - ((scratch.life[i] - LIFE_MIN) / (LIFE_MAX - LIFE_MIN)) * plot.h;
    scratch.r[i] = Math.max(2.2, Math.sqrt(scratch.pop[i]) * rScale);
  }
  order.sort((a, b) => scratch.pop[b] - scratch.pop[a]);

  ctx.clearRect(0, 0, width, height);

  // Grid.
  ctx.lineWidth = 1;
  ctx.font = `500 ${Math.round(11 * unit)}px "Inter Var"`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let g = 0; g < GRID_INCOME.length; g++) {
    const v = GRID_INCOME[g];
    const gx = plot.x + ((Math.log10(v) - LX0) / (LX1 - LX0)) * plot.w;
    ctx.strokeStyle = 'rgba(148, 160, 190, 0.13)';
    ctx.beginPath();
    ctx.moveTo(gx, plot.y);
    ctx.lineTo(gx, plot.y + plot.h);
    ctx.stroke();
    ctx.fillStyle = '#6f7890';
    const label = v >= 1000 ? `$${v / 1000}k` : `$${v}`;
    ctx.fillText(label, gx, plot.y + plot.h + 10);
  }
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let g = 0; g < GRID_LIFE.length; g++) {
    const v = GRID_LIFE[g];
    const gy = plot.y + plot.h - ((v - LIFE_MIN) / (LIFE_MAX - LIFE_MIN)) * plot.h;
    ctx.strokeStyle = 'rgba(148, 160, 190, 0.1)';
    ctx.beginPath();
    ctx.moveTo(plot.x, gy);
    ctx.lineTo(plot.x + plot.w, gy);
    ctx.stroke();
    ctx.fillStyle = '#6f7890';
    ctx.fillText(`${v} yrs`, plot.x - 10, gy);
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#6f7890';
  ctx.font = `500 ${Math.round(11.5 * unit)}px "Inter Var"`;
  ctx.fillText('Life expectancy at birth ↑', plot.x + 12, axisLabelY);
  ctx.textAlign = 'right';
  ctx.fillText('Income per person, log scale →', plot.x + plot.w - 12, plot.y + plot.h - 12);

  // Bubbles, largest first so the small ones stay visible.
  for (let o = 0; o < count; o++) {
    const i = order[o];
    ctx.globalAlpha = 0.78;
    ctx.fillStyle = nations[i].color;
    ctx.beginPath();
    ctx.arc(scratch.x[i], scratch.y[i], scratch.r[i], 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.95;
    ctx.strokeStyle = nations[i].color;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Country labels on the biggest bubbles that have room.
  const placed = [];
  let labelled = 0;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${Math.round(11 * unit)}px "Inter Var"`;
  for (let o = 0; o < count && labelled < 8; o++) {
    const i = order[o];
    const r = scratch.r[i];
    if (r < 13 || r * 1.85 < labelW[i]) continue;
    const lx = Math.min(Math.max(scratch.x[i], plot.x + labelW[i] / 2 + 4), plot.x + plot.w - labelW[i] / 2 - 4);
    const ly = scratch.y[i];
    let clear = true;
    for (let p = 0; p < placed.length; p++) {
      const box = placed[p];
      if (Math.abs(box[0] - lx) < (box[2] + labelW[i]) / 2 + 6 && Math.abs(box[1] - ly) < 15) {
        clear = false;
        break;
      }
    }
    if (!clear) continue;
    placed.push([lx, ly, labelW[i]]);
    ctx.fillStyle = 'rgba(10, 14, 24, 0.72)';
    ctx.fillText(nations[i].name, lx + 0.7, ly + 0.7);
    ctx.fillStyle = '#f4f1ea';
    ctx.fillText(nations[i].name, lx, ly);
    labelled++;
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function frame(nowMs) {
  draw(nowMs);
  requestAnimationFrame(frame);
}

layout();
const ready = [
  '500 12px "Inter Var"',
  '600 11px "Inter Var"',
  '400 16px "Inter Var"',
].map((f) => document.fonts.load(f));
Promise.all(ready).then(() => {
  layout();
  draw(0);
});
requestAnimationFrame(frame);

new ResizeObserver(layout).observe(hero);
