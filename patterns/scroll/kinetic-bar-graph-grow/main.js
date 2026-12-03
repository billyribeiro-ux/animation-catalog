/**
 * Kinetic bar graph grow: vertical scroll raises six benchmark bars in staggered beats
 * from the baseline while floating percentage callouts ride directly atop each moving bar.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the bars lag behind scroll
const BAR_STAGGER = 0.085; // scroll-progress offset between successive bars
const BAR_SPAN = 0.56; // scroll-progress duration for each bar to reach target
const BASELINE_STUB = 0.03; // resting bar fraction visible at scroll 0
const SERIES = [
  { name: 'Compiler', detail: '1.4 ms', target: 94, color: '#e04624', peak: true },
  { name: 'Shaders', detail: '2.1 ms', target: 86, color: '#1f2530' },
  { name: 'Layout', detail: '2.6 ms', target: 78, color: '#334154' },
  { name: 'Workers', detail: '1.9 ms', target: 89, color: '#24585c' },
  { name: 'Hydration', detail: '3.4 ms', target: 64, color: '#4d5b6e' },
  { name: 'Streaming', detail: '4.1 ms', target: 52, color: '#727b87' },
];
// ---------------------------------------------------------------------------------------------

const plot = document.querySelector('[data-plot]');
const labelsWrap = document.querySelector('[data-labels]');
const avgEl = document.querySelector('[data-avg]');
const progressEl = document.querySelector('[data-progress]');

const nodes = SERIES.map((item) => {
  const col = document.createElement('div');
  col.className = item.peak ? 'col is-peak' : 'col';

  const bg = document.createElement('div');
  bg.className = 'track-bg';

  const bar = document.createElement('div');
  bar.className = 'bar';
  bar.style.setProperty('--bar-color', item.color);

  const callout = document.createElement('div');
  callout.className = 'callout';
  callout.textContent = '0%';

  col.append(bg, bar, callout);
  plot.appendChild(col);

  const label = document.createElement('div');
  label.className = 'x-label';
  label.innerHTML = `<strong>${item.name}</strong><span>${item.detail}</span>`;
  labelsWrap.appendChild(label);

  return { item, bar, callout };
});

let plotHeight = 320;
const state = { progress: 0 };

function measure() {
  plotHeight = Math.max(120, plot.clientHeight);
}

const easeOutCubic = (t) => 1 - (1 - t) ** 3;

function apply(p) {
  let sum = 0;
  nodes.forEach(({ item, bar, callout }, i) => {
    const start = i * BAR_STAGGER;
    const raw = Math.max(0, Math.min(1, (p - start) / BAR_SPAN));
    const eased = easeOutCubic(raw);
    const value = item.target * eased;
    const scale = BASELINE_STUB + (item.target / 100 - BASELINE_STUB) * eased;

    gsap.set(bar, { scaleY: scale });
    const topPx = scale * plotHeight;
    gsap.set(callout, { y: -(topPx + 10) });
    callout.textContent = `${Math.round(value)}%`;
    sum += value;
  });

  avgEl.textContent = `${(sum / SERIES.length).toFixed(1).padStart(4, '0')}%`;
  progressEl.textContent = `SCROLL ${String(Math.round(p * 100)).padStart(3, '0')}%`;
}

measure();
apply(0);

window.addEventListener('resize', () => {
  measure();
  apply(state.progress);
});

gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: () => apply(state.progress),
});
