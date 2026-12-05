/**
 * Stained-glass headline. The word is an SVG clipPath; inside it sits a field of Voronoi
 * panes generated from a jittered seed grid (each seed's cell is its neighbour bisectors
 * clipped away), plus heavy mullion bars and a leaded outline. Scrolling sweeps the sun
 * from east to west: each pane's HSL lightness follows a gaussian of its distance from
 * the sun, so the light visibly crosses the glass.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the light lags behind the scroll
const SEED_COLS = 17; // voronoi seed columns across the viewBox
const SEED_ROWS = 7; // voronoi seed rows down the viewBox
const SEED = 7; // seed for the jittered grid
const SUN_Y = -140; // sun height above the window, viewBox units
const SIGMA = 300; // falloff radius of the sun's pool, viewBox units
const BASE_L = 27; // pane lightness far from the sun, %
const PEAK_L = 72; // pane lightness under the sun, %
const PALETTE = [
  [352, 58], [221, 64], [28, 68], [152, 44], [272, 42], [43, 62], [198, 48],
];
const VB = { w: 1280, h: 720 };
const LEAD = '#160f08';
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const panesGroup = document.querySelector('[data-panes]');
const mullionsGroup = document.querySelector('[data-mullions]');
const clipText = document.querySelector('[data-clip-text]');
const outlineText = document.querySelector('[data-outline-text]');
const countEl = document.querySelector('[data-count]');
const azimEl = document.querySelector('[data-azim]');
const fillEl = document.querySelector('[data-fill]');
const glow = document.querySelector('.glow');
const state = { progress: 0 };

function mulberry32(seed) {
  let a = seed;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Keep the points of poly on the seed's side of the bisector with the other seed.
function clipHalf(poly, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const c2 = (dx * dx + dy * dy) / 2;
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const dp = (p.x - ax) * dx + (p.y - ay) * dy;
    const dq = (q.x - ax) * dx + (q.y - ay) * dy;
    if (dp <= c2) out.push(p);
    if ((dp < c2) !== (dq < c2)) {
      const t = (c2 - dp) / (dq - dp);
      out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
    }
  }
  return out;
}

function polyArea(poly) {
  let area = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    area += p.x * q.y - q.x * p.y;
  }
  return Math.abs(area) / 2;
}

const panes = [];
function buildPanes() {
  const rng = mulberry32(SEED);
  const seeds = [];
  for (let r = 0; r < SEED_ROWS; r++) {
    for (let c = 0; c < SEED_COLS; c++) {
      seeds.push({
        x: ((c + 0.5 + (rng() - 0.5) * 0.85) / SEED_COLS) * VB.w,
        y: ((r + 0.5 + (rng() - 0.5) * 0.85) / SEED_ROWS) * VB.h,
      });
    }
  }
  const frame = [{ x: -60, y: -60 }, { x: VB.w + 60, y: -60 }, { x: VB.w + 60, y: VB.h + 60 }, { x: -60, y: VB.h + 60 }];
  seeds.forEach((seed, i) => {
    let poly = frame;
    for (let j = 0; j < seeds.length && poly.length > 2; j++) {
      if (j !== i) poly = clipHalf(poly, seed.x, seed.y, seeds[j].x, seeds[j].y);
    }
    if (poly.length < 3 || polyArea(poly) < 260) return;
    let cx = 0;
    let cy = 0;
    poly.forEach((p) => {
      cx += p.x;
      cy += p.y;
    });
    cx /= poly.length;
    cy /= poly.length;
    const [h, s] = PALETTE[Math.floor(rng() * PALETTE.length)];
    const el = document.createElementNS(SVG_NS, 'polygon');
    el.setAttribute('points', poly.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '));
    el.setAttribute('stroke', LEAD);
    el.setAttribute('stroke-width', '5');
    el.setAttribute('stroke-linejoin', 'round');
    panesGroup.appendChild(el);
    panes.push({
      el,
      cx,
      cy,
      hue: h + (rng() - 0.5) * 14,
      sat: s + (rng() - 0.5) * 10,
      var: (rng() - 0.5) * 7,
    });
  });
  countEl.textContent = `${panes.length} panes`;
}

function buildMullions() {
  const bars = [
    [340, 60, 340, 660], [640, 60, 640, 660], [940, 60, 940, 660],
    [150, 265, 1130, 265], [150, 465, 1130, 465],
  ];
  bars.forEach(([x1, y1, x2, y2]) => {
    const line = document.createElementNS(SVG_NS, 'line');
    line.setAttribute('x1', x1);
    line.setAttribute('y1', y1);
    line.setAttribute('x2', x2);
    line.setAttribute('y2', y2);
    line.setAttribute('stroke', LEAD);
    line.setAttribute('stroke-width', '15');
    mullionsGroup.appendChild(line);
  });
}

function fitText() {
  clipText.setAttribute('font-size', '100');
  const len = clipText.getComputedTextLength() || 1;
  const size = Math.min((100 * 1020) / len, 372);
  clipText.setAttribute('font-size', String(size));
  outlineText.setAttribute('font-size', String(size));
}

function light(p) {
  const sunX = 150 + (VB.w - 300) * p;
  for (let i = 0; i < panes.length; i++) {
    const pn = panes[i];
    const dx = pn.cx - sunX;
    const dy = pn.cy - SUN_Y;
    const g = Math.exp(-((dx * dx + dy * dy) / (2 * SIGMA * SIGMA)));
    const l = BASE_L + (PEAK_L - BASE_L) * g + pn.var;
    pn.el.setAttribute('fill', `hsl(${pn.hue.toFixed(0)} ${Math.max(30, pn.sat).toFixed(0)}% ${l.toFixed(1)}%)`);
  }
  glow.style.setProperty('--sx', `${((sunX / VB.w) * 100).toFixed(2)}%`);
  azimEl.textContent = `${String(Math.round(84 + p * 192)).padStart(3, '0')}°`;
  gsap.set(fillEl, { scaleX: p });
}

gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      light(self.progress);
    },
  },
});

buildPanes();
buildMullions();
fitText();
light(0);
document.fonts.ready.then(fitText);
