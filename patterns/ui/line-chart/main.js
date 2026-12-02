/**
 * Line chart that draws itself. The line is hidden by a dash offset and uncovered as the offset
 * falls; a clipPath wipes the area fill in step with it, and a dot is placed along the path's
 * length by the same progress, carrying a value readout. Scroll scrubs the whole timeline.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds the draw lags behind the scroll
const DRAW = 1; // length of the draw on the timeline; the dot shares it
const START = 'top 80%'; // card top crosses 80% of the viewport height
const END = 'top 20%'; // card top crosses 20%; the line is complete
const MONTHS = ['Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'];
const VALUES = [96, 112, 104, 148, 136, 182, 168, 222, 250, 234, 294, 332];
// ---------------------------------------------------------------------------------------------

const NS = 'http://www.w3.org/2000/svg';
const W = 1000; // viewBox width
const PAD = 30; // side padding inside the viewBox
const TOP = 44; // y of the highest grid line
const BASE = 330; // y of the baseline
const MAX = 340; // value at the highest grid line

const card = document.querySelector('[data-card]');
const line = document.querySelector('[data-line]');
const area = document.querySelector('[data-area]');
const clip = document.querySelector('[data-clip]');
const dot = document.querySelector('[data-dot]');
const halo = document.querySelector('[data-halo]');
const tip = document.querySelector('[data-tip]');
const tipText = document.querySelector('[data-tip-text]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Map the data into the viewBox, then thread a smooth curve through the points.
const x = (index) => PAD + (index * (W - PAD * 2)) / (VALUES.length - 1);
const y = (value) => BASE - (value / MAX) * (BASE - TOP);
const points = VALUES.map((value, index) => [x(index), y(value)]);
function smooth([first, ...rest]) {
  let d = `M${first[0]},${first[1]}`;
  let i = 0;
  for (const point of rest) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p3 = points[i + 2] ?? point;
    d += ` C${p1[0] + (point[0] - p0[0]) / 6},${p1[1] + (point[1] - p0[1]) / 6}`;
    d += ` ${point[0] - (p3[0] - p1[0]) / 6},${point[1] - (p3[1] - p1[1]) / 6} ${point[0]},${point[1]}`;
    i++;
  }
  return d;
}
const d = smooth(points);
line.setAttribute('d', d);
area.setAttribute('d', `${d} L${x(VALUES.length - 1)},${BASE} L${x(0)},${BASE} Z`);

// Grid lines and month labels, one per step.
const grid = document.querySelector('[data-grid]');
const months = document.querySelector('[data-months]');
for (let step = 0; step <= 4; step++) {
  const guide = document.createElementNS(NS, 'line');
  guide.setAttribute('x1', PAD);
  guide.setAttribute('x2', W - PAD);
  guide.setAttribute('y1', y((MAX / 4) * step));
  guide.setAttribute('y2', y((MAX / 4) * step));
  grid.append(guide);
}
MONTHS.forEach((month, index) => {
  const label = document.createElementNS(NS, 'text');
  label.setAttribute('x', x(index));
  label.setAttribute('y', 372);
  label.setAttribute('text-anchor', 'middle');
  label.textContent = month;
  months.append(label);
});

const length = line.getTotalLength();
const travel = { progress: 0 };

// The dot sits at the path point for the current progress; the readout shows the nearest month.
function place() {
  const point = line.getPointAtLength(length * travel.progress);
  for (const node of [dot, halo]) {
    node.setAttribute('cx', point.x);
    node.setAttribute('cy', point.y);
  }
  tip.setAttribute('transform', `translate(${point.x} ${point.y})`);
  const index = Math.round(travel.progress * (VALUES.length - 1));
  tipText.textContent = `${MONTHS[index]} · €${VALUES[index]}k`;
}

gsap.set(line, { strokeDasharray: length, strokeDashoffset: length });
place();

if (reduced) {
  gsap.set([line, clip], { strokeDashoffset: 0, attr: { width: W } });
} else {
  gsap
    .timeline({ scrollTrigger: { trigger: card, start: START, end: END, scrub: SCRUB } })
    .from(grid.children, { autoAlpha: 0, duration: 0.12, stagger: 0.015 }, 0)
    .from([dot, halo, tip], { autoAlpha: 0, duration: 0.08 }, 0.08)
    .to(line, { strokeDashoffset: 0, duration: DRAW, ease: 'none' }, 0.08)
    .to(clip, { attr: { width: W }, duration: DRAW, ease: 'none' }, 0.08)
    .to(travel, { progress: 1, duration: DRAW, ease: 'none', onUpdate: place }, 0.08)
    .from(months.children, { autoAlpha: 0, y: 8, duration: 0.2, stagger: 0.015 }, DRAW * 0.5);
  document.fonts.ready.then(() => ScrollTrigger.refresh());
}
