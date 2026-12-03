/**
 * Kinetic counter grid: a 2x2 editorial metric grid interpolates large tabular figures and
 * calibrated horizontal progress bars continuously on scroll with staggered per-cell curves.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the counters and bars lag behind scroll
const METRICS = [
  {
    index: '01',
    label: 'Built Commissions',
    start: 12,
    target: 148,
    decimals: 0,
    unit: 'works',
    barTarget: 0.92,
    note: 'Civic & cultural structures delivered',
    bench: '92% on schedule',
    power: 0.92,
  },
  {
    index: '02',
    label: 'Exhibition Footprint',
    start: 4.2,
    target: 64.8,
    decimals: 1,
    unit: 'k m²',
    barTarget: 0.84,
    note: 'Gallery & pavilion floor area',
    bench: '14 global cities',
    power: 1.08,
  },
  {
    index: '03',
    label: 'Mass Timber Share',
    start: 14.0,
    target: 96.4,
    decimals: 1,
    unit: '%',
    barTarget: 0.964,
    note: 'Certified low-carbon structural frames',
    bench: 'Net-zero goal',
    power: 0.86,
  },
  {
    index: '04',
    label: 'Design Accolades',
    start: 3,
    target: 42,
    decimals: 0,
    unit: 'prizes',
    barTarget: 0.78,
    note: 'International architecture juries',
    bench: '2018 – 2026',
    power: 1.18,
  },
];
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const readout = document.querySelector('[data-readout]');

const cells = METRICS.map((m) => {
  const cell = document.createElement('article');
  cell.className = 'metric-cell';
  cell.innerHTML = `
    <div class="cell-head">
      <div class="cell-kicker"><span>${m.index}</span>${m.label}</div>
      <div class="cell-pct" data-pct>00%</div>
    </div>
    <div class="figure-row">
      <div class="figure" data-figure>0</div>
      <div class="unit">${m.unit}</div>
    </div>
    <div class="bar-block">
      <div class="bar-track"><div class="bar-fill" data-fill></div></div>
      <div class="bar-foot">
        <span>${m.note}</span>
        <strong>${m.bench}</strong>
      </div>
    </div>
  `;
  grid.appendChild(cell);
  return {
    cfg: m,
    figureEl: cell.querySelector('[data-figure]'),
    pctEl: cell.querySelector('[data-pct]'),
    fillEl: cell.querySelector('[data-fill]'),
  };
});

const state = { progress: 0 };

function renderMetrics(p) {
  cells.forEach(({ cfg, figureEl, pctEl, fillEl }) => {
    const shaped = Math.pow(p, cfg.power);
    const val = cfg.start + (cfg.target - cfg.start) * shaped;
    const fillRatio = 0.08 + (cfg.barTarget - 0.08) * shaped;

    figureEl.textContent = cfg.decimals > 0 ? val.toFixed(cfg.decimals) : String(Math.round(val)).padStart(2, '0');
    pctEl.textContent = `${String(Math.round(fillRatio * 100)).padStart(2, '0')}%`;
    gsap.set(fillEl, { scaleX: fillRatio });
  });

  readout.textContent = `SYNC ${String(Math.round(p * 100)).padStart(3, '0')}%`;
}

renderMetrics(0);

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate() {
      renderMetrics(state.progress);
    },
  },
});

timeline.to(state, {
  progress: 1,
  onUpdate: () => renderMetrics(state.progress),
}, 0);
