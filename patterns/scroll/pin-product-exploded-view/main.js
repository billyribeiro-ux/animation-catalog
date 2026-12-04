/**
 * Pinned exploded view. Five plates of a hardware stack are projected isometrically into one
 * SVG — each layer is a group carrying its top face, its two visible sides, its details and
 * a leader-line label. Scroll scrubs one proxy: the groups lift apart at per-layer rates,
 * the whole drawing breathes back slightly to make room, and each label arrives as its
 * layer lifts away.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const GAP = 62; // extra SVG-unit separation per layer at full explode
const THIN = 8; // resting stack thickness per layer
const SCRUB = 0.9; // seconds the explode lags behind the scroll
// ---------------------------------------------------------------------------------------------

const NS = 'http://www.w3.org/2000/svg';
const svg = document.querySelector('[data-svg]');
const wrap = document.querySelector('[data-wrap]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

// Isometric projector: plate coordinates (x back-right, y back-left, z up) to screen.
const CX = 460;
const CY = 520;
const ISO_X = 0.866;
const ISO_Y = 0.5;
const HW = 230;
const HD = 150;
const pt = (x, y, z) => [CX + (x - y) * ISO_X, CY - (x + y) * ISO_Y - z];
const fmt = (q) => q.map((v) => v.toFixed(1)).join(' ');
const poly3 = (pts) => 'M ' + pts.map(([x, y, z]) => fmt(pt(x, y, z))).join(' L ') + ' Z';
const box = (x0, y0, x1, y1, z) => poly3([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]]);

function make(tag, attrs, parent) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  parent.appendChild(el);
  return el;
}

const LAYERS = [
  {
    name: 'Back shell',
    spec: 'Anodised aluminium · 0.8 mm',
    top: 'rgba(148,178,214,0.10)',
    edge: '#9fb8d8',
    side: 'rgba(110,138,172,0.30)',
  },
  {
    name: 'Battery',
    spec: '72 Wh · dual-cell li-poly',
    top: 'rgba(148,178,214,0.07)',
    edge: '#8aa3c4',
    side: 'rgba(104,130,162,0.26)',
    draw(g, z) {
      [-195, -80].forEach((x) => {
        make('path', { d: box(x, -100, x + 105, 100, z + 1), fill: 'rgba(230,180,90,0.14)', stroke: '#d9a84e', 'stroke-width': 1.2 }, g);
      });
    },
  },
  {
    name: 'Logic board',
    spec: 'Aurora X1 · 8-core',
    top: 'rgba(94,222,152,0.10)',
    edge: '#5fbf8f',
    side: 'rgba(70,140,105,0.28)',
    draw(g, z) {
      [
        [-165, -75, 50, 40],
        [-70, -110, 44, 36],
        [30, -40, 56, 44],
        [-120, 40, 40, 48],
        [110, 10, 64, 52],
        [150, -90, 40, 34],
      ].forEach(([x, y, w, d]) => {
        make('path', { d: box(x, y, x + w, y + d, z + 1), fill: 'rgba(159,232,189,0.32)', stroke: '#8fdcae', 'stroke-width': 1 }, g);
      });
      make('path', {
        d: `M ${fmt(pt(-150, -20, z + 1))} L ${fmt(pt(20, 40, z + 1))} L ${fmt(pt(120, 30, z + 1))}`,
        fill: 'none',
        stroke: 'rgba(159,232,189,0.4)',
        'stroke-width': 1,
      }, g);
    },
  },
  {
    name: 'Display',
    spec: '6.9″ LTPO OLED · 1–120 Hz',
    top: 'rgba(148,178,214,0.10)',
    edge: '#9fb8d8',
    side: 'rgba(110,138,172,0.30)',
    draw(g, z) {
      make('path', { d: box(-HW + 26, -HD + 26, HW - 26, HD - 26, z + 1), fill: 'rgba(90,140,220,0.16)', stroke: 'rgba(159,184,216,0.55)', 'stroke-width': 1 }, g);
    },
  },
  {
    name: 'Cover glass',
    spec: 'Ceramic Shield 2',
    top: 'rgba(156,194,255,0.10)',
    edge: '#b9d2ff',
    side: 'rgba(120,150,196,0.24)',
    draw(g, z) {
      make('path', { d: `M ${fmt(pt(-190, -140, z + 1))} L ${fmt(pt(-20, 150, z + 1))}`, stroke: 'rgba(255,255,255,0.28)', 'stroke-width': 2.5, fill: 'none' }, g);
      make('path', { d: `M ${fmt(pt(-130, -150, z + 1))} L ${fmt(pt(60, 140, z + 1))}`, stroke: 'rgba(255,255,255,0.16)', 'stroke-width': 1.5, fill: 'none' }, g);
    },
  },
];

// Build the five layer groups, bottom to top, each with sides, top face, details and label.
const A = [-HW, -HD];
const B = [HW, -HD];
const D = [-HW, HD];
const T = THIN + 2;
const labels = [];
const groups = LAYERS.map((cfg, i) => {
  const z = i * THIN;
  const g = make('g', {}, svg);
  make('path', { d: poly3([[...A, z], [...B, z], [B[0], B[1], z + T], [A[0], A[1], z + T]]), fill: cfg.side }, g);
  make('path', { d: poly3([[...A, z], [...D, z], [D[0], D[1], z + T], [A[0], A[1], z + T]]), fill: cfg.side }, g);
  make('path', { d: box(-HW, -HD, HW, HD, z), fill: cfg.top, stroke: cfg.edge, 'stroke-width': 1.3, 'stroke-linejoin': 'round' }, g);
  if (cfg.draw) cfg.draw(g, z);
  const [bx, by] = pt(HW, -HD, z);
  const label = make('g', {}, g);
  make('line', { x1: (bx + 4).toFixed(1), y1: by.toFixed(1), x2: (bx + 16).toFixed(1), y2: by.toFixed(1), stroke: 'rgba(159,184,216,0.5)', 'stroke-width': 1 }, label);
  const nameEl = make('text', { x: (bx + 22).toFixed(1), y: (by - 2).toFixed(1), class: 'lname' }, label);
  nameEl.textContent = cfg.name;
  const specEl = make('text', { x: (bx + 22).toFixed(1), y: (by + 15).toFixed(1), class: 'lspec' }, label);
  specEl.textContent = cfg.spec;
  labels.push(label);
  return g;
});

const state = { p: 0 };

function render() {
  const p = state.p;
  groups.forEach((g, i) => {
    if (i > 0) g.style.transform = `translateY(${(-p * i * GAP).toFixed(2)}px)`;
  });
  wrap.style.transform = `translate(-50%, -50%) scale(${(1 - p * 0.05).toFixed(4)})`;
  readout.textContent = String(Math.round(p * 100)).padStart(3, '0');
  fill.style.transform = `scaleX(${p.toFixed(4)})`;
}

const tl = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});

// The stack separates linearly with the scroll.
tl.to(state, { p: 1, ease: 'none', duration: 1, onUpdate: render }, 0);

// Each label arrives as its layer lifts clear of the one below it.
gsap.set(labels, { autoAlpha: 0, x: -8 });
labels.forEach((label, i) => {
  tl.to(label, { autoAlpha: 1, x: 0, duration: 0.07, ease: 'power2.out' }, 0.16 + i * 0.15);
});

render();
