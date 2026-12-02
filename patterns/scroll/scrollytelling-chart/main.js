/**
 * Scrollytelling chart. A pinned report pairs a story column with an SVG line chart. One
 * scrubbed timeline draws the line and the area under it, pops each dot as the line reaches
 * it, swaps the story step and brings in a data callout for the step that is on screen.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the drawing lags behind the scroll
const PIN_LENGTH = 3; // viewports of scroll the report stays pinned
const DRAW_END = 0.62; // share of the story by which the line is fully drawn
const DATA = [8, 11, 14, 18, 21, 27, 31, 36, 41, 47]; // wind share of demand, one value per year from 2015
const TARGET = 55; // the 2030 target, in the same unit as DATA
const SERIES = '#ffcf5c'; // colour of the line, its dots and the callouts
const STEP_AT = [0, 0.4, 0.74]; // when each story step arrives
const CALLOUTS = [
  { year: 2020, note: 'Past a quarter', at: 0.42 },
  { year: 2024, note: 'Last full year', at: 0.79 },
];
// ---------------------------------------------------------------------------------------------

const scene = document.querySelector('[data-scene]');
const svg = document.querySelector('[data-chart]');
const steps = [...scene.querySelectorAll('.step')];
const segments = [...scene.querySelectorAll('.seg')];
const fills = segments.map((segment) => segment.querySelector('.fill'));

// --- Build the chart from the data -----------------------------------------------------------
const NS = 'http://www.w3.org/2000/svg';
const VIEW = { width: 720, height: 400 };
const PLOT = { left: 48, right: 588, top: 30, bottom: 352, max: 60 };
const x = (index) => PLOT.left + (index / (DATA.length - 1)) * (PLOT.right - PLOT.left);
const y = (value) => PLOT.bottom - (value / PLOT.max) * (PLOT.bottom - PLOT.top);
const make = (tag, attrs, parent = svg) => {
  const node = document.createElementNS(NS, tag);
  for (const name in attrs) node.setAttribute(name, attrs[name]);
  parent.appendChild(node);
  return node;
};
svg.style.setProperty('--series', SERIES);

[0, 15, 30, 45, 60].forEach((tick) => {
  make('line', { x1: PLOT.left, x2: PLOT.right, y1: y(tick), y2: y(tick), class: 'grid' });
  make('text', { x: PLOT.left - 12, y: y(tick) + 4.5, class: 'label', 'text-anchor': 'end' }).textContent = `${tick}%`;
});
DATA.forEach((_, index) => {
  make('text', { x: x(index), y: VIEW.height - 12, class: 'label', 'text-anchor': 'middle' }).textContent = 2015 + index;
});

const defs = make('defs', {});
const gradient = make('linearGradient', { id: 'wind-area', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
make('stop', { offset: '0%', 'stop-color': SERIES, 'stop-opacity': 0.36 }, gradient);
make('stop', { offset: '100%', 'stop-color': SERIES, 'stop-opacity': 0.03 }, gradient);
const clipRect = make('rect', { x: PLOT.left, y: 0, width: 0, height: VIEW.height }, make('clipPath', { id: 'wind-clip' }, defs));

// A Catmull-Rom curve through the yearly values, written as cubic Béziers.
const points = DATA.map((value, index) => ({ x: x(index), y: y(value) }));
const curve = points
  .map((point, index) => {
    const previous = points[index - 1] || point;
    const next = points[index + 1];
    if (!next) return '';
    const after = points[index + 2] || next;
    const start = `${point.x + (next.x - previous.x) / 6} ${point.y + (next.y - previous.y) / 6}`;
    const end = `${next.x - (after.x - point.x) / 6} ${next.y - (after.y - point.y) / 6}`;
    return `${index ? '' : `M ${point.x} ${point.y}`} C ${start} ${end} ${next.x} ${next.y}`;
  })
  .join(' ');

make('path', { d: `${curve} L ${PLOT.right} ${PLOT.bottom} L ${PLOT.left} ${PLOT.bottom} Z`, fill: 'url(#wind-area)', 'clip-path': 'url(#wind-clip)' });
const target = make('line', { x1: PLOT.left, x2: PLOT.right, y1: y(TARGET), y2: y(TARGET), class: 'target' });
const targetLabel = make('text', { x: PLOT.left, y: y(TARGET) - 9, class: 'target-label' });
targetLabel.textContent = `2030 target · ${TARGET}%`;
const line = make('path', { d: curve, class: 'series' });
const dots = points.map((point) => make('circle', { cx: point.x, cy: point.y, r: 5, class: 'dot' }));

// A callout is a ring on the point, a short leader and a small card with the value.
const callouts = CALLOUTS.map(({ year, note }) => {
  const index = year - 2015;
  const point = points[index];
  const edge = index === points.length - 1; // the last point keeps its card clear of the plot
  const card = { x: point.x + (edge ? 20 : 22), y: point.y + (edge ? -30 : 26), width: edge ? 98 : 176, height: 60 };
  const group = make('g', { class: 'callout' });
  make('circle', { cx: point.x, cy: point.y, r: 13, class: 'ring' }, group);
  make('path', { d: `M ${point.x + 9} ${point.y + (edge ? 0 : 9)} L ${card.x} ${card.y + (edge ? 30 : 0)}`, class: 'leader' }, group);
  make('rect', { x: card.x, y: card.y, width: card.width, height: card.height, rx: 10 }, group);
  make('text', { x: card.x + 14, y: card.y + 31, class: 'value' }, group).textContent = `${DATA[index]}%`;
  make('text', { x: card.x + 14, y: card.y + 50, class: 'note' }, group).textContent = edge ? String(year) : `${year} · ${note}`;
  return group;
});

// --- Scrubbed story --------------------------------------------------------------------------
const origin = (node) => `${node.getAttribute('cx')} ${node.getAttribute('cy')}`;
gsap.set(line, { strokeDasharray: line.getTotalLength(), strokeDashoffset: line.getTotalLength() });
gsap.set(dots, { svgOrigin: (index, node) => origin(node), scale: 0 });
gsap.set(callouts, { svgOrigin: (index, node) => origin(node.firstElementChild), scale: 0.6, autoAlpha: 0 });

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: scene,
    start: 'top top',
    end: () => `+=${window.innerHeight * PIN_LENGTH}`,
    pin: true,
    scrub: SCRUB,
    anticipatePin: 1,
    invalidateOnRefresh: true,
    onUpdate(self) {
      // Each rail segment fills across its own third of the story.
      const current = Math.min(steps.length - 1, Math.floor(self.progress * steps.length));
      fills.forEach((fill, index) => {
        gsap.set(fill, { scaleX: gsap.utils.clamp(0, 1, self.progress * steps.length - index) });
        segments[index].classList.toggle('is-active', index === current);
      });
    },
  },
});

timeline.to(line, { strokeDashoffset: 0, duration: DRAW_END }, 0);
timeline.to(clipRect, { attr: { width: PLOT.right - PLOT.left }, duration: DRAW_END }, DRAW_END * 0.04);
dots.forEach((dot, index) => timeline.to(dot, { scale: 1, duration: 0.05, ease: 'back.out(2.5)' }, (DRAW_END * index) / (points.length - 1)));
callouts.forEach((group, index) => timeline.to(group, { scale: 1, autoAlpha: 1, duration: 0.07, ease: 'power2.out' }, CALLOUTS[index].at));
steps.forEach((step, index) => {
  if (index > 0) timeline.fromTo(step, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.06, ease: 'power2.out' }, STEP_AT[index]);
  if (index < steps.length - 1) timeline.to(step, { autoAlpha: 0, y: -16, duration: 0.05, ease: 'power2.in' }, STEP_AT[index + 1] - 0.075);
});
timeline.fromTo(target, { attr: { x2: PLOT.left }, autoAlpha: 0 }, { attr: { x2: PLOT.right }, autoAlpha: 1, duration: 0.12 }, 0.86);
timeline.fromTo(targetLabel, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.06 }, 0.93);
timeline.set({}, {}, 1); // pads the timeline so it spans exactly 0 to 1

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  timeline.scrollTrigger.kill();
  timeline.progress(1);
  gsap.set(fills, { scaleX: 1 });
  segments[2].classList.add('is-active');
}
