/**
 * Map zoom. A pinned illustrated map dives into regions as the page scrolls: the camera
 * eases from the whole archipelago to a harbour and on to the end of its breakwater, with
 * the scale interpolated in log space so every dive feels even. Detail tiers (fine grid,
 * streets, buildings, labels) fade in as they come into range, labels keep a constant size
 * on screen and a mini-map frames the current view.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the camera lags behind the scroll
const PANEL = 360; // px width of the guide panel; the camera aims at the centre of the rest
const STOPS = [ // camera stops: the point in focus and the scale
  { x: 820, y: 360, scale: 1 },
  { x: 925, y: 432, scale: 3.2 },
  { x: 975, y: 452, scale: 7 },
];
const HOLD = [0.06, 0.44, 0.56, 0.94]; // timeline fractions where the camera rests before each dive
const METRES_PER_UNIT = 10; // map scale, used by the scale bar
const BARS = [50, 100, 200, 250, 500, 1000, 2000, 5000]; // scale bar candidates, in metres
// Zoom window, as log2 of the scale, in which each detail tier fades in and out.
const TIERS = {
  title: { in: [0, 0], out: [0.2, 0.7] },
  far: { in: [0, 0], out: [0.3, 0.85] },
  fine: { in: [0.8, 1.4] },
  streets: { in: [0.4, 1.05] },
  mid: { in: [0.85, 1.35], out: [2.25, 2.6] },
  blocks: { in: [1.95, 2.45] },
  near: { in: [2.25, 2.7] },
};
const WINDOWS = [[0, 0.3], [0.36, 0.64], [0.74, 1]]; // when each guide stop is the active one
const PALETTE = {
  land: '#efe3c3', edge: '#8d7c55', ring: '#8ec3c5', grid: '#1f5a63', relief: '#e6d7ae', tree: '#b7c79c',
  route: '#d9482b', field: ['#eadcb8', '#e4d3aa', '#efe4c6'], fieldEdge: '#cdb98d', park: '#c3d6ad',
  street: '#fffaf0', main: '#ffffff', quay: '#e9c98a', dock: '#c9a978', block: '#dcc4a0', blockEdge: '#9c7f5c',
  market: '#e7ad74', plaza: '#f6efdd',
};
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const map = document.querySelector('.map');
const cameraGroup = document.querySelector('[data-camera]');
const tiers = [...canvas.querySelectorAll('[data-level]')];
const tier = (name) => canvas.querySelector(`[data-level="${name}"]`);
const markers = [...canvas.querySelectorAll('[data-marker]')];
const mini = document.querySelector('[data-mini]');
const view = document.querySelector('[data-view]');
const bar = document.querySelector('[data-bar]');
const scaleLabel = document.querySelector('[data-scale]');
const zoomLabel = document.querySelector('[data-zoom]');
const stopItems = [...document.querySelectorAll('[data-stop]')];

const f = (n) => n.toFixed(1);
const hash = (n) => {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};
const bump = (x, center, width) => Math.exp(-(((x - center) / width) ** 2));
// 0 before `from`, 1 from `to` onward; a zero-width window is always fully on.
const ramp = (value, from, to) => (to - from < 1e-6 ? 1 : gsap.utils.clamp(0, 1, (value - from) / (to - from)));

// Closed Catmull-Rom spline through anchor points, emitted as cubic Béziers.
const smooth = (points) => {
  const n = points.length;
  const at = (i) => points[((i % n) + n) % n];
  let d = `M${f(at(0)[0])} ${f(at(0)[1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return `${d}Z`;
};
// An irregular island: points around an ellipse with a noisy radius.
const blob = (cx, cy, rx, ry, seed, n = 9) =>
  smooth(
    Array.from({ length: n }, (_, i) => {
      const angle = (i / n) * Math.PI * 2;
      const r = 0.78 + hash(seed + i) * 0.36;
      return [cx + Math.cos(angle) * rx * r, cy + Math.sin(angle) * ry * r];
    }),
  );
const grid = (step, x0, x1, y0, y1) => {
  let d = '';
  for (let x = x0 + step; x < x1; x += step) d += `M${x} ${y0}V${y1}`;
  for (let y = y0 + step; y < y1; y += step) d += `M${x0} ${y}H${x1}`;
  return d;
};
const label = (x, y, text, cls = '', anchor = 'middle') => `<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}">${text}</text>`;

// The south shore of the main island is a function, so streets, piers and the quay can all
// be laid out against it.
const coast = (x) => 456 - 0.25 * (x - 960) - 22 * bump(x, 905, 60) + 2.5 * Math.sin(x / 17);

// Land: a mainland strip at the top, the main island and six islets.
const anchors = [
  [548, 372], [560, 300], [606, 236], [684, 190], [780, 166], [880, 168], [968, 196], [1040, 240],
  [1084, 300], [1096, 364], [1070, 410],
];
for (let x = 1030; x >= 600; x -= 18) anchors.push([x, coast(x)]);
anchors.push([540, 500], [520, 452], [528, 410]);
const isle = smooth(anchors);
const mainland = `<path d="M0 0H1280V72C1160 96 1080 58 960 86S760 70 640 94S420 62 300 86S120 98 0 72Z" fill="${PALETTE.land}" stroke="${PALETTE.edge}"/>`;
const islets = [[1140, 236, 34, 24, 21], [1182, 470, 22, 15, 31], [1052, 616, 46, 24, 41], [540, 616, 40, 20, 51], [586, 132, 30, 18, 61], [1180, 150, 26, 18, 71]]
  .map(([cx, cy, rx, ry, seed]) => `<path d="${blob(cx, cy, rx, ry, seed)}" fill="${PALETTE.land}" stroke="${PALETTE.edge}"/>`)
  .join('');
const island = `<path d="${isle}" fill="${PALETTE.land}" stroke="${PALETTE.edge}" stroke-width="1.4"/>`;
mini.innerHTML = mainland + islets + island;

// Base map: graticule, vintage coast rings, relief, woodland and a route with three stops.
let trees = '';
for (let i = 0; i < 54; i++) trees += `<circle cx="${f(640 + hash(i + 400) * 260)}" cy="${f(230 + hash(i + 500) * 120)}" r="2.6"/>`;
tier('world').innerHTML =
  mainland +
  `<path d="${grid(80, 0, 1280, 0, 720)}" fill="none" stroke="${PALETTE.grid}" stroke-opacity=".13"/>` +
  [1.12, 1.07, 1.03].map((k) => `<path d="${isle}" transform="translate(810 356) scale(${k}) translate(-810 -356)" fill="none" stroke="${PALETTE.ring}" stroke-opacity="${(0.55 / k).toFixed(2)}"/>`).join('') +
  islets +
  island +
  [[700, 296, 40, 24, 7], [772, 250, 28, 16, 9], [650, 352, 22, 13, 11]].map(([cx, cy, rx, ry, seed]) => `<path d="${blob(cx, cy, rx, ry, seed)}" fill="${PALETTE.relief}" stroke="${PALETTE.fieldEdge}"/>`).join('') +
  `<g fill="${PALETTE.tree}">${trees}</g>` +
  `<path d="M790 318Q840 400 925 432T1018 486" fill="none" stroke="${PALETTE.route}" stroke-width="2" stroke-dasharray="7 5"/>`;
tier('fine').innerHTML = `<path d="${grid(16, 560, 1120, 300, 580)}" fill="none" stroke="${PALETTE.grid}" stroke-opacity=".18"/>`;

// Streets: a grid above the quay, clipped by the coast, plus fields, parks and piers.
let minor = '';
for (let x = 720; x <= 1028; x += 22) {
  if (x !== 922) minor += `<path d="M${x} ${x <= 900 ? 352 : 372}V${f(coast(x) - 9)}"/>`;
}
for (let y = 352; y <= 432; y += 20) {
  if (y === 412) continue;
  let end = 1040;
  while (end > 700 && coast(end) - 9 < y) end -= 2;
  minor += `<path d="M700 ${y}H${end}"/>`;
}
const main = `<path d="M922 326V${f(coast(922) - 9)}M690 412H1040"/>`;
let quay = `M700 ${f(coast(700) - 5)}`;
for (let x = 712; x <= 1040; x += 12) quay += `L${x} ${f(coast(x) - 5)}`;
const piers = [880, 930, 966].map((x) => `<rect x="${x - 2.5}" y="${f(coast(x) - 1)}" width="5" height="31" fill="${PALETTE.dock}" stroke="${PALETTE.edge}"/>`).join('');
const parks = [[764, 392], [830, 432], [962, 372], [1006, 392]].map(([x, y]) => `<rect x="${x + 2}" y="${y + 2}" width="18" height="16" rx="2" fill="${PALETTE.park}"/>`).join('');
const fields = [[640, 300], [690, 340], [620, 380], [680, 400], [740, 300]]
  .map(([x, y], i) => `<path d="M${x} ${y}L${x + 44 + hash(i + 70) * 10} ${y + 4}L${x + 40} ${y + 30}L${x - 4} ${y + 26}Z" fill="${PALETTE.field[i % PALETTE.field.length]}" stroke="${PALETTE.fieldEdge}"/>`)
  .join('');
tier('streets').innerHTML =
  `${fields}<path d="M660 484L740 478L748 500L668 506Z" fill="#d6dcbd"/>${parks}` +
  `<g fill="none" stroke="${PALETTE.street}" stroke-width="1.5">${minor}</g>` +
  `<g fill="none" stroke="${PALETTE.main}" stroke-width="3.2">${main}</g>` +
  `${piers}<path d="M996 446L1004 450L1020 482L1012 486Z" fill="${PALETTE.dock}" stroke="${PALETTE.edge}"/>` +
  `<path d="${quay}" fill="none" stroke="${PALETTE.quay}" stroke-width="2.4"/>`;

// Buildings: two lots per block near the quay, a fish market along the water and a square.
let blocks = '';
for (let x = 896; x <= 1028; x += 22) {
  for (const y of [392, 412]) {
    if (x === 940 && y === 412) continue;
    const seed = x * 7 + y;
    for (const [dx, w] of [[3, 7.2], [11.8, 7.2]]) {
      blocks += `<rect x="${f(x + dx)}" y="${f(y + 3 + hash(seed + dx) * 1.5)}" width="${w}" height="${f(9 + hash(seed + dx + 1) * 4.5)}"/>`;
    }
  }
}
const market = `M932 ${f(coast(932) - 17)}L976 ${f(coast(976) - 17)}L976 ${f(coast(976) - 7)}L932 ${f(coast(932) - 7)}Z`;
tier('blocks').innerHTML =
  `<g fill="${PALETTE.block}" stroke="${PALETTE.blockEdge}">${blocks}<path d="${market}" fill="${PALETTE.market}"/></g>` +
  `<rect x="941" y="413" width="20" height="18" fill="${PALETTE.plaza}" stroke="${PALETTE.blockEdge}"/>` +
  `<circle cx="951" cy="422" r="3" fill="none" stroke="${PALETTE.route}"/>` +
  `<circle cx="1018" cy="486" r="9" fill="${PALETTE.route}" opacity=".14"/>` +
  `<circle cx="1018" cy="486" r="3.6" class="mark"/>` +
  `<circle cx="1018" cy="486" r="1.3" fill="${PALETTE.route}"/>`;

// Labels, one tier per zoom range.
tier('title').innerHTML = label(760, 668, 'MERIDIAN BAY', 'spaced') + label(1150, 362, 'The Sound', 'sea');
tier('far').innerHTML =
  label(972, 424, 'Coral Harbour', '', 'start') + label(668, 338, 'Meridian Island') + label(1140, 274, 'Gull Rock') +
  label(540, 650, 'Sable Isle') + label(1000, 50, 'The Mainland');
tier('mid').innerHTML = label(850, 344, 'Old Town') + label(884, 478, 'The Quay', 'sea') + label(704, 498, 'Salt Marsh', 'sea');
tier('near').innerHTML =
  label(951, 422, 'Custom House Square') + label(954, 459, 'Fish Market') + label(1018, 504, 'Lantern Point') +
  label(930, 488, 'Pier 2') + label(966, 488, 'Pier 3');

// The camera is a plain object scrubbed by the timeline; z is log2 of the scale so that a
// zoom from 1x to 3.2x takes the same effort as one from 3.2x to about 10x.
const camera = { x: STOPS[0].x, y: STOPS[0].y, z: 0 };
let origin = { x: PANEL + (1280 - PANEL) / 2, y: 360 };

function render() {
  const scale = 2 ** camera.z;
  cameraGroup.setAttribute(
    'transform',
    `translate(${f(origin.x)} ${f(origin.y)}) scale(${scale.toFixed(4)}) translate(${f(-camera.x)} ${f(-camera.y)})`,
  );
  for (const group of tiers) {
    const config = TIERS[group.dataset.level];
    if (!config) continue;
    const shown = config.out ? 1 - ramp(camera.z, config.out[0], config.out[1]) : 1;
    group.style.opacity = Math.min(ramp(camera.z, config.in[0], config.in[1]), shown);
    // Labels keep their size on screen whatever the zoom.
    if (group.dataset.px) group.setAttribute('font-size', f(Number(group.dataset.px) / scale));
  }
  const progress = timeline.progress();
  const active = progress < 0.36 ? 0 : progress < 0.7 ? 1 : 2;
  markers.forEach((marker, index) => {
    marker.setAttribute('transform', `translate(${marker.dataset.x} ${marker.dataset.y}) scale(${f((index === active ? 1.3 : 0.8) / scale)})`);
  });
  // Mini-map: the rectangle is the part of the map currently on screen.
  view.setAttribute('x', f(camera.x - origin.x / scale));
  view.setAttribute('y', f(camera.y - origin.y / scale));
  view.setAttribute('width', f(1280 / scale));
  view.setAttribute('height', f(720 / scale));
  zoomLabel.textContent = `×${scale.toFixed(1)}`;
  const metres = BARS.filter((m) => (m / METRES_PER_UNIT) * scale <= 96).pop() ?? 50;
  const px = (metres / METRES_PER_UNIT) * scale;
  bar.setAttribute('d', `M0 8V20H${f(px)}V8`);
  const text = metres >= 1000 ? `${metres / 1000} km` : `${metres} m`;
  if (scaleLabel.textContent !== text) {
    scaleLabel.textContent = text;
    scaleLabel.setAttribute('x', f(px + 8));
  }
}

const timeline = gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});
timeline
  .to(camera, { x: STOPS[1].x, y: STOPS[1].y, z: Math.log2(STOPS[1].scale), duration: HOLD[1] - HOLD[0], ease: 'power2.inOut' }, HOLD[0])
  .to(camera, { x: STOPS[2].x, y: STOPS[2].y, z: Math.log2(STOPS[2].scale), duration: HOLD[3] - HOLD[2], ease: 'power2.inOut' }, HOLD[2])
  .set({}, {}, 1); // the last hold runs to the end of the scroll range
stopItems.forEach((item, index) => {
  const [from, to] = WINDOWS[index];
  if (from > 0) timeline.fromTo(item, { opacity: 0.42 }, { opacity: 1, duration: 0.08, ease: 'none' }, from);
  if (to < 1) timeline.to(item, { opacity: 0.42, duration: 0.08, ease: 'none' }, to);
});
timeline.eventCallback('onUpdate', render);

// World units are screen pixels at 1x, so the canvas follows the size of its element.
const resize = () => {
  const { width, height } = map.getBoundingClientRect();
  canvas.setAttribute('viewBox', `0 0 ${Math.max(1, width)} ${Math.max(1, height)}`);
  const wide = window.innerWidth >= 900;
  origin = { x: wide ? PANEL + (width - PANEL) / 2 : width / 2, y: height / 2 };
  render();
};
new ResizeObserver(resize).observe(map);
