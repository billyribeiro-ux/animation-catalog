/**
 * Scatter + regression draw. A pinned chart plots its observations one by one as the scroll
 * advances, then a least-squares regression line draws through them while a readout counts up
 * to the correlation actually computed from the plotted data. One scrubbed timeline spans the
 * whole sequence, so scroll progress maps linearly onto the story.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the chart lags behind the scroll
const N_POINTS = 24; // observations plotted
const NOISE = 13; // spread of points around the trend (points of score)
const STAGGER = 0.021; // timeline seconds between successive points
// ---------------------------------------------------------------------------------------------

const svg = document.querySelector('[data-chart]');
const grid = document.querySelector('[data-grid]');
const pointsGroup = document.querySelector('[data-points]');
const band = document.querySelector('[data-band]');
const trend = document.querySelector('[data-trend]');
const readR = document.querySelector('[data-readr]');
const readR2 = document.querySelector('[data-readr2]');
const caption = document.querySelector('[data-caption]');

const NS = 'http://www.w3.org/2000/svg';
const PLOT = { x0: 190, x1: 1160, y0: 168, y1: 636 }; // pixel box of the plot area
const X_MAX = 30; // hours axis
const Y_MAX = 85; // score axis

// Deterministic data so the chart is identical on every load.
let seed = 20240;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const data = [];
for (let i = 0; i < N_POINTS; i++) {
  const x = 1.5 + (27 * i) / (N_POINTS - 1) + (rand() - 0.5) * 2.4;
  const y = 24 + 1.62 * x + (rand() - 0.5) * 2 * NOISE;
  data.push([x, y]);
}

// Least squares fit and Pearson r, computed from the same points that are drawn.
const n = data.length;
const mx = data.reduce((s, p) => s + p[0], 0) / n;
const my = data.reduce((s, p) => s + p[1], 0) / n;
let sxy = 0;
let sxx = 0;
let syy = 0;
for (const [x, y] of data) {
  sxy += (x - mx) * (y - my);
  sxx += (x - mx) ** 2;
  syy += (y - my) ** 2;
}
const slope = sxy / sxx;
const intercept = my - slope * mx;
const r = sxy / Math.sqrt(sxx * syy);

const X = (v) => PLOT.x0 + (v / X_MAX) * (PLOT.x1 - PLOT.x0);
const Y = (v) => PLOT.y1 - (v / Y_MAX) * (PLOT.y1 - PLOT.y0);

// Grid and tick labels.
const el = (name, attrs, text) => {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  if (text !== undefined) node.textContent = text;
  return node;
};
for (let gx = 0; gx <= X_MAX; gx += 5) {
  grid.appendChild(el('line', { x1: X(gx), x2: X(gx), y1: PLOT.y0, y2: PLOT.y1, stroke: gx === 0 ? '#c9c2b2' : '#e2dccc', 'stroke-width': 1 }));
  grid.appendChild(el('text', { x: X(gx), y: PLOT.y1 + 24, 'text-anchor': 'middle', class: 'ticklabel' }, String(gx)));
}
for (let gy = 0; gy <= Y_MAX; gy += 20) {
  grid.appendChild(el('line', { x1: PLOT.x0, x2: PLOT.x1, y1: Y(gy), y2: Y(gy), stroke: gy === 0 ? '#c9c2b2' : '#e2dccc', 'stroke-width': 1 }));
  grid.appendChild(el('text', { x: PLOT.x0 - 12, y: Y(gy) + 4, 'text-anchor': 'end', class: 'ticklabel' }, String(gy)));
}

// Points, trend and its soft band, built in pixel coordinates.
for (const [x, y] of data) {
  pointsGroup.appendChild(el('circle', { cx: X(x).toFixed(1), cy: Y(y).toFixed(1), r: 0, opacity: 0, fill: '#b8451a', stroke: '#f3efe7', 'stroke-width': 1.5 }));
}
const points = [...pointsGroup.children];

const x1v = 1.2;
const x2v = X_MAX - 0.2;
const y1v = slope * x1v + intercept;
const y2v = slope * x2v + intercept;
const px1 = X(x1v);
const py1 = Y(y1v);
const px2 = X(x2v);
const py2 = Y(y2v);
const dashLen = Math.hypot(px2 - px1, py2 - py1);
trend.setAttribute('x1', px1);
trend.setAttribute('y1', py1);
trend.setAttribute('x2', px2);
trend.setAttribute('y2', py2);
trend.setAttribute('stroke-dasharray', dashLen);
trend.setAttribute('stroke-dashoffset', dashLen);
band.setAttribute('x1', px1);
band.setAttribute('y1', py1);
band.setAttribute('x2', px2);
band.setAttribute('y2', py2);

// One timeline spans the whole story so scroll progress maps onto it linearly.
const proxy = { v: 0 };
const writeReadout = () => {
  readR.textContent = `r = ${proxy.v.toFixed(2)}`;
  readR2.textContent = `r² = ${(proxy.v * proxy.v).toFixed(2)}`;
};

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
timeline.to(points, { attr: { r: 6.5 }, opacity: 1, duration: 0.03, stagger: STAGGER, ease: 'back.out(2)' }, 0.02);
timeline.to(band, { opacity: 0.12, duration: 0.18, ease: 'power1.in' }, 0.42);
timeline.to(trend, { opacity: 1, duration: 0.03 }, 0.45);
timeline.to(trend, { attr: { 'stroke-dashoffset': 0 }, duration: 0.3 }, 0.46);
timeline.to(proxy, { v: r, duration: 0.34, ease: 'power1.inOut', onUpdate: writeReadout }, 0.48);
timeline.to(caption, { opacity: 1, duration: 0.1 }, 0.84);
writeReadout();
