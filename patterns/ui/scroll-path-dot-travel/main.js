/**
 * Scroll-driven dot travel along a page-edge path. A winding SVG path is built to the
 * viewport's exact pixel size and pinned to the right edge; scroll progress moves a dot
 * along its length (getPointAtLength) and draws the line behind it with stroke-dashoffset.
 * Milestone nodes sit at the scroll fractions where each release section reaches the
 * viewport's centre band, so the dot passes a node exactly when that section becomes
 * the current one.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the dot lags behind the scroll
const BENDS = 3.5; // full side-to-side sweeps over one viewport height
const AMPLITUDE = 26; // px the path swings either side of the rail centre
const SAMPLES = 160; // points used to build the smooth winding curve
const CENTER_BAND = 0.55; // a section becomes current when its top passes this viewport fraction
// ---------------------------------------------------------------------------------------------

const NS = 'http://www.w3.org/2000/svg';
const rail = document.querySelector('[data-rail]');
const svg = rail.querySelector('svg');
const guide = svg.querySelector('[data-guide]');
const draw = svg.querySelector('[data-draw]');
const nodesG = svg.querySelector('[data-nodes]');
const dot = svg.querySelector('[data-dot]');
const readout = document.querySelector('[data-readout]');
const sections = [...document.querySelectorAll('[data-release]')];

let len = 1;
let fracs = [];
const prog = { p: 0 };

function measure() {
  const w = rail.clientWidth || 150;
  const h = rail.clientHeight || window.innerHeight;
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.setAttribute('width', String(w));
  svg.setAttribute('height', String(h));

  const cx = w * 0.44;
  let d = '';
  for (let i = 0; i <= SAMPLES; i++) {
    const y = (i / SAMPLES) * h;
    const x = cx + Math.sin((y / h) * Math.PI * BENDS * 2) * AMPLITUDE;
    d += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  guide.setAttribute('d', d);
  draw.setAttribute('d', d);
  len = draw.getTotalLength();
  draw.setAttribute('stroke-dasharray', String(len));

  const scrollMax = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  fracs = sections.map((section) =>
    gsap.utils.clamp(0, 1, (section.offsetTop - window.innerHeight * CENTER_BAND) / scrollMax)
  );

  nodesG.textContent = '';
  sections.forEach((section, i) => {
    const pt = draw.getPointAtLength(fracs[i] * len);
    const node = document.createElementNS(NS, 'circle');
    node.setAttribute('class', 'node');
    node.setAttribute('cx', pt.x.toFixed(1));
    node.setAttribute('cy', pt.y.toFixed(1));
    nodesG.appendChild(node);
    const label = document.createElementNS(NS, 'text');
    label.setAttribute('class', 'nodelabel');
    label.setAttribute('x', (pt.x - 13).toFixed(1));
    label.setAttribute('y', (pt.y + 3.5).toFixed(1));
    label.setAttribute('text-anchor', 'end');
    label.textContent = section.dataset.version;
    nodesG.appendChild(label);
  });
}

function render() {
  const p = prog.p;
  const pt = draw.getPointAtLength(p * len);
  dot.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
  draw.setAttribute('stroke-dashoffset', String(len * (1 - p)));
  readout.textContent = String(Math.round(p * 100)).padStart(3, '0');

  let current = 0;
  fracs.forEach((f, i) => {
    if (p >= f - 0.004) current = i;
  });
  sections.forEach((section, i) => section.classList.toggle('is-current', i === current));
  const nodes = [...nodesG.querySelectorAll('.node')];
  const labels = [...nodesG.querySelectorAll('.nodelabel')];
  nodes.forEach((n, i) => n.classList.toggle('is-on', i <= current));
  labels.forEach((n, i) => n.classList.toggle('is-on', i <= current));
}

measure();
render();

gsap.timeline({
  scrollTrigger: { trigger: '.page', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  onUpdate: render,
}).to(prog, { p: 1, ease: 'none', duration: 1 }, 0);

window.addEventListener('resize', () => {
  measure();
  render();
});
