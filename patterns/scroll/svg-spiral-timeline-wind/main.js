/**
 * Spiral timeline. A three-turn Archimedean spiral is generated from math; scroll scrubs a
 * stroke draw from the outer end of the arc inward to the hub. Faint rings mark each full
 * rotation (one era per turn) and milestone dots light up the instant the drawn line passes
 * their arc-length fraction. Year and milestone counter at the hub read the same progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TURN_COUNT = 3; // one era per full rotation
const SCRUB = 0.6; // seconds the draw lags behind the scroll
const TRACK_VH = 600; // scroll track length, in viewport heights
const FIRST_YEAR = 1923;
const SPAN_YEARS = 50;
const SAMPLES = 560; // polyline samples along the spiral
const MILESTONE_SPAN = 9.3; // spreads milestones inside the last rotation
// ---------------------------------------------------------------------------------------------

const MILESTONES = [
  ['1923', 'First harbour broadcast'],
  ['1929', 'The Kvist Hill mast'],
  ['1936', 'Overseas service begins'],
  ['1943', 'A silent summer'],
  ['1949', 'FM trials at dawn'],
  ['1954', 'The morning magazine'],
  ['1961', 'First stereo concerts'],
  ['1967', 'Round-the-clock news'],
  ['1973', 'Golden jubilee broadcast'],
];

const stage = document.querySelector('.stage');
const svg = document.querySelector('[data-spiral]');
const hub = document.querySelector('[data-hub]');
const yearEl = hub.querySelector('[data-year]');
const metaEl = hub.querySelector('[data-meta]');
const eraRows = Array.from(document.querySelectorAll('[data-era]'));
const track = document.querySelector('[data-track]');
track.style.height = TRACK_VH + 'vh';

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs) => {
  const node = document.createElementNS(NS, tag);
  for (const k in attrs) node.setAttribute(k, attrs[k]);
  return node;
};

let arc = null;
let L = 1;
let marks = [];
let progress = 0;

function build() {
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  svg.setAttribute('width', w);
  svg.setAttribute('height', h);
  svg.innerHTML = '';
  const cx = w * 0.36;
  const cy = h * 0.55;
  const rMax = Math.min(w * 0.32, h * 0.385);
  const rMin = 13;
  const total = TURN_COUNT * Math.PI * 2;
  const b = (rMax - rMin) / total;
  const pts = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const th = (i / SAMPLES) * total;
    const r = rMax - b * th;
    const a = -Math.PI / 2 + th;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  const d = 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
  svg.appendChild(el('path', { d, class: 'guide' }));
  [1, 2].forEach((turns) => {
    svg.appendChild(el('circle', { cx, cy, r: Math.max(4, rMax - b * turns * Math.PI * 2).toFixed(1), class: 'ring' }));
  });
  arc = el('path', { d, class: 'arc' });
  svg.appendChild(arc);
  const dyn = el('g', {});
  svg.appendChild(dyn);
  L = arc.getTotalLength();
  arc.setAttribute('stroke-dasharray', L + ' ' + L);

  // cumulative chord length, so each milestone knows its fraction of the arc
  const cum = new Float64Array(SAMPLES + 1);
  for (let i = 1; i <= SAMPLES; i++) {
    cum[i] = cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  }
  const placed = [];
  marks = MILESTONES.map((m, i) => {
    const idx = Math.round((((i + 0.55) * total) / MILESTONE_SPAN / total) * SAMPLES);
    const frac = cum[idx] / cum[SAMPLES];
    const px = pts[idx][0];
    const py = pts[idx][1];
    const r = Math.hypot(px - cx, py - cy);
    const ux = (px - cx) / r;
    const uy = (py - cy) / r;
    const out = 16 + (1 - r / rMax) * 40; // inner milestones push their labels further out
    const lx = px + ux * out;
    let ly = py + uy * out;
    const anchor = lx >= cx ? 'start' : 'end';
    const g = el('g', { class: 'ms' });
    g.appendChild(el('circle', { cx: px.toFixed(1), cy: py.toFixed(1), r: 4.5, class: 'dot' }));
    const label = el('text', {
      x: lx.toFixed(1),
      y: ly.toFixed(1),
      class: 'lab',
      'text-anchor': anchor,
      'dominant-baseline': 'middle',
    });
    const yr = el('tspan', { class: 'yr' });
    yr.textContent = m[0];
    const rest = el('tspan', { dx: '7' });
    rest.textContent = m[1];
    label.appendChild(yr);
    label.appendChild(rest);
    g.appendChild(label);
    dyn.appendChild(g);
    // greedy de-confliction: nudge the label down until its box clears the placed ones
    const w = label.getComputedTextLength();
    const x0 = anchor === 'start' ? lx : lx - w;
    const x1 = x0 + w;
    for (let guard = 0; guard < 8; guard++) {
      const hit = placed.some((b) => x1 > b.x0 && x0 < b.x1 && Math.abs(ly - b.ly) < 17);
      if (!hit) break;
      ly += 17;
      label.setAttribute('y', ly.toFixed(1));
    }
    placed.push({ x0, x1, ly });
    return { frac, g };
  });
  hub.style.left = cx + 'px';
  hub.style.top = cy + 'px';
}

function render(p) {
  progress = p;
  arc.setAttribute('stroke-dashoffset', (L * (1 - p)).toFixed(1));
  let count = 0;
  for (const m of marks) {
    const on = p >= m.frac - 0.002;
    m.g.classList.toggle('on', on);
    if (on) count++;
  }
  const era = Math.min(2, Math.floor(p * 3));
  eraRows.forEach((row, i) => row.classList.toggle('on', i === era));
  yearEl.textContent = String(Math.round(FIRST_YEAR + p * SPAN_YEARS));
  metaEl.textContent = 'ERA ' + ['I', 'II', 'III'][era] + ' · MILESTONES ' + count + '/9';
}

build();
render(0);
const state = { p: 0 };
gsap.to(state, {
  p: 1,
  ease: 'none',
  duration: 1,
  onUpdate: () => render(state.p),
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

window.addEventListener('resize', () => {
  build();
  render(progress);
});
