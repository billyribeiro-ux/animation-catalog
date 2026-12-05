/**
 * Synchronized crosshair across stacked charts. One vertical hairline spans all panels;
 * the pointer's x position is mapped to a fraction of the shared time axis, each series is
 * interpolated at that fraction, and value dots plus floating bubbles ride the line in
 * every panel while a date pill travels along the bottom axis. Everything eases toward the
 * pointer with quickTo, so the group glides instead of snapping.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FOLLOW = 0.5; // seconds the crosshair group takes to catch up with the cursor
const VB_W = 1000; // svg viewBox width
const VB_H = 200; // svg viewBox height (equals pixel height, so y maps 1:1)
const PAD_T = 22; // plot padding, top, in viewBox units
const PAD_B = 16; // plot padding, bottom, in viewBox units
// ---------------------------------------------------------------------------------------------

const WEEKS = ['W23', 'W24', 'W25', 'W26', 'W27', 'W28', 'W29', 'W30', 'W31', 'W32', 'W33', 'W34', 'W35', 'W36'];
const SERIES = [
  {
    values: [8420, 9110, 8845, 10230, 9780, 11420, 10905, 12640, 12115, 13380, 14260, 13890, 15120, 15875],
    format: (v) => Math.round(v).toLocaleString('en-US'),
  },
  {
    values: [312, 354, 338, 402, 387, 451, 428, 502, 476, 548, 590, 561, 634, 668],
    format: (v) => `${Math.round(v).toLocaleString('en-US')} orders`,
  },
  {
    values: [18400, 21150, 19870, 24320, 22980, 27140, 25990, 30460, 28870, 33150, 35480, 33920, 38260, 40110],
    format: (v) => `$${Math.round(v).toLocaleString('en-US')}`,
  },
];

const charts = document.querySelector('[data-charts]');
const cross = document.querySelector('[data-cross]');
const band = document.querySelector('[data-band]');
const datePill = document.querySelector('[data-date]');
const plots = [...document.querySelectorAll('[data-charts] .plot')];

const N = WEEKS.length;
const state = SERIES.map((series) => {
  const lo = Math.min(...series.values) * 0.92;
  const hi = Math.max(...series.values) * 1.06;
  const yFor = (v) => PAD_T + (1 - (v - lo) / (hi - lo)) * (VB_H - PAD_T - PAD_B);
  const xFor = (i) => (i / (N - 1)) * VB_W;
  let line = '';
  series.values.forEach((v, i) => {
    line += `${i ? 'L' : 'M'}${xFor(i).toFixed(1)} ${yFor(v).toFixed(1)}`;
  });
  return { ...series, yFor, line };
});

plots.forEach((plot, i) => {
  const { line } = state[i];
  plot.querySelector('[data-line]').setAttribute('d', line);
  plot.querySelector('[data-area]').setAttribute('d', `${line}L${VB_W} ${VB_H}L0 ${VB_H}Z`);
});

const crossX = gsap.quickTo(cross, 'x', { duration: FOLLOW, ease: 'power3' });
const bandX = gsap.quickTo(band, 'x', { duration: FOLLOW, ease: 'power3' });
const dateX = gsap.quickTo(datePill, 'x', { duration: FOLLOW, ease: 'power3' });
gsap.set(band, { xPercent: -50 });
gsap.set(datePill, { xPercent: -50 });

const rows = plots.map((plot, i) => {
  const dot = plot.querySelector('[data-dot]');
  const bubble = plot.querySelector('[data-bubble]');
  gsap.set(dot, { xPercent: -50, yPercent: -50 });
  gsap.set(bubble, { xPercent: -50, yPercent: -140 });
  return {
    dot,
    bubble,
    dotX: gsap.quickTo(dot, 'x', { duration: FOLLOW, ease: 'power3' }),
    dotY: gsap.quickTo(dot, 'y', { duration: FOLLOW, ease: 'power3' }),
    bubX: gsap.quickTo(bubble, 'x', { duration: FOLLOW, ease: 'power3' }),
    bubY: gsap.quickTo(bubble, 'y', { duration: FOLLOW, ease: 'power3' }),
  };
});

function valueAt(values, fx) {
  const pos = gsap.utils.clamp(0, 1, fx) * (N - 1);
  const i = Math.min(N - 2, Math.floor(pos));
  const t = pos - i;
  return values[i] + (values[i + 1] - values[i]) * t;
}

function apply(fx, instant) {
  const width = charts.clientWidth;
  const px = fx * width;
  const week = WEEKS[Math.round(fx * (N - 1))];
  if (instant) {
    gsap.set(cross, { x: px });
    gsap.set(band, { x: px, xPercent: -50 });
    gsap.set(datePill, { x: px, xPercent: -50 });
    datePill.textContent = week;
  } else {
    crossX(px);
    bandX(px);
    dateX(px);
    datePill.textContent = week;
  }
  rows.forEach((row, i) => {
    const { values, yFor, format } = state[i];
    const v = valueAt(values, fx);
    const plotWidth = rows[i].dot.parentElement.clientWidth;
    const x = fx * plotWidth;
    const y = yFor(v);
    row.bubble.textContent = format(v);
    if (instant) {
      gsap.set(row.dot, { x, y, xPercent: -50, yPercent: -50 });
      gsap.set(row.bubble, { x, y: y - 34, xPercent: -50, yPercent: 0 });
    } else {
      row.dotX(x);
      row.dotY(y);
      row.bubX(x);
      row.bubY(y - 34);
    }
  });
}

let lastFx = 0.78;
apply(lastFx, true);

charts.addEventListener('pointermove', (event) => {
  const rect = charts.getBoundingClientRect();
  lastFx = gsap.utils.clamp(0, 1, (event.clientX - rect.left) / rect.width);
  apply(lastFx, false);
});

const pieces = () => [cross, band, datePill, ...rows.flatMap((r) => [r.dot, r.bubble])];
charts.addEventListener('pointerleave', () => {
  gsap.to(pieces(), { autoAlpha: 0, duration: 0.25 });
});
charts.addEventListener('pointerenter', () => {
  gsap.to(pieces(), { autoAlpha: 1, duration: 0.25 });
});

window.addEventListener('resize', () => apply(lastFx, true));
