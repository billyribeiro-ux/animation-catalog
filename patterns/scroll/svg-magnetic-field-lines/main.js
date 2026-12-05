/**
 * Dipole field lines around a bar magnet that scroll slides across a pinned stage. Every
 * update recomputes each line as r(φ) = R·sin²φ around the magnet's current position, points
 * four fixed probe needles along the local field vector, and updates their flux badges.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.4; // seconds the magnet lags behind the scroll
const TRACK_VH = 560; // scroll track length, in viewport heights
const LOOPS = 6; // nested field lines per pole pair
const BASE_R = 38; // px radius of the innermost line
const R_STEP = 48; // px between successive line constants
const FIELD_K = 4; // scales computed flux into readable µT
const MOMENT = 12; // dipole moment used by the badge and readout
const MW = 150; // magnet width, px
const MH = 34; // magnet height, px
const PROBES = [
  [0.13, 0.2],
  [0.87, 0.2],
  [0.13, 0.8],
  [0.87, 0.8],
]; // fixed probe positions as viewport fractions
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const svg = document.querySelector('[data-field]');
const slideEl = document.querySelector('[data-slide]');
const track = document.querySelector('[data-track]');
track.style.height = TRACK_VH + 'vh';

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs) => {
  const node = document.createElementNS(NS, tag);
  for (const k in attrs) node.setAttribute(k, attrs[k]);
  return node;
};

let loops = [];
let magnetG = null;
let badge = null;
let probes = [];
let progress = 0;

function build() {
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  svg.setAttribute('width', w);
  svg.setAttribute('height', h);
  svg.innerHTML = '';
  loops = [];
  for (let i = 0; i < LOOPS; i++) {
    const p = el('path', { class: 'loop' });
    p.setAttribute('opacity', (0.85 - i * 0.11).toFixed(2));
    svg.appendChild(p);
    loops.push(p);
  }
  magnetG = el('g', {});
  magnetG.appendChild(el('rect', { x: 0, y: 0, width: MW / 2, height: MH, rx: 5, class: 'mag-s' }));
  magnetG.appendChild(el('rect', { x: MW / 2, y: 0, width: MW / 2, height: MH, rx: 5, class: 'mag-n' }));
  magnetG.appendChild(el('line', { x1: MW / 2, y1: 0, x2: MW / 2, y2: MH, class: 'mag-div' }));
  const sLabel = el('text', { x: MW * 0.25, y: MH / 2 + 4, class: 'mag-label' });
  sLabel.textContent = 'S';
  const nLabel = el('text', { x: MW * 0.75, y: MH / 2 + 4, class: 'mag-label' });
  nLabel.textContent = 'N';
  badge = el('text', { x: MW / 2, y: MH + 18, class: 'badge' });
  magnetG.appendChild(sLabel);
  magnetG.appendChild(nLabel);
  magnetG.appendChild(badge);
  svg.appendChild(magnetG);
  probes = PROBES.map((f, i) => {
    const g = el('g', {});
    g.appendChild(el('circle', { cx: 0, cy: 0, r: 3, class: 'probe-dot' }));
    const needle = el('line', { x1: 0, y1: -13, x2: 0, y2: 13, class: 'needle' });
    g.appendChild(needle);
    const name = el('text', { x: 0, y: -22, class: 'p-label' });
    name.textContent = 'P' + (i + 1);
    const value = el('text', { x: 0, y: 30, class: 'p-value' });
    g.appendChild(name);
    g.appendChild(value);
    svg.appendChild(g);
    return { g, needle, value, px: w * f[0], py: h * f[1] };
  });
}

// Field of a dipole with moment M along +x, at (px, py) relative to the magnet centre.
function flux(px, py, mx, my) {
  const dx = px - mx;
  const dy = py - my;
  const r = Math.max(40, Math.hypot(dx, dy));
  const r3 = r * r * r;
  const bx = (FIELD_K * ((3 * dx * dx) / r - MOMENT)) / r3;
  const by = (FIELD_K * (3 * dx * dy)) / r3;
  return { mag: Math.hypot(bx, by), ang: Math.atan2(by, bx) };
}

function loopPath(mx, my, R) {
  const STEPS = 40;
  const f0 = 0.1;
  const f1 = Math.PI - 0.1;
  let d = '';
  for (let k = 0; k <= STEPS; k++) {
    const f = f0 + (f1 - f0) * (k / STEPS);
    const s = Math.sin(f);
    const r = R * s * s;
    d += (k ? 'L' : 'M') + (mx + Math.cos(f) * r).toFixed(1) + ' ' + (my - s * r).toFixed(1);
  }
  for (let k = STEPS; k >= 0; k--) {
    const f = f0 + (f1 - f0) * (k / STEPS);
    const s = Math.sin(f);
    const r = R * s * s;
    d += 'L' + (mx + Math.cos(f) * r).toFixed(1) + ' ' + (my + s * r).toFixed(1);
  }
  return d;
}

function render(p) {
  progress = p;
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  const mx = w * 0.16 + w * 0.68 * p;
  const my = h * 0.52 + Math.sin(p * Math.PI * 2) * h * 0.055;
  for (let i = 0; i < LOOPS; i++) {
    loops[i].setAttribute('d', loopPath(mx, my, BASE_R + i * R_STEP));
  }
  magnetG.setAttribute('transform', 'translate(' + (mx - MW / 2).toFixed(1) + ' ' + (my - MH / 2).toFixed(1) + ')');
  badge.textContent = 'x = ' + (0.16 + 0.68 * p).toFixed(2) + ' W';
  for (const probe of probes) {
    const f = flux(probe.px, probe.py, mx, my);
    probe.g.setAttribute('transform', 'translate(' + probe.px.toFixed(1) + ' ' + probe.py.toFixed(1) + ')');
    probe.needle.setAttribute('transform', 'rotate(' + ((f.ang * 180) / Math.PI + 90).toFixed(1) + ')');
    const uT = f.mag * 1e6;
    probe.value.textContent = uT >= 1000 ? (uT / 1000).toFixed(2) + ' mT' : uT.toFixed(1) + ' µT';
  }
  slideEl.textContent = String(Math.round(p * 100)).padStart(3, '0') + '%';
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
