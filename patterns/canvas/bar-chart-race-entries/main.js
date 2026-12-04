/**
 * Bar chart race.
 *
 * The full ridership history is precomputed into a table; each frame reads a
 * fractional year off the clock and blends adjacent years with a smoothstep, so
 * bars grow in yearly beats and the whole run is a pure function of time. Ranks
 * come from the blended values, then ease to their new rows, and the axis rescales
 * toward the current leader. After the run the chart fades and restarts.
 */

// --- Tunables ---------------------------------------------------------------------------------
const YEAR0 = 2003; // first year of the run
const YEARS = 22; // integer years plotted (2003..2024)
const YEARS_PER_SECOND = 1.4; // how fast the race advances
const HOLD = 1.6; // seconds the finished race holds before fading
const FADE = 0.6; // seconds of fade at each end of the loop
const SERIES = [
  // name, base ridership (bn), compound growth per year
  ['New York', 2.9, -0.004],
  ['Tokyo', 3.6, 0.004],
  ['Moscow', 2.6, 0.01],
  ['São Paulo', 2.7, 0.002],
  ['Mexico City', 2.2, 0.006],
  ['Shanghai', 2.4, 0.052],
  ['Beijing', 2.0, 0.058],
  ['London', 1.5, 0.014],
  ['Delhi', 1.8, 0.066],
  ['Cairo', 1.2, 0.048],
];
const COLORS = ['#c05356', '#e2622f', '#e8904a', '#d4b45a', '#8fae5c', '#4f9e7f', '#3f8fa3', '#5a7fc0', '#7a6ab0', '#a25e93'];
const RANK_EASE = 7; // how quickly bars slide to their new rank row
const SCALE_EASE = 2.5; // how quickly the axis rescales to the leader
// ----------------------------------------------------------------------------------------------

const N = SERIES.length;
const RUN = YEARS / YEARS_PER_SECOND;
const LOOP = RUN + HOLD + FADE;
const INK = '#f2efe7';

const TAB = SERIES.map(([name, base, rate], si) => {
  const row = new Float64Array(YEARS + 1);
  for (let yi = 0; yi <= YEARS; yi++) {
    row[yi] =
      base * Math.exp(rate * yi) * (1 + 0.05 * Math.sin(yi * 1.7 + si * 2.1) + 0.03 * Math.sin(yi * 3.1 + si * 0.9));
  }
  return row;
});

const vals = new Float64Array(N);
const order = new Array(N);
const rankTarget = new Float64Array(N);
const dispRank = new Float64Array(N);
let scaleS = 0;
let started = false;
for (let i = 0; i < N; i++) order[i] = i;

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

let width = 1;
let height = 1;
let unit = 1;
let x0 = 0;
let chartW = 0;
let chartTop = 0;
let chartBot = 0;
let rowH = 0;
let barH = 0;
let railY = 0;
let readX = 0;
let nameW = [];

