/**
 * MotionPath traveler. A dotted SVG route is generated down the fixed page margin; a
 * MotionPath tween scrubs a traveler along it with scroll progress, and each milestone the
 * traveler passes pops with a back-out scale while a distance meter counts the route.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';

gsap.registerPlugin(ScrollTrigger, MotionPathPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const MILESTONES = [
  { t: 0.04, label: '01 · Basecamp' },
  { t: 0.3, label: '02 · Pine hollow' },
  { t: 0.56, label: '03 · The ridgeline' },
  { t: 0.8, label: '04 · Cloud saddle' },
  { t: 0.94, label: '05 · The summit' },
];
const TOTAL_KM = 12.4;   // distance the meter reads at the end of the route
const POP_SPAN = 0.05;   // progress it takes a milestone to finish its pop
const TRAVEL_LAG = 0.5;  // seconds the traveler trails the scrollbar
// -----------------------------------------------------------------------------------------------

const margin = document.querySelector('[data-margin]');
const svg = document.querySelector('[data-svg]');
const kmEl = document.querySelector('[data-km]');
const NS = 'http://www.w3.org/2000/svg';
const make = (name, attrs) => {
  const node = document.createElementNS(NS, name);
  for (const key in attrs) node.setAttribute(key, attrs[key]);
  return node;
};
const backOut = (x) => {
  const c1 = 1.70158;
  return 1 + (c1 + 1) * ((x - 1) ** 3) + c1 * ((x - 1) ** 2);
};
const clamp01 = (x) => Math.min(1, Math.max(0, x));

let route = null;
let routeLen = 0;
let nodes = [];
let traveler = null;
let timeline = null;

function build() {
  svg.innerHTML = '';
  const w = margin.clientWidth;
  const h = margin.clientHeight;
  svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
  svg.setAttribute('width', w);
  svg.setAttribute('height', h);

  // Contour decoration.
  for (let i = 0; i < 3; i++) {
    svg.append(
      make('ellipse', {
        cx: w * (0.3 + i * 0.22),
        cy: h * (0.24 + i * 0.27),
        rx: 92 + i * 36,
        ry: 62 + i * 28,
        fill: 'none',
        stroke: 'rgba(34, 28, 18, 0.09)',
        'stroke-width': 1,
      })
    );
  }

  // The dotted route: an S-curve down the margin.
  const steps = 6;
  let d = 'M ' + (w * 0.52).toFixed(1) + ' 26';
  let px = w * 0.52;
  let py = 26;
  for (let i = 1; i <= steps; i++) {
    const y = 26 + ((h - 52) * i) / steps;
    const x = i % 2 ? w * 0.2 : w * 0.8;
    const mid = (py + y) / 2;
    d += ' C ' + px.toFixed(1) + ' ' + mid.toFixed(1) + ', ' + x.toFixed(1) + ' ' + mid.toFixed(1) + ', ' + x.toFixed(1) + ' ' + y.toFixed(1);
    px = x;
    py = y;
  }
  route = make('path', {
    d,
    fill: 'none',
    stroke: 'rgba(34, 28, 18, 0.45)',
    'stroke-width': 2.5,
    'stroke-linecap': 'round',
    'stroke-dasharray': '0.1 13',
  });
  svg.append(route);
  routeLen = route.getTotalLength();

  // Milestone nodes along the route.
  nodes = MILESTONES.map((m) => {
    const pt = route.getPointAtLength(m.t * routeLen);
    const right = pt.x > w * 0.5;
    const g = make('g', {});
    g.append(make('circle', { cx: pt.x, cy: pt.y, r: 8, fill: '#ece5d4', stroke: '#221c12', 'stroke-width': 1.5 }));
    const dot = make('circle', { cx: pt.x, cy: pt.y, r: 3.2, fill: '#b8451a' });
    g.append(dot);
    const label = make('text', {
      x: right ? pt.x - 16 : pt.x + 16,
      y: pt.y + 3.5,
      'text-anchor': right ? 'end' : 'start',
      fill: '#5c5343',
    });
    label.textContent = m.label;
    g.append(label);
    svg.append(g);
    gsap.set(g, { opacity: 0.35 });
    gsap.set(dot, { scale: 0, transformOrigin: 'center' });
    return { g, dot, label, t: m.t };
  });

  // The traveler.
  traveler = make('g', {});
  traveler.append(make('circle', { r: 10, fill: '#ece5d4', stroke: '#b8451a', 'stroke-width': 2 }));
  traveler.append(make('circle', { r: 3.6, fill: '#b8451a' }));
  svg.append(traveler);
}

function render(progress) {
  for (const node of nodes) {
    const a = clamp01((progress - node.t) / POP_SPAN);
    gsap.set(node.dot, { scale: backOut(a), transformOrigin: 'center' });
    gsap.set(node.g, { opacity: 0.35 + 0.65 * a });
    node.label.setAttribute('fill', a >= 1 ? '#b8451a' : '#5c5343');
  }
  kmEl.textContent = (progress * TOTAL_KM).toFixed(1) + ' km';
}

function armTimeline() {
  if (timeline) timeline.kill();
  timeline = gsap.timeline({
    scrollTrigger: {
      trigger: '[data-content]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: TRAVEL_LAG,
      onUpdate: (self) => render(self.progress),
    },
  });
  timeline.to(
    traveler,
    {
      motionPath: { path: route, align: route, alignOrigin: [0.5, 0.5], autoRotate: false },
      ease: 'none',
      duration: 1,
    },
    0
  );
}

document.fonts.ready.then(() => {
  build();
  armTimeline();
  render(0);
  ScrollTrigger.refresh();
});

let timer = 0;
window.addEventListener('resize', () => {
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    build();
    armTimeline();
    render(0);
  }, 180);
});
