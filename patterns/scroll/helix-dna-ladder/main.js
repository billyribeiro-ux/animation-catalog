/**
 * Helix DNA ladder: a vertical double-helix of paired data nodes twists around its central
 * axis in sync with scroll progress, with depth-scaled nodes and smooth backbone ribbons.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds the helix twist trails scroll
const PAIRS = 14; // number of paired base rungs
const AMPLITUDE = 132; // horizontal radius of the helix in SVG px
const TOTAL_TWIST = Math.PI * 3; // radians rotated across the full scroll track
// ---------------------------------------------------------------------------------------------

const PAIRS_LABELS = ['A–T', 'G–C', 'C–G', 'T–A', 'G–C', 'A–T', 'T–A', 'C–G', 'A–T', 'G–C', 'C–G', 'T–A', 'A–T', 'G–C'];
const strandA = document.querySelector('[data-strand-a]');
const strandB = document.querySelector('[data-strand-b]');
const rungsGroup = document.querySelector('[data-rungs]');
const angleEl = document.querySelector('[data-angle]');
const pairEl = document.querySelector('[data-pair]');

const SVG_NS = 'http://www.w3.org/2000/svg';
const rungs = [];

for (let i = 0; i < PAIRS; i++) {
  const y = 46 + (i / (PAIRS - 1)) * 528;
  const g = document.createElementNS(SVG_NS, 'g');
  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('y1', y.toFixed(1));
  line.setAttribute('y2', y.toFixed(1));
  line.setAttribute('stroke', 'rgba(233,241,248,0.28)');
  line.setAttribute('stroke-width', '1.5');

  const nodeA = document.createElementNS(SVG_NS, 'circle');
  nodeA.setAttribute('cy', y.toFixed(1));
  nodeA.setAttribute('fill', '#4fd1c5');

  const nodeB = document.createElementNS(SVG_NS, 'circle');
  nodeB.setAttribute('cy', y.toFixed(1));
  nodeB.setAttribute('fill', '#f07167');

  const label = document.createElementNS(SVG_NS, 'text');
  label.setAttribute('x', '210');
  label.setAttribute('y', (y - 6).toFixed(1));
  label.setAttribute('text-anchor', 'middle');
  label.setAttribute('font-size', '10');
  label.setAttribute('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace');
  label.setAttribute('fill', '#9cb0c4');
  label.textContent = PAIRS_LABELS[i];

  g.append(line, label, nodeA, nodeB);
  rungsGroup.appendChild(g);
  rungs.push({ y, line, nodeA, nodeB, label });
}

function renderHelix(progress) {
  const phase = progress * TOTAL_TWIST;
  let pathA = '';
  let pathB = '';

  rungs.forEach((rung, i) => {
    const theta = phase + i * 0.48;
    const sin = Math.sin(theta);
    const cos = Math.cos(theta);
    const xA = 210 + sin * AMPLITUDE;
    const xB = 210 - sin * AMPLITUDE;

    pathA += `${i === 0 ? 'M' : 'L'} ${xA.toFixed(1)} ${rung.y.toFixed(1)} `;
    pathB += `${i === 0 ? 'M' : 'L'} ${xB.toFixed(1)} ${rung.y.toFixed(1)} `;

    rung.line.setAttribute('x1', xA.toFixed(1));
    rung.line.setAttribute('x2', xB.toFixed(1));
    rung.line.setAttribute('stroke-opacity', (0.16 + Math.abs(sin) * 0.36).toFixed(2));

    const rA = 6.5 + cos * 3.2;
    const rB = 6.5 - cos * 3.2;
    rung.nodeA.setAttribute('cx', xA.toFixed(1));
    rung.nodeA.setAttribute('r', rA.toFixed(1));
    rung.nodeA.setAttribute('fill-opacity', (0.45 + (cos + 1) * 0.275).toFixed(2));

    rung.nodeB.setAttribute('cx', xB.toFixed(1));
    rung.nodeB.setAttribute('r', rB.toFixed(1));
    rung.nodeB.setAttribute('fill-opacity', (0.45 + (-cos + 1) * 0.275).toFixed(2));

    rung.label.setAttribute('opacity', Math.abs(sin) > 0.38 ? '0.85' : '0.18');
  });

  strandA.setAttribute('d', pathA);
  strandB.setAttribute('d', pathB);

  const deg = Math.round((phase * 180) / Math.PI);
  angleEl.textContent = `${String(deg).padStart(3, '0')}°`;
  const idx = Math.min(PAIRS - 1, Math.floor(progress * PAIRS));
  pairEl.textContent = `${String(idx + 1).padStart(2, '0')} · ${PAIRS_LABELS[idx]}`;
}

renderHelix(0);

const proxy = { p: 0 };
gsap.to(proxy, {
  p: 1,
  ease: 'none',
  onUpdate() {
    renderHelix(proxy.p);
  },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