function layout() {
  width = Math.max(1, hero.clientWidth);
  height = Math.max(1, hero.clientHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  unit = Math.max(0.62, Math.min(1.3, Math.min(width / 1280, height / 720)));
  x0 = width * (width >= 920 ? 0.3 : 0.22);
  chartW = width * 0.95 - x0;
  chartTop = height * 0.34;
  chartBot = height * 0.84;
  rowH = (chartBot - chartTop) / N;
  barH = rowH * 0.62;
  railY = height * 0.905;
  readX = width - Math.round(width * 0.055);
  ctx.font = `600 ${Math.round(13 * unit)}px 'Inter Var'`;
  nameW = SERIES.map(([label]) => ctx.measureText(label).width);
}

function gridStep(scale) {
  for (const s of [0.5, 1, 2, 4, 5, 10]) {
    if (scale / s <= 5.2) return s;
  }
  return 20;
}

function render(now, dt) {
  const t = now / 1000;
  const tLocal = t % LOOP;
  const fade = Math.max(0, Math.min(1, tLocal / 0.5, (LOOP - tLocal) / FADE));
  const yf = Math.min(YEARS, tLocal * YEARS_PER_SECOND);
  const yearShown = YEAR0 + Math.min(YEARS, Math.floor(yf + 1e-6));

  let maxV = 0;
  for (let i = 0; i < N; i++) {
    vals[i] = valueAt(i, yf);
    if (vals[i] > maxV) maxV = vals[i];
  }
  order.sort((a, b) => vals[b] - vals[a]);
  for (let k = 0; k < N; k++) rankTarget[order[k]] = k;

  if (!started) {
    started = true;
    for (let i = 0; i < N; i++) dispRank[i] = rankTarget[i];
    scaleS = maxV;
  }
  const kR = 1 - Math.exp(-dt * RANK_EASE);
  const kS = 1 - Math.exp(-dt * SCALE_EASE);
  for (let i = 0; i < N; i++) dispRank[i] += (rankTarget[i] - dispRank[i]) * kR;
  scaleS += (maxV - scaleS) * kS;

  ctx.globalAlpha = fade;
  ctx.fillStyle = '#101318';
  ctx.fillRect(0, 0, width, height);

  // Ghost year
  ctx.fillStyle = INK;
  ctx.globalAlpha = fade * 0.08;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `200 ${Math.round(170 * unit)}px 'Mona Sans Var'`;
  ctx.fillText(String(yearShown), x0 + chartW * 0.6, chartTop + (chartBot - chartTop) * 0.42);

  // Gridlines and axis caption
  const step = gridStep(scaleS);
  ctx.globalAlpha = fade * 0.35;
  ctx.font = `500 ${Math.round(10.5 * unit)}px 'Inter Var'`;
  ctx.textBaseline = 'alphabetic';
  for (let gv = step; gv <= scaleS * 1.001; gv += step) {
    const gx = x0 + (gv / scaleS) * chartW;
    ctx.strokeStyle = 'rgba(242, 239, 231, 0.14)';
    ctx.beginPath();
    ctx.moveTo(gx, chartTop);
    ctx.lineTo(gx, chartBot);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillText(step < 1 ? gv.toFixed(1) : String(gv), gx, chartBot + 20 * unit);
  }
  ctx.globalAlpha = fade * 0.5;
  ctx.textAlign = 'left';
  ctx.fillText('annual ridership · billions', x0, chartTop - 14 * unit);

  // Bars
  ctx.textBaseline = 'middle';
  for (let i = 0; i < N; i++) {
    const y = chartTop + (dispRank[i] + 0.5) * rowH;
    const barW = Math.max(2, (vals[i] / scaleS) * chartW);
    ctx.globalAlpha = fade;
    ctx.fillStyle = COLORS[i];
    ctx.beginPath();
    ctx.roundRect(x0, y - barH / 2, barW, barH, 4 * unit);
    ctx.fill();
    ctx.fillStyle = '#f6f3ec';
    ctx.font = `600 ${Math.round(13 * unit)}px 'Inter Var'`;
    ctx.textAlign = 'left';
    ctx.fillText(SERIES[i][0], x0 + 14 * unit, y + 0.5);
    ctx.font = `500 ${Math.round(12 * unit)}px 'Inter Var'`;
    ctx.fillStyle = 'rgba(242, 239, 231, 0.78)';
    if (rankTarget[i] === 0) {
      ctx.fillStyle = '#ffd9c2';
    }
    ctx.fillText(`${vals[i].toFixed(1)} bn`, x0 + barW + 12 * unit, y + 0.5);
  }

  // Rail with playhead
  ctx.globalAlpha = fade * 0.3;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x0, railY);
  ctx.lineTo(x0 + chartW, railY);
  ctx.stroke();
  ctx.font = `500 ${Math.round(10 * unit)}px 'Inter Var'`;
  for (let yi = 0; yi <= YEARS; yi++) {
    const tx = x0 + (yi / YEARS) * chartW;
    const major = yi % 4 === 0;
    ctx.globalAlpha = fade * (major ? 0.55 : 0.3);
    ctx.beginPath();
    ctx.moveTo(tx, railY - (major ? 6 : 3) * unit);
    ctx.lineTo(tx, railY + (major ? 6 : 3) * unit);
    ctx.stroke();
    if (major) {
      ctx.textAlign = 'center';
      ctx.fillText(`'${String(YEAR0 + yi).slice(2)}`, tx, railY + 20 * unit);
    }
  }
  const hx = x0 + (yf / YEARS) * chartW;
  ctx.globalAlpha = fade * 0.18;
  ctx.fillStyle = '#ff5a1f';
  ctx.beginPath();
  ctx.arc(hx, railY, 10 * unit, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = fade;
  ctx.beginPath();
  ctx.arc(hx, railY, 4.5 * unit, 0, Math.PI * 2);
  ctx.fill();

  // Year readout
  ctx.globalAlpha = fade * 0.9;
  ctx.fillStyle = INK;
  ctx.font = `600 ${Math.round(22 * unit)}px 'Inter Var'`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`FY ${yearShown}`, readX, chartTop + 8 * unit);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function valueAt(si, yf) {
  const i0 = Math.min(YEARS - 1, Math.max(0, Math.floor(yf)));
  const p = Math.min(1, Math.max(0, yf - i0));
  const s = p * p * (3 - 2 * p);
  const a = TAB[si][i0];
  return a + (TAB[si][i0 + 1] - a) * s;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.25, Math.max(0.001, (now - last) / 1000));
  last = now;
  render(now, dt);
  requestAnimationFrame(frame);
}

try {
  await Promise.all([
    document.fonts.load('600 13px "Inter Var"'),
    document.fonts.load('500 12px "Inter Var"'),
    document.fonts.load("200 170px 'Mona Sans Var'"),
  ]);
} catch {
  /* fonts are optional */
}

new ResizeObserver(layout).observe(hero);
layout();
requestAnimationFrame(frame);
