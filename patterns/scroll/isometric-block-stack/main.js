/**
 * Isometric block stack: renders six color-coded isometric architectural layers in SVG and
 * drops each layer vertically into place along scroll progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the descending blocks lag behind scroll
const DROP_HEIGHT = 210; // vertical SVG drop distance before a layer lands
const LAYER_DURATION = 0.24; // normalized duration for each layer's drop
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const COS30 = Math.cos(Math.PI / 6);
const SIN30 = 0.5;
const UNIT = 66;
const ORIGIN_Y = 210;

const gridGroup = document.querySelector('[data-grid]');
const blocksGroup = document.querySelector('[data-blocks]');
const legendItems = gsap.utils.toArray('[data-layer-item]');
const levelEl = document.querySelector('[data-level]');
const pctEl = document.querySelector('[data-pct]');

function iso(x, y, z) {
  return [(x - y) * UNIT * COS30, (x + y) * UNIT * SIN30 - z * UNIT + ORIGIN_Y];
}

function pts(coords) {
  return coords.map(([sx, sy]) => `${sx.toFixed(1)},${sy.toFixed(1)}`).join(' ');
}

function drawGrid() {
  for (let i = -2; i <= 2; i++) {
    const a = iso(i, -2, 0);
    const b = iso(i, 2, 0);
    const c = iso(-2, i, 0);
    const d = iso(2, i, 0);
    [
      [a, b],
      [c, d],
    ].forEach(([p1, p2]) => {
      const line = document.createElementNS(SVG_NS, 'line');
      line.setAttribute('x1', p1[0].toFixed(1));
      line.setAttribute('y1', p1[1].toFixed(1));
      line.setAttribute('x2', p2[0].toFixed(1));
      line.setAttribute('y2', p2[1].toFixed(1));
      line.setAttribute('stroke', 'rgba(21, 23, 28, 0.14)');
      line.setAttribute('stroke-width', '1');
      gridGroup.appendChild(line);
    });
  }
}

function makePrism({ x, y, z, w, d, h, top, left, right }) {
  const g = document.createElementNS(SVG_NS, 'g');
  const p000 = iso(x, y, z);
  const p100 = iso(x + w, y, z);
  const p110 = iso(x + w, y + d, z);
  const p010 = iso(x, y + d, z);
  const p001 = iso(x, y, z + h);
  const p101 = iso(x + w, y, z + h);
  const p111 = iso(x + w, y + d, z + h);
  const p011 = iso(x, y + d, z + h);

  const faces = [
    { coords: [p010, p110, p111, p011], fill: left },
    { coords: [p100, p110, p111, p101], fill: right },
    { coords: [p001, p101, p111, p011], fill: top },
  ];

  faces.forEach(({ coords, fill }) => {
    const poly = document.createElementNS(SVG_NS, 'polygon');
    poly.setAttribute('points', pts(coords));
    poly.setAttribute('fill', fill);
    poly.setAttribute('stroke', '#15171c');
    poly.setAttribute('stroke-width', '1.35');
    poly.setAttribute('stroke-linejoin', 'round');
    g.appendChild(poly);
  });

  // Ensure p000 reference is crisp on drop shadow if needed.
  void p000;
  return g;
}

// Six architectural layers built bottom-to-top in painter's order.
const LAYERS = [
  // L1 Foundation Plinth (Navy)
  [
    { x: -1.5, y: -1.5, z: 0, w: 3, d: 3, h: 0.65, top: '#355482', left: '#23395b', right: '#192942' },
  ],
  // L2 Mezzanine Deck (Steel Blue)
  [
    { x: -1.4, y: -1.4, z: 0.65, w: 1.5, d: 2.8, h: 0.72, top: '#688cb8', left: '#4b6b94', right: '#375275' },
    { x: 0.25, y: -1.1, z: 0.65, w: 1.15, d: 2.2, h: 0.72, top: '#7d9fc7', left: '#5878a1', right: '#405b7d' },
  ],
  // L3 Studio Cores (Terracotta)
  [
    { x: -1.25, y: -1.25, z: 1.37, w: 1.15, d: 1.15, h: 0.95, top: '#eb7a59', left: '#d95d39', right: '#ad4224' },
    { x: 0.1, y: -1.15, z: 1.37, w: 1.15, d: 1.2, h: 0.95, top: '#f08c6e', left: '#d95d39', right: '#ad4224' },
    { x: -0.9, y: 0.15, z: 1.37, w: 1.85, d: 1.1, h: 0.95, top: '#eb7a59', left: '#c9502d', right: '#9e3a1e' },
  ],
  // L4 Atrium Bridge (Sage Teal)
  [
    { x: -1.35, y: -0.85, z: 2.32, w: 2.7, d: 1.85, h: 0.68, top: '#53a38e', left: '#3a7d6c', right: '#295e51' },
  ],
  // L5 Solar Gallery (Ochre Gold)
  [
    { x: -1.0, y: -1.0, z: 3.0, w: 2.0, d: 1.0, h: 0.85, top: '#f2c161', left: '#e5a93c', right: '#bd8524' },
    { x: -0.35, y: 0.05, z: 3.0, w: 1.35, d: 0.95, h: 0.85, top: '#f5cc78', left: '#e5a93c', right: '#bd8524' },
  ],
  // L6 Canopy Crown (Deep Ink)
  [
    { x: -0.85, y: -0.85, z: 3.85, w: 1.7, d: 1.7, h: 0.48, top: '#35435c', left: '#1c2536', right: '#111722' },
    { x: -0.35, y: -0.35, z: 4.33, w: 0.7, d: 0.7, h: 0.42, top: '#f08c6e', left: '#d95d39', right: '#ad4224' },
  ],
];

drawGrid();

const layerGroups = LAYERS.map((blocks) => {
  const g = document.createElementNS(SVG_NS, 'g');
  blocks.forEach((b) => g.appendChild(makePrism(b)));
  blocksGroup.appendChild(g);
  return g;
});

// Layer 0 (foundation) starts landed; layers 1..5 start lifted above and transparent.
layerGroups.forEach((g, idx) => {
  if (idx === 0) {
    gsap.set(g, { y: 0, opacity: 1 });
  } else {
    gsap.set(g, { y: -DROP_HEIGHT, opacity: 0 });
  }
});

const falling = layerGroups.slice(1);
const stride = (1 - LAYER_DURATION) / Math.max(1, falling.length - 1);

const tl = gsap.timeline({
  defaults: { ease: 'power3.out' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      const landedCount = Math.min(LAYERS.length, 1 + Math.floor(p * (LAYERS.length - 1) + 0.35));
      levelEl.textContent = `LEVEL 0${landedCount} / 0${LAYERS.length}`;
      pctEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}% BUILT`;
      legendItems.forEach((item) => {
        const idx = Number(item.dataset.layerItem);
        item.classList.toggle('landed', idx < landedCount);
      });
    },
  },
});

falling.forEach((g, idx) => {
  const start = Math.min(1 - LAYER_DURATION, idx * stride);
  tl.to(g, { y: 0, opacity: 1, duration: LAYER_DURATION }, start);
});
