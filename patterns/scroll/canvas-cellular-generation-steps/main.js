/**
 * The Great Fleet — a pinned Game of Life board, one generation per scroll step.
 *
 * A 40%-full random soup floods a 96 x 54 torus and is simulated once at load for STEPS
 * generations, every generation cached together with per-cell age and time-since-death maps.
 * Scroll progress quantises into those cached states. Three chapters read across the track:
 * Ignition (the white-hot soup), The Burn (the rule prunes chaos, ember trails glow where
 * cells were lost) and Aftermath (a cold reef of still lifes with the surviving glider
 * fleet still sailing). Cells are coloured by age — newborn cream, young amber, mature
 * coral, stable ice blue — and a population sparkline under the board plots the whole run
 * with a playhead at the current generation. The page is a pure function of progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 96;
const ROWS = 54;
const STEPS = 240; // generations simulated and cached at load
const SEED = 94; // prng seed for the initial soup (chosen so the three stops read well)
const SOUP_FILL = 0.4; // fraction of cells alive at generation 0
const TRAIL_GENS = 24; // how long a dead cell glows as an ember
const AGE_YOUNG = 6; // age <= this counts as young (amber)
const AGE_MATURE = 32; // age <= this counts as mature (coral), older is stable (ice)
const COLOR_BG_TOP = '#0d1526';
const COLOR_BG_BOTTOM = '#0a1120';
const COLOR_GRID = 'rgba(150, 180, 235, 0.10)';
const COLOR_BORDER = 'rgba(170, 195, 255, 0.28)';
const COLOR_EMBER = [255, 93, 58];
const COLOR_NEWBORN = [255, 240, 206];
const COLOR_YOUNG = [255, 192, 97];
const COLOR_MATURE = [255, 122, 69];
const COLOR_STABLE = [82, 185, 255];
const COLOR_INK = '#e9efff';
const COLOR_MUTED = 'rgba(127, 146, 184, 0.9)';
const COLOR_ACCENT = '#ff7a45';
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const ctx = canvas.getContext('2d');
const genReadout = document.querySelector('[data-gen]');
const popReadout = document.querySelector('[data-pop]');
const phaseNum = document.querySelector('[data-phase-num]');
const phaseName = document.querySelector('[data-phase-name]');
const phaseLine = document.querySelector('[data-phase-line]');
const swatches = {
  newborn: `rgb(${COLOR_NEWBORN.join(',')})`,
  young: `rgb(${COLOR_YOUNG.join(',')})`,
  mature: `rgb(${COLOR_MATURE.join(',')})`,
  stable: `rgb(${COLOR_STABLE.join(',')})`,
  ember: `rgba(${COLOR_EMBER.join(',')},0.8)`,
};
document.querySelectorAll('[data-swatch]').forEach((el) => {
  const c = swatches[el.dataset.swatch];
  if (c) el.style.background = c;
});

const PHASES = [
  {
    until: 72,
    num: 'I',
    name: 'Ignition',
    line: 'A random soup floods 40% of the torus. Each scroll step fires exactly one generation of the rule.',
  },
  {
    until: 176,
    num: 'II',
    name: 'The Burn',
    line: 'Overcrowding starves, isolation dies. Embers mark everything the last 24 generations consumed as the soup collapses.',
  },
  {
    until: Infinity,
    num: 'III',
    name: 'Aftermath',
    line: 'Still lifes hold fast, oscillators keep pulsing, and the surviving gliders — the great fleet — sail on across a quieting sea.',
  },
];

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// --- Simulation --------------------------------------------------------------------------------
function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seedSoup() {
  const rnd = mulberry32(SEED);
  const g = new Uint8Array(COLS * ROWS);
  for (let i = 0; i < g.length; i++) g[i] = rnd() < SOUP_FILL ? 1 : 0;
  return g;
}

function stepGeneration(g) {
  const n = new Uint8Array(COLS * ROWS);
  for (let y = 0; y < ROWS; y++) {
    const ym = (y - 1 + ROWS) % ROWS;
    const yp = (y + 1) % ROWS;
    for (let x = 0; x < COLS; x++) {
      const xm = (x - 1 + COLS) % COLS;
      const xp = (x + 1) % COLS;
      const sum =
        g[ym * COLS + xm] + g[ym * COLS + x] + g[ym * COLS + xp] +
        g[y * COLS + xm] + g[y * COLS + xp] +
        g[yp * COLS + xm] + g[yp * COLS + x] + g[yp * COLS + xp];
      const i = y * COLS + x;
      n[i] = g[i] ? (sum === 2 || sum === 3 ? 1 : 0) : sum === 3 ? 1 : 0;
    }
  }
  return n;
}

// Cache every generation plus its age map (continuous-alive count, capped) and its trail map
// (generations since last alive, capped at TRAIL_GENS).
const states = [];
const ages = [];
const trails = [];
const populations = new Uint16Array(STEPS);
let maxPopulation = 1;
{
  let g = seedSoup();
  let prevAge = null;
  let prevTrail = null;
  for (let gen = 0; gen < STEPS; gen++) {
    states.push(g);
    const age = new Uint8Array(COLS * ROWS);
    const trail = new Uint8Array(COLS * ROWS);
    let sum = 0;
    for (let i = 0; i < g.length; i++) {
      const alive = g[i];
      if (alive) sum++;
      age[i] = alive ? Math.min(AGE_MATURE + 1, (prevAge ? prevAge[i] : 0) + 1) : 0;
      trail[i] = alive ? 0 : Math.min(TRAIL_GENS, (prevTrail ? prevTrail[i] : TRAIL_GENS) + 1);
    }
    ages.push(age);
    trails.push(trail);
    populations[gen] = sum;
    if (sum > maxPopulation) maxPopulation = sum;
    prevAge = age;
    prevTrail = trail;
    g = stepGeneration(g);
  }
}

// Deterministic per-cell brightness jitter so the white-hot genesis field shimmers.
function jitter(x, y) {
  const h = ((x * 73856093) ^ (y * 19349663)) >>> 0;
  return 0.82 + ((h % 997) / 997) * 0.36;
}

function bandColor(age, j) {
  const c = age <= 1 ? COLOR_NEWBORN : age <= AGE_YOUNG ? COLOR_YOUNG : age <= AGE_MATURE ? COLOR_MATURE : COLOR_STABLE;
  const r = Math.min(255, Math.round(c[0] * j));
  const g = Math.min(255, Math.round(c[1] * j));
  const b = Math.min(255, Math.round(c[2] * j));
  return `rgb(${r},${g},${b})`;
}

// --- Layout / drawing --------------------------------------------------------------------------
let width = 2;
let height = 2;
let boardX = 0;
let boardY = 0;
let cell = 8;
let sparkX = 0;
let sparkY = 0;
let sparkW = 0;
let sparkH = 40;

function layout() {
  width = Math.max(2, window.innerWidth);
  height = Math.max(2, window.innerHeight);
  canvas.width = Math.round(width * DPR);
  canvas.height = Math.round(height * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const left = Math.min(width * 0.36, 560);
  const availW = width - left - Math.max(48, width * 0.05);
  const topPad = 60;
  const bottomPad = 84;
  const sparkBlock = sparkH + 42;
  const availH = height - topPad - bottomPad - sparkBlock;
  cell = Math.max(4, Math.floor(Math.min(availW / COLS, availH / ROWS)));
  boardX = Math.round(left + (availW - cell * COLS) / 2);
  boardY = Math.round(topPad + (availH - cell * ROWS) / 2);
  sparkX = boardX;
  sparkY = boardY + cell * ROWS + 36;
  sparkW = cell * COLS;
}

function drawBoardFrame() {
  const bw = cell * COLS;
  const bh = cell * ROWS;
  const grad = ctx.createLinearGradient(0, boardY, 0, boardY + bh);
  grad.addColorStop(0, COLOR_BG_TOP);
  grad.addColorStop(1, COLOR_BG_BOTTOM);
  ctx.fillStyle = grad;
  ctx.fillRect(boardX, boardY, bw, bh);
  // faint grid dots at intersections
  ctx.fillStyle = COLOR_GRID;
  for (let y = 0; y <= ROWS; y++) {
    const py = boardY + y * cell;
    for (let x = 0; x <= COLS; x++) {
      ctx.fillRect(boardX + x * cell, py, 1, 1);
    }
  }
  ctx.strokeStyle = COLOR_BORDER;
  ctx.lineWidth = 1;
  ctx.strokeRect(boardX - 0.5, boardY - 0.5, bw + 1, bh + 1);
  // corner ticks
  ctx.strokeStyle = 'rgba(233, 239, 255, 0.4)';
  const t = 9;
  const corners = [
    [boardX, boardY, 1, 1],
    [boardX + bw, boardY, -1, 1],
    [boardX, boardY + bh, 1, -1],
    [boardX + bw, boardY + bh, -1, -1],
  ];
  ctx.beginPath();
  for (const [cx, cy, sx, sy] of corners) {
    ctx.moveTo(cx + sx * 3, cy + sy * 3);
    ctx.lineTo(cx + sx * (3 + t), cy + sy * 3);
    ctx.moveTo(cx + sx * 3, cy + sy * 3);
    ctx.lineTo(cx + sx * 3, cy + sy * (3 + t));
  }
  ctx.stroke();
}

function drawGeneration(gen) {
  drawBoardFrame();
  const age = ages[gen];
  const trail = trails[gen];
  const s = Math.max(2, cell - 1);
  const off = (cell - s) / 2;
  for (let y = 0; y < ROWS; y++) {
    const py = boardY + y * cell;
    for (let x = 0; x < COLS; x++) {
      const i = y * COLS + x;
      const a = age[i];
      const px = boardX + x * cell;
      if (a > 0) {
        ctx.fillStyle = bandColor(a, jitter(x, y));
        ctx.fillRect(px + off, py + off, s, s);
        if (a === 1 && cell >= 6) {
          ctx.fillStyle = 'rgba(255,255,244,0.95)';
          const c = Math.max(2, Math.round(cell * 0.32));
          ctx.fillRect(px + (cell - c) / 2, py + (cell - c) / 2, c, c);
        }
      } else {
        const t = trail[i];
        if (t < TRAIL_GENS) {
          const fade = Math.pow(1 - t / TRAIL_GENS, 1.25);
          ctx.fillStyle = `rgba(${COLOR_EMBER[0]},${COLOR_EMBER[1]},${COLOR_EMBER[2]},${(0.5 * fade).toFixed(3)})`;
          const d = Math.max(2, cell * 0.55);
          ctx.fillRect(px + (cell - d) / 2, py + (cell - d) / 2, d, d);
        }
      }
    }
  }
}

function drawSparkline(gen) {
  const bottom = sparkY + sparkH;
  ctx.strokeStyle = 'rgba(127, 146, 184, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(sparkX, bottom + 0.5);
  ctx.lineTo(sparkX + sparkW, bottom + 0.5);
  ctx.stroke();
  // decade ticks
  ctx.fillStyle = COLOR_MUTED;
  ctx.font = '500 9px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  for (const g of [0, 60, 120, 180, 239]) {
    const x = sparkX + (g / (STEPS - 1)) * sparkW;
    ctx.fillRect(Math.round(x), bottom + 4, 1, 3);
    ctx.fillText(String(g), x, bottom + 18);
  }
  // area + curve
  const px = (g) => sparkX + (g / (STEPS - 1)) * sparkW;
  const py = (g) => bottom - (populations[g] / maxPopulation) * sparkH;
  ctx.beginPath();
  ctx.moveTo(px(0), bottom);
  for (let g = 0; g < STEPS; g++) ctx.lineTo(px(g), py(g));
  ctx.lineTo(px(STEPS - 1), bottom);
  ctx.closePath();
  ctx.fillStyle = 'rgba(82, 185, 255, 0.12)';
  ctx.fill();
  ctx.beginPath();
  for (let g = 0; g < STEPS; g++) {
    const x = px(g);
    const y = py(g);
    if (g === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = 'rgba(233, 239, 255, 0.85)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // playhead
  const hx = px(gen);
  const hy = py(gen);
  ctx.strokeStyle = COLOR_ACCENT;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(hx + 0.5, sparkY - 6);
  ctx.lineTo(hx + 0.5, bottom);
  ctx.stroke();
  ctx.fillStyle = COLOR_ACCENT;
  ctx.beginPath();
  ctx.arc(hx, hy, 3, 0, Math.PI * 2);
  ctx.fill();
  // labels
  ctx.textAlign = 'left';
  ctx.fillStyle = COLOR_MUTED;
  ctx.fillText('POPULATION · ONE POINT PER GENERATION', sparkX, sparkY - 10);
  ctx.textAlign = 'right';
  ctx.fillText(`PEAK ${maxPopulation}`, sparkX + sparkW, sparkY - 10);
}

function applyPhase(gen) {
  const phase = PHASES.find((p) => gen < p.until);
  phaseNum.textContent = `${phase.num} · GEN ${String(gen).padStart(3, '0')}`;
  phaseName.textContent = phase.name;
  phaseLine.textContent = phase.line;
}

let lastGen = -1;
let currentProgress = 0;
function render(p) {
  const gen = Math.min(STEPS - 1, Math.floor(p * STEPS));
  genReadout.textContent = `${String(gen).padStart(3, '0')} / ${STEPS}`;
  popReadout.textContent = String(populations[gen]).padStart(4, '0');
  if (gen !== lastGen) {
    applyPhase(gen);
    drawGeneration(gen);
    drawSparkline(gen);
    lastGen = gen;
  }
}

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    currentProgress = self.progress;
    render(currentProgress);
  },
});

window.addEventListener('resize', () => {
  layout();
  lastGen = -1;
  render(currentProgress);
});

layout();
render(0);
