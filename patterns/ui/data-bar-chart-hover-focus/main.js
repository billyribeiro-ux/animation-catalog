/**
 * Hover-focus bar chart.
 *
 * The chart tracks the pointer position: the month under the pointer lifts and warms to the
 * accent colour while every sibling dims back, and a value pill glides above the focused bar
 * counting to its figure. Pointer position is the only driver and everything settles crisply
 * when the pointer stops, so the chart reads like a live instrument panel.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SCALE_MAX = 100; // top of the y axis, in thousands
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const VALUES = [48.2, 52.6, 44.1, 57.9, 61.4, 55.3, 72.8, 69.5, 78.2, 74.6, 96.3, 88.9];
const BAR_BASE = '#2a323e';
const BAR_FOCUS = '#f2b544';
const DIM_OPACITY = 0.32; // opacity of sibling bars while one is focused
const LIFT = 6; // px the focused bar rises
const MOVE_TIME = 0.45; // seconds a bar takes to settle
const PILL_TIME = 0.42; // seconds the pill takes to glide to a bar
const COUNT_TIME = 0.5; // seconds the pill number takes to count across
// ---------------------------------------------------------------------------------------------

const plot = document.querySelector('.plot');
const barsWrap = document.querySelector('[data-bars]');
const xWrap = document.querySelector('[data-xlabels]');
const gridWrap = document.querySelector('[data-grid]');
const yWrap = document.querySelector('[data-ylabels]');
const pill = document.querySelector('[data-pill]');
const pillValue = pill.querySelector('strong');
const pillLabel = pill.querySelector('span');

// Build the axis and the bars from the data.
[0, 25, 50, 75, 100].forEach((v) => {
  const top = 100 - (v / SCALE_MAX) * 100 + '%';
  const line = document.createElement('div');
  line.className = v === 0 ? 'gridline baseline' : 'gridline';
  line.style.top = top;
  gridWrap.appendChild(line);
  const label = document.createElement('span');
  label.style.top = top;
  label.textContent = v === 0 ? '$0' : `$${v}k`;
  yWrap.appendChild(label);
});

const bars = VALUES.map((v, i) => {
  const bar = document.createElement('div');
  bar.className = 'bar';
  bar.style.height = (v / SCALE_MAX) * 100 + '%';
  barsWrap.appendChild(bar);
  const x = document.createElement('span');
  x.textContent = MONTHS[i];
  xWrap.appendChild(x);
  return bar;
});

const shown = { v: VALUES[0] };
let focus = -1;

function positionPill(i, animate) {
  const plotBox = plot.getBoundingClientRect();
  const barBox = bars[i].getBoundingClientRect();
  gsap.to(pill, {
    x: barBox.left - plotBox.left + barBox.width / 2,
    y: barBox.top - plotBox.top - 12,
    xPercent: -50,
    yPercent: -100,
    autoAlpha: 1,
    duration: animate ? PILL_TIME : 0,
    ease: 'power3.out',
    overwrite: true,
  });
}

function setFocus(i) {
  if (i === focus) return;
  const first = focus === -1;
  focus = i;
  bars.forEach((bar, j) => {
    const on = j === i;
    gsap.to(
      bar,
      {
        opacity: on ? 1 : DIM_OPACITY,
        y: on ? -LIFT : 0,
        backgroundColor: on ? BAR_FOCUS : BAR_BASE,
        duration: MOVE_TIME,
        ease: 'power2.out',
        overwrite: true,
      }
    );
  });
  positionPill(i, true);
  if (first) gsap.fromTo(pill, { scale: 0.85 }, { scale: 1, duration: 0.45, ease: 'back.out(1.8)' });
  pillLabel.textContent = `${MONTHS[i]} · billed`;
  gsap.to(shown, {
    v: VALUES[i],
    duration: COUNT_TIME,
    ease: 'power2.out',
    overwrite: true,
    onUpdate: () => {
      pillValue.textContent = `$${shown.v.toFixed(1)}k`;
    },
  });
}

function clearFocus() {
  if (focus === -1) return;
  focus = -1;
  bars.forEach((bar) => {
    gsap.to(
      bar,
      { opacity: 1, y: 0, backgroundColor: BAR_BASE, duration: MOVE_TIME, ease: 'power2.out', overwrite: true }
    );
  });
  gsap.to(pill, { autoAlpha: 0, scale: 0.9, duration: 0.28, ease: 'power2.in', overwrite: true });
}

plot.addEventListener('pointermove', (event) => {
  const i = bars.findIndex((bar) => {
    const box = bar.getBoundingClientRect();
    return event.clientX >= box.left && event.clientX <= box.right;
  });
  if (i !== -1) setFocus(i);
});
plot.addEventListener('pointerleave', clearFocus);
window.addEventListener('resize', () => {
  if (focus !== -1) positionPill(focus, false);
});
