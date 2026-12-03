/**
 * Segmented control thumb glide. A white thumb glides under the chosen segment of a four-way
 * control while the chart behind it re-renders: bars ease to their new heights and the total
 * counts across to the new value. One control, one choreography.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GLIDE = 2.0; // seconds the thumb takes to reach the chosen segment
const GLIDE_EASE = 'power2.inOut';
const BAR_DURATION = 0.85; // seconds each bar takes to reach its new height
const BAR_STAGGER = 0.018; // seconds between bars
const COUNT_DURATION = 1.4; // seconds the total takes to count across
const BARS = 16;
const DATASETS = [
  {
    total: 48214, delta: '+12.6% vs yesterday',
    ticks: ['12a', '6a', '9a', '3p', '11p'],
    values: [12, 8, 6, 5, 9, 18, 34, 52, 68, 74, 66, 58, 63, 71, 77, 60],
  },
  {
    total: 301842, delta: '+8.2% vs last week',
    ticks: ['Mon', 'Tue', 'Thu', 'Sat', 'Sun'],
    values: [46, 58, 52, 66, 72, 31, 24, 48, 60, 57, 69, 75, 38, 26, 44, 63],
  },
  {
    total: 1247309, delta: '+16.4% vs November',
    ticks: ['Nov 4', 'Nov 11', 'Nov 18', 'Nov 25', 'Dec 2'],
    values: [30, 42, 55, 48, 60, 72, 64, 52, 44, 58, 70, 80, 66, 54, 62, 74],
  },
  {
    total: 3712558, delta: '+21.9% vs last quarter',
    ticks: ['Oct 1', 'Oct 24', 'Nov 14', 'Dec 3', 'Dec 26'],
    values: [22, 26, 31, 29, 36, 42, 47, 45, 53, 58, 64, 62, 70, 76, 83, 90],
  },
];
// ---------------------------------------------------------------------------------------------

const bar = document.querySelector('[data-segbar]');
const segments = [...bar.querySelectorAll('[data-seg]')];
const thumb = document.querySelector('[data-thumb]');
const chart = document.querySelector('[data-chart]');
const ticks = document.querySelector('[data-ticks]');
const total = document.querySelector('[data-total]');
const delta = document.querySelector('[data-delta]');
let active = 0;
const counted = { value: DATASETS[0].total };

for (let i = 0; i < BARS; i++) {
  const cell = document.createElement('i');
  chart.appendChild(cell);
}
const cells = [...chart.children];

const placeThumb = (index, animate) => {
  const seg = segments[index];
  const vars = { x: seg.offsetLeft - 4, width: seg.offsetWidth };
  if (animate) gsap.to(thumb, { ...vars, duration: GLIDE, ease: GLIDE_EASE, overwrite: 'auto' });
  else gsap.set(thumb, vars);
};

const renderTicks = (index) => {
  ticks.textContent = '';
  DATASETS[index].ticks.forEach((label) => {
    const span = document.createElement('span');
    span.textContent = label;
    ticks.appendChild(span);
  });
};

const applyDataset = (index) => {
  const data = DATASETS[index];
  data.values.forEach((value, i) => {
    gsap.to(cells[i], { height: `${value}%`, duration: BAR_DURATION, ease: 'power2.out', delay: i * BAR_STAGGER, overwrite: 'auto' });
  });
  gsap.to(counted, {
    value: data.total,
    duration: COUNT_DURATION,
    ease: 'power1.inOut',
    overwrite: 'auto',
    onUpdate: () => {
      total.textContent = Math.round(counted.value).toLocaleString('en-US');
    },
  });
  delta.textContent = data.delta;
};

const select = (index) => {
  if (index === active) return;
  active = index;
  segments.forEach((seg, i) => seg.classList.toggle('is-active', i === index));
  placeThumb(index, true);
  applyDataset(index);
};

segments.forEach((seg, index) => seg.addEventListener('click', () => select(index)));

DATASETS[0].values.forEach((value, i) => gsap.set(cells[i], { height: `${value}%` }));
renderTicks(0);
placeThumb(0, false);
document.fonts.ready.then(() => placeThumb(active, false));
window.addEventListener('resize', () => placeThumb(active, false));
