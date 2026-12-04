/**
 * Forking-path narrative split.
 *
 * A tall journey map scrolls with the page. The trail is built from SVG paths in pixel
 * coordinates (rebuilt on resize): a shared spine forks into a ridge branch and a river
 * branch, the branches reconverge at each camp, then fork again the other way. Two
 * travelers (dots) ride the paths at positions derived from one scrubbed progress value,
 * and each path reveals itself just ahead of the walkers with a stroke-dash draw.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds the walk lags behind the scroll
const STROKE = 4; // trail stroke width, px
// Journey plan: named segments with the progress window each occupies and who walks it.
// kind: 'shared' walks both travelers side by side; 'fork' splits them onto branch a/b.
const PLAN = [
  { kind: 'shared', window: [0.0, 0.16] },
  { kind: 'fork', window: [0.16, 0.46] },
  { kind: 'shared', window: [0.46, 0.56] },
  { kind: 'fork', window: [0.56, 0.86] },
  { kind: 'shared', window: [0.86, 1.0] },
];
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('.track');
const map = document.querySelector('[data-map]');
const chapters = [...document.querySelectorAll('[data-chapter]')];

const svgNS = 'http://www.w3.org/2000/svg';
const COLOR_A = '#d95d1e';
const COLOR_B = '#2f7f74';
const INK = '#8b8371';

// Geometry in fractional coordinates: each path is a cubic-ish chain of points.
const GEO = {
  spine1: [[0.5, 0.03], [0.46, 0.09], [0.53, 0.14], [0.5, 0.19]],
  branch1a: [[0.5, 0.19], [0.36, 0.24], [0.27, 0.33], [0.3, 0.43], [0.4, 0.48], [0.5, 0.51]],
  branch1b: [[0.5, 0.19], [0.64, 0.25], [0.74, 0.33], [0.7, 0.44], [0.6, 0.49], [0.5, 0.51]],
  spine2: [[0.5, 0.51], [0.47, 0.56], [0.53, 0.6], [0.5, 0.64]],
  branch2a: [[0.5, 0.64], [0.66, 0.68], [0.76, 0.75], [0.72, 0.85], [0.6, 0.89], [0.5, 0.92]],
  branch2b: [[0.5, 0.64], [0.35, 0.69], [0.25, 0.76], [0.29, 0.86], [0.4, 0.9], [0.5, 0.92]],
  spine3: [[0.5, 0.92], [0.48, 0.95], [0.5, 0.975]],
};
// Fork/join nodes get little rings.
const NODES = [
  { x: 0.5, y: 0.19, label: 'Fork — mile 2' },
  { x: 0.5, y: 0.51, label: 'Camp Hollow — mile 6' },
  { x: 0.5, y: 0.64, label: 'Fork — mile 8' },
  { x: 0.5, y: 0.975, label: 'Fire ring — mile 12' },
];

let width = 1;
let height = 1;
let sharedPaths = [];
let branchAPaths = [];
let branchBPaths = [];

function toPoints(fracs) {
  return fracs.map(([x, y]) => [x * width, y * height]);
}
function pathD(points) {
  let d = `M${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < points.length - 1; i++) {
    const mx = (points[i][0] + points[i + 1][0]) / 2;
    const my = (points[i][1] + points[i + 1][1]) / 2;
    d += ` Q${points[i][0]} ${points[i][1]} ${mx} ${my}`;
  }
  const last = points[points.length - 1];
  d += ` L${last[0]} ${last[1]}`;
  return d;
}

function build() {
  width = Math.max(1, track.clientWidth);
  height = Math.max(1, track.clientHeight);
  map.setAttribute('viewBox', `0 0 ${width} ${height}`);
  map.textContent = '';

  const makePath = (d, color, dash, opacity = 1) => {
    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', d);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', color);
    path.setAttribute('stroke-width', dash ? 1.5 : STROKE);
    if (dash) path.setAttribute('stroke-dasharray', '2 7');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('opacity', opacity);
    map.appendChild(path);
    return path;
  };

  // Faint underlay: the whole journey as dotted plan lines.
  for (const key of Object.keys(GEO)) makePath(pathD(toPoints(GEO[key])), INK, true, 0.5);

  // The walked trails, drawn ahead of the travelers.
  sharedPaths = [GEO.spine1, GEO.spine2, GEO.spine3].map((g) => makePath(pathD(toPoints(g)), '#4a4438', false, 0.9));
  branchAPaths = [GEO.branch1a, GEO.branch2a].map((g) => makePath(pathD(toPoints(g)), COLOR_A, false));
  branchBPaths = [GEO.branch1b, GEO.branch2b].map((g) => makePath(pathD(toPoints(g)), COLOR_B, false));

  for (const node of NODES) {
    const ring = document.createElementNS(svgNS, 'circle');
    ring.setAttribute('cx', node.x * width);
    ring.setAttribute('cy', node.y * height);
    ring.setAttribute('r', 9);
    ring.setAttribute('fill', '#f3efe6');
    ring.setAttribute('stroke', '#4a4438');
    ring.setAttribute('stroke-width', 2);
    map.appendChild(ring);

    const text = document.createElementNS(svgNS, 'text');
    text.setAttribute('x', node.x * width + 18);
    text.setAttribute('y', node.y * height + 4);
    text.setAttribute('fill', '#8b8371');
    text.setAttribute('font-size', '12');
    text.setAttribute('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace');
    text.setAttribute('letter-spacing', '0.12em');
    text.textContent = node.label.toUpperCase();
    map.appendChild(text);
  }

  // Travelers ride on top of everything.
  travelerA = document.createElementNS(svgNS, 'g');
  travelerB = document.createElementNS(svgNS, 'g');
  for (const [g, color] of [[travelerA, COLOR_A], [travelerB, COLOR_B]]) {
    const halo = document.createElementNS(svgNS, 'circle');
    halo.setAttribute('r', 14);
    halo.setAttribute('fill', color);
    halo.setAttribute('opacity', 0.22);
    const dot = document.createElementNS(svgNS, 'circle');
    dot.setAttribute('r', 7);
    dot.setAttribute('fill', color);
    dot.setAttribute('stroke', '#f3efe6');
    dot.setAttribute('stroke-width', 2.5);
    g.appendChild(halo);
    g.appendChild(dot);
    map.appendChild(g);
  }

  // Prepare each walked path for a dash-draw reveal.
  for (const path of [...sharedPaths, ...branchAPaths, ...branchBPaths]) {
    const len = path.getTotalLength();
    path.dataset.len = len;
    path.setAttribute('stroke-dasharray', `${len} ${len}`);
    path.setAttribute('stroke-dashoffset', len);
  }
}

let travelerA = null;
let travelerB = null;
let lastKnown = 0;

const pointAt = (path, t) => {
  const len = Number(path.dataset.len);
  return path.getPointAtLength(Math.max(0, Math.min(1, t)) * len);
};

function place(progress) {
  lastKnown = progress;
  // Which plan segment does this progress fall in?
  let index = PLAN.findIndex((seg) => progress <= seg.window[1]);
  if (index < 0) index = PLAN.length - 1;
  const seg = PLAN[index];
  const t = (progress - seg.window[0]) / (seg.window[1] - seg.window[0]);

  let pa;
  let pb;
  if (seg.kind === 'shared') {
    // Shared spines: PLAN indexes 0, 2, 4 map onto spine1, spine2, spine3.
    const path = sharedPaths[Math.floor(index / 2)];
    const pt = pointAt(path, t);
    pa = { x: pt.x - 13, y: pt.y };
    pb = { x: pt.x + 13, y: pt.y };
  } else {
    // Forks: fork index 0 -> branch set 0, fork 1 -> branch set 1.
    const set = index === 1 ? 0 : 1;
    pa = pointAt(branchAPaths[set], t);
    pb = pointAt(branchBPaths[set], t);
  }
  travelerA.setAttribute('transform', `translate(${pa.x} ${pa.y})`);
  travelerB.setAttribute('transform', `translate(${pb.x} ${pb.y})`);

  // Reveal each trail just ahead of the walkers.
  sharedPaths.forEach((path, i) => {
    const win = PLAN[[0, 2, 4][i]].window;
    const reveal = Math.min(1, Math.max(0, (progress - win[0]) / (win[1] - win[0])) + 0.06);
    path.setAttribute('stroke-dashoffset', Number(path.dataset.len) * (1 - reveal));
  });
  branchAPaths.forEach((path, i) => {
    const win = PLAN[[1, 3][i]].window;
    const reveal = Math.min(1, Math.max(0, (progress - win[0]) / (win[1] - win[0])) + 0.05);
    path.setAttribute('stroke-dashoffset', Number(path.dataset.len) * (1 - reveal));
  });
  branchBPaths.forEach((path, i) => {
    const win = PLAN[[1, 3][i]].window;
    const reveal = Math.min(1, Math.max(0, (progress - win[0]) / (win[1] - win[0])) + 0.05);
    path.setAttribute('stroke-dashoffset', Number(path.dataset.len) * (1 - reveal));
  });

  // Chapters surface as the pair reaches them.
  const gates = [0, 0.2, 0.6, 0.9];
  chapters.forEach((chapter, i) => {
    const show = progress >= gates[i];
    gsap.set(chapter, { autoAlpha: show ? 1 : 0, y: show ? 0 : 26 });
  });
}

build();
place(0);

gsap.timeline({
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      place(self.progress);
    },
  },
});

window.addEventListener('resize', () => {
  build();
  place(lastKnown);
});
