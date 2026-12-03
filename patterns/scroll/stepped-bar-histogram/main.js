/**
 * Stepped bar histogram: sixteen vertical histogram bars morph smoothly between three
 * distinct dataset distributions, color palettes, and summary KPI readouts on scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the bar heights lag behind scroll
const DATASETS = [
  // 01: Left-skewed morning baseline
  [18, 36, 62, 86, 94, 78, 60, 44, 33, 25, 20, 16, 13, 11, 9, 8],
  // 02: Bimodal dual-cluster distribution
  [14, 30, 72, 90, 70, 36, 20, 17, 24, 44, 78, 96, 82, 52, 28, 15],
  // 03: Right-skewed evening surge
  [10, 12, 15, 20, 25, 31, 39, 49, 62, 76, 88, 97, 91, 79, 60, 40],
];
const ACCENTS = ['#3ce0a5', '#4cb8ff', '#ffae42'];
const NAMES = ['Morning Baseline', 'Bimodal Split', 'Evening Surge'];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const plot = document.querySelector('[data-plot]');
const tabs = [...document.querySelectorAll('[data-tab]')];
const kpiName = document.querySelector('[data-kpi-name]');
const kpiMean = document.querySelector('[data-kpi-mean]');
const kpiPeak = document.querySelector('[data-kpi-peak]');
const kpiP95 = document.querySelector('[data-kpi-p95]');

const bars = DATASETS[0].map((_, index) => {
  const col = document.createElement('div');
  col.className = 'col';
  const bar = document.createElement('div');
  bar.className = 'bar';
  const label = document.createElement('span');
  label.className = 'bin-label';
  label.textContent = `B${String(index + 1).padStart(2, '0')}`;
  col.append(bar, label);
  plot.appendChild(col);
  return bar;
});

const accent01 = gsap.utils.interpolate(ACCENTS[0], ACCENTS[1]);
const accent12 = gsap.utils.interpolate(ACCENTS[1], ACCENTS[2]);

function renderHistogram(progress) {
  const segment = progress <= 0.5 ? 0 : 1;
  const raw = segment === 0 ? progress * 2 : (progress - 0.5) * 2;
  // Smoothstep easing inside each segment for a tactile stepped transition feel.
  const t = raw * raw * (3 - 2 * raw);

  const from = DATASETS[segment];
  const to = DATASETS[segment + 1];
  const accent = segment === 0 ? accent01(t) : accent12(t);
  stage.style.setProperty('--bar-accent', accent);

  let sum = 0;
  let peakVal = -1;
  let peakIdx = 0;

  bars.forEach((bar, i) => {
    const val = from[i] + (to[i] - from[i]) * t;
    sum += val;
    if (val > peakVal) {
      peakVal = val;
      peakIdx = i;
    }
    const ratio = val / 100;
    gsap.set(bar, { scaleY: ratio });
    bar.style.background = `linear-gradient(180deg, ${accent} 0%, color-mix(in srgb, ${accent} 18%, transparent) 100%)`;
  });

  const activeTab = progress < 0.34 ? 0 : progress < 0.72 ? 1 : 2;
  tabs.forEach((tab, i) => tab.classList.toggle('active', i === activeTab));

  const mean = sum / bars.length;
  const headroom = 100 - mean * 0.24;
  kpiName.textContent = NAMES[activeTab];
  kpiMean.textContent = `${mean.toFixed(1)} ms`;
  kpiPeak.textContent = `B${String(peakIdx + 1).padStart(2, '0')} · ${Math.round(peakVal)}%`;
  kpiP95.textContent = `${headroom.toFixed(1)}%`;
}

renderHistogram(0);

const hist = { progress: 0 };
gsap.to(hist, {
  progress: 1,
  ease: 'none',
  duration: 1,
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate() {
    renderHistogram(hist.progress);
  },
});
