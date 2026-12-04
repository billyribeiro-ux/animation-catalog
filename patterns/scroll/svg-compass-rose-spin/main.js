/**
 * Compass rose on a chart: the rose swings through a bearing range with the scroll while its
 * degree ring is revealed tick by tick and the cardinal letters arrive last, upright. The whole
 * rose is generated in script so the geometry stays exact.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the rose lags behind the scroll
const START_DEG = -38; // bearing at the top of the page
const END_DEG = 82; // bearing at the bottom
const TICK_REVEAL = [0.06, 0.62]; // timeline window over which the tick ring appears
// ---------------------------------------------------------------------------------------------

const NS = 'http://www.w3.org/2000/svg';
const CX = 450;
const CY = 450;
const el = (name, attrs, parent) => {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  parent.appendChild(node);
  return node;
};

// Rhumb lines radiating behind the rose
const rhumbs = document.getElementById('rhumbs');
for (let i = 0; i < 16; i++) {
  const a = (i / 16) * Math.PI * 2;
  el('line', { x1: CX, y1: CY, x2: CX + Math.sin(a) * 438, y2: CY - Math.cos(a) * 438 }, rhumbs);
}

const rose = document.querySelector('[data-rose]');
const letters = document.querySelector('[data-letters]');

// Degree ring: a tick every 5°, longer every 15°, longest at the cardinals
const ticks = [];
for (let d = 0; d < 360; d += 5) {
  const a = (d * Math.PI) / 180;
  const s = Math.sin(a);
  const c = Math.cos(a);
  const len = d % 90 === 0 ? 24 : d % 15 === 0 ? 15 : 8;
  ticks.push(
    el(
      'line',
      {
        x1: CX + s * 380,
        y1: CY - c * 380,
        x2: CX + s * (380 + len),
        y2: CY - c * (380 + len),
        stroke: 'rgba(41,34,25,0.75)',
        'stroke-width': d % 90 === 0 ? 2 : 1,
      },
      rose
    )
  );
}

// The eight-point star: long cardinals, short intercardinals, each split into a dark and a
// light half that meet at the centre
const INK = '#2c251a';
const PAPER = '#e8e0c9';
const DUN = '#8a7a5f';
const point = (deg, reach, halfW, dark, light) => {
  const a = (deg * Math.PI) / 180;
  const ux = Math.sin(a);
  const uy = -Math.cos(a);
  const px = Math.cos(a);
  const py = Math.sin(a);
  const tx = CX + ux * reach;
  const ty = CY + uy * reach;
  el(
    'polygon',
    {
      points: tx + ',' + ty + ' ' + (CX + px * halfW) + ',' + (CY + py * halfW) + ' ' + CX + ',' + CY,
      fill: dark,
      stroke: 'rgba(41,34,25,0.85)',
      'stroke-width': 1,
    },
    rose
  );
  el(
    'polygon',
    {
      points: tx + ',' + ty + ' ' + (CX - px * halfW) + ',' + (CY - py * halfW) + ' ' + CX + ',' + CY,
      fill: light,
      stroke: 'rgba(41,34,25,0.85)',
      'stroke-width': 1,
    },
    rose
  );
};
[0, 90, 180, 270].forEach((d) => point(d, 336, 34, INK, PAPER));
[45, 135, 225, 315].forEach((d) => point(d, 212, 26, DUN, PAPER));

el('circle', { cx: CX, cy: CY, r: 118, fill: 'none', stroke: 'rgba(41,34,25,0.8)', 'stroke-width': 1.4 }, rose);
el('circle', { cx: CX, cy: CY, r: 7, fill: INK }, rose);
el('path', { d: 'M450,66 L461,92 L450,110 L439,92 Z', fill: '#a63c2a' }, rose); // north marker

// Cardinal letters stay upright while the rose turns beneath them
const mains = [];
[
  ['N', 0],
  ['E', 90],
  ['S', 180],
  ['W', 270],
].forEach(([ch, deg]) => {
  const a = (deg * Math.PI) / 180;
  const t = el(
    'text',
    {
      x: CX + Math.sin(a) * 408,
      y: CY - Math.cos(a) * 408,
      'text-anchor': 'middle',
      'dominant-baseline': 'central',
      'font-size': 30,
      'font-weight': 650,
      fill: ch === 'N' ? '#a63c2a' : INK,
      class: 'rose-letter',
    },
    letters
  );
  t.textContent = ch;
  mains.push(t);
});
const inters = [];
[
  ['NE', 45],
  ['SE', 135],
  ['SW', 225],
  ['NW', 315],
].forEach(([ch, deg]) => {
  const a = (deg * Math.PI) / 180;
  const t = el(
    'text',
    {
      x: CX + Math.sin(a) * 408,
      y: CY - Math.cos(a) * 408,
      'text-anchor': 'middle',
      'dominant-baseline': 'central',
      'font-size': 15,
      'font-weight': 600,
      fill: 'rgba(41,34,25,0.65)',
      class: 'rose-letter',
    },
    letters
  );
  t.textContent = ch;
  inters.push(t);
});

gsap.set(ticks, { opacity: 0 });
gsap.set(inters, { opacity: 0 });
gsap.set(mains, { opacity: 0 });
gsap.set(rose, { rotation: START_DEG, svgOrigin: CX + ' ' + CY });

const readout = document.querySelector('[data-readout]');

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const raw = START_DEG + (END_DEG - START_DEG) * self.progress;
      const bearing = ((raw % 360) + 360) % 360;
      readout.textContent = String(Math.round(bearing)).padStart(3, '0') + '°';
    },
  },
});

timeline.to(rose, { rotation: END_DEG, duration: 1, ease: 'none' }, 0);
timeline.to(
  ticks,
  {
    opacity: 1,
    duration: 0.03,
    stagger: (TICK_REVEAL[1] - TICK_REVEAL[0]) / (ticks.length - 1),
    ease: 'none',
  },
  TICK_REVEAL[0]
);
timeline.to(inters, { opacity: 1, duration: 0.1, stagger: 0.04, ease: 'power1.out' }, 0.4);
timeline.to(mains, { opacity: 1, duration: 0.12, stagger: 0.05, ease: 'power1.out' }, 0.62);
