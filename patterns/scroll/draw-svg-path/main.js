/**
 * Draw SVG path. Each stroke is hidden behind a dash as long as itself (stroke-dasharray) and
 * scrolled into view by scrubbing stroke-dashoffset down to zero. A pale clone of the drawing
 * sits underneath as the pencil guide, so the empty sheet already shows where the lines go.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the ink lags behind the scroll
const PEAK = { x: 830, y: 262 }; // summit, in viewBox units (the sheet is 1280 x 720)
const RADII = [30, 66, 104, 148, 202, 266, 338, 420, 510]; // contour radii: tight near the summit, where it is steep
const INDEX_EVERY = 2; // every nth contour is drawn heavier
const RIDGE = 0.38; // how far the contours stretch down the ridge, as a share of their radius
const RIDGE_ANGLE = 2.1; // direction the ridge runs, in radians (down and slightly left)
const ROUTE = [[600, 692], [664, 634], [702, 572], [688, 508], [742, 446], [766, 376], [806, 312], [830, 262]]; // camp to summit
const CONTOUR_DRAW = 0.26; // share of the track one contour takes to draw
const CONTOUR_STAGGER = 0.055; // share of the track between two contours starting
const ROUTE_AT = 0.62; // where the route starts drawing
const ROUTE_DRAW = 0.28; // share of the track the route takes
const MARKS_AT = 0.84; // where the markers pop in
const LABELS_AT = 0.86; // where the labels fade in
const NOTE_AT = [0, 0.58, 0.8]; // where each caption takes over
// ---------------------------------------------------------------------------------------------

const RINGS = RADII.length;
const svg = document.querySelector('[data-map]');
const NS = 'http://www.w3.org/2000/svg';
const make = (tag, attributes, parent) => {
  const node = document.createElementNS(NS, tag);
  for (const name in attributes) node.setAttribute(name, attributes[name]);
  parent.appendChild(node);
  return node;
};

// Every contour shares one wobble so neighbours stay parallel, and stretches along the ridge a
// little more the further it is from the summit, which is what a hill looks like from above.
const outer = RADII[RINGS - 1];
const wobble = (a) => 18 * Math.sin(2 * a + 0.7) + 12 * Math.sin(3 * a + 2.2) + 7 * Math.sin(5 * a + 4.1) + 4 * Math.sin(8 * a + 1.1);
const ringPoint = (radius, a) => {
  const r = radius * (1 + RIDGE * (radius / outer) * Math.max(0, Math.cos(a - RIDGE_ANGLE)) ** 2) + wobble(a) * Math.min(1, radius / 240);
  return [PEAK.x + Math.cos(a) * r, PEAK.y + Math.sin(a) * r];
};
// Catmull-Rom through the sample points, written out as cubic Béziers.
const spline = (points, loop) => {
  const n = points.length;
  const at = (i) => points[loop ? (i + n) % n : Math.min(n - 1, Math.max(0, i))];
  let d = `M${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
  for (let i = 0; i < (loop ? n : n - 1); i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${(b[0] + (c[0] - a[0]) / 6).toFixed(1)} ${(b[1] + (c[1] - a[1]) / 6).toFixed(1)} ${(c[0] - (e[0] - b[0]) / 6).toFixed(1)} ${(c[1] - (e[1] - b[1]) / 6).toFixed(1)} ${c[0].toFixed(1)} ${c[1].toFixed(1)}`;
  }
  return loop ? `${d}Z` : d;
};

const layers = { contours: make('g', {}, svg), route: make('g', {}, svg), marks: make('g', {}, svg), labels: make('g', {}, svg) };
const contours = RADII.map((radius, k) => {
  const samples = Array.from({ length: 72 }, (_, i) => ringPoint(radius, (i / 72) * Math.PI * 2));
  return make('path', { d: spline(samples, true), class: k % INDEX_EVERY ? '' : 'index' }, layers.contours);
});
const route = make('path', { d: spline(ROUTE, false), class: 'route' }, layers.route);
const marks = [
  make('circle', { cx: ROUTE[0][0], cy: ROUTE[0][1], r: 7, class: 'mark' }, layers.marks),
  make('circle', { cx: ROUTE[4][0], cy: ROUTE[4][1], r: 7, class: 'mark' }, layers.marks),
  make('path', { d: `M${PEAK.x} ${PEAK.y - 18}l11 19h-22z`, class: 'summit' }, layers.marks),
];
const labels = [[2, '1 600'], [4, '1 200'], [6, '800']].map(([k, text]) => {
  const [x, y] = ringPoint(RADII[k], 0.75);
  const node = make('text', { x, y, dy: '0.35em', 'text-anchor': 'middle' }, layers.labels);
  node.textContent = text;
  return node;
});
[['Camp', ROUTE[0], 16, 4], ['1 842 m', [PEAK.x, PEAK.y], 18, -16]].forEach(([text, [x, y], dx, dy]) => {
  const node = make('text', { x: x + dx, y: y + dy, class: 'accent' }, layers.labels);
  node.textContent = text;
  labels.push(node);
});

// The pencil guide is a static copy, taken before any dash hides the ink.
const ghost = svg.cloneNode(true);
ghost.classList.add('ghost');
svg.before(ghost);

// Hide each stroke behind a dash of its own length. The small margin keeps round caps from
// leaking a dot at the start of a path that is fully offset.
const hide = (path) => {
  const length = path.getTotalLength();
  path.style.strokeDasharray = `${length + 2} ${length * 2}`;
  path.style.strokeDashoffset = length + 4;
};
[...contours, route].forEach(hide);

const notes = [...document.querySelectorAll('.note')];
const count = document.querySelector('[data-count]');
const fill = document.querySelector('[data-fill]');

// One timeline spans the whole track, so scroll progress and drawing progress are the same number.
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      const drawn = Math.max(0, Math.min(RINGS, Math.floor((p - CONTOUR_DRAW) / CONTOUR_STAGGER) + 1)) + (p >= ROUTE_AT + ROUTE_DRAW ? 1 : 0);
      count.textContent = String(drawn).padStart(2, '0');
      gsap.set(fill, { scaleX: p });
    },
  },
});
timeline
  .to(contours, { strokeDashoffset: 0, duration: CONTOUR_DRAW, stagger: CONTOUR_STAGGER, ease: 'none' }, 0)
  .to(route, { strokeDashoffset: 0, duration: ROUTE_DRAW, ease: 'none' }, ROUTE_AT)
  .fromTo(marks, { scale: 0, transformOrigin: '50% 50%' }, { scale: 1, duration: 0.06, stagger: 0.02, ease: 'back.out(2.5)' }, MARKS_AT)
  .fromTo(labels, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.06, stagger: 0.02, ease: 'none' }, LABELS_AT);

// Captions hold while their part of the drawing is being inked and swap when the next begins.
notes.forEach((note, i) => {
  if (i > 0) timeline.fromTo(note, { autoAlpha: 0, yPercent: 16 }, { autoAlpha: 1, yPercent: 0, duration: 0.07, ease: 'power2.out' }, NOTE_AT[i]);
  if (i < notes.length - 1) timeline.to(note, { autoAlpha: 0, yPercent: -12, duration: 0.06, ease: 'power2.in' }, NOTE_AT[i + 1] - 0.06);
});
