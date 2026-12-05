/**
 * Shadow board transition.
 *
 * The wall hangs painted silhouettes of ten tools, all empty. One click and each tool
 * flies in from the bench below, wobbles once, and clicks into its exact outline — the
 * silhouette and the tool are the same primitives, so they register perfectly. The
 * completed board reads as the new page: header swapped, counter lit. Clicking again
 * sends the tools back down.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STAGGER = 0.07; // seconds between tools leaving the bench
const FLIGHT = 0.55; // seconds for one tool to fly and settle
const OVERSHOOT = 1.7; // back.out strength on the flight home (the wobble)
const TWIST = 2.4; // back.out strength on the landing rotation
// ---------------------------------------------------------------------------------------------

const NS = 'http://www.w3.org/2000/svg';
const S = 'steel';
const Wd = 'wood';
const R = 'rust';
const B = 'brass';
const C = 'cream';
const Ho = 'hole';
const L = 'lightsteel';

const TOOLS = [
  {
    name: 'hammer',
    prims: [
      { tag: 'path', cls: S, d: 'M50 28 h44 v26 h-44 z' },
      { tag: 'path', cls: S, d: 'M50 28 l-17 5 q-8 10 0 19 l17 4 z' },
      { tag: 'rect', cls: Wd, x: 52, y: 54, width: 12, height: 52, rx: 5 },
      { tag: 'line', cls: 'line', x1: 55, y1: 68, x2: 61, y2: 68 },
      { tag: 'line', cls: 'line', x1: 55, y1: 78, x2: 61, y2: 78 },
      { tag: 'line', cls: 'line', x1: 55, y1: 88, x2: 61, y2: 88 },
    ],
  },
  {
    name: 'handsaw',
    prims: [
      { tag: 'path', cls: S, d: 'M30 42 L108 34 L108 58 L34 74 Z' },
      { tag: 'line', cls: 'line', x1: 36, y1: 72, x2: 106, y2: 57 },
      { tag: 'path', cls: Wd, d: 'M14 36 q-9 14 0 27 q6 8 16 6 l6 -31 q-13 -8 -22 -2 z' },
      { tag: 'circle', cls: Ho, cx: 24, cy: 52, r: 4.5 },
    ],
  },
  {
    name: 'wrench',
    prims: [
      {
        tag: 'path',
        cls: S,
        d: 'M60 10 a19 19 0 1 0 0.02 0 Z M60 19 a10 10 0 1 1 -0.02 0 Z',
        'fill-rule': 'evenodd',
      },
      { tag: 'rect', cls: Ho, x: 48, y: 4, width: 24, height: 14 },
      { tag: 'rect', cls: S, x: 54, y: 46, width: 12, height: 56, rx: 5 },
      { tag: 'line', cls: 'line', x1: 60, y1: 58, x2: 60, y2: 92 },
    ],
  },
  {
    name: 'screwdriver',
    prims: [
      { tag: 'rect', cls: R, x: 48, y: 10, width: 24, height: 34, rx: 10 },
      { tag: 'line', cls: 'line', x1: 52, y1: 20, x2: 68, y2: 20 },
      { tag: 'line', cls: 'line', x1: 52, y1: 28, x2: 68, y2: 28 },
      { tag: 'line', cls: 'line', x1: 52, y1: 36, x2: 68, y2: 36 },
      { tag: 'rect', cls: B, x: 52, y: 44, width: 16, height: 7 },
      { tag: 'rect', cls: S, x: 56, y: 51, width: 8, height: 36 },
      { tag: 'path', cls: S, d: 'M56 87 h8 l-4 15 z' },
    ],
  },
  {
    name: 'pliers',
    prims: [
      { tag: 'path', cls: S, d: 'M58 12 q-11 9 -9 24 q1 9 9 14 z' },
      { tag: 'path', cls: S, d: 'M62 12 q11 9 9 24 q-1 9 -9 14 z' },
      { tag: 'circle', cls: B, cx: 60, cy: 52, r: 6 },
      { tag: 'rect', cls: R, x: 45, y: 54, width: 10, height: 48, rx: 5, transform: 'rotate(10 50 54)' },
      { tag: 'rect', cls: R, x: 65, y: 54, width: 10, height: 48, rx: 5, transform: 'rotate(-10 70 54)' },
    ],
  },
  {
    name: 'calipers',
    prims: [
      { tag: 'path', cls: 'line', d: 'M36 30 q24 -20 48 0' },
      { tag: 'circle', cls: S, cx: 60, cy: 28, r: 7 },
      { tag: 'path', cls: S, d: 'M58 32 C46 48 44 68 50 90 L60 88 C56 68 58 50 66 38 Z' },
      { tag: 'path', cls: S, d: 'M62 32 C74 48 76 68 70 90 L60 88 C64 68 62 50 54 38 Z' },
    ],
  },
  {
    name: 'square',
    prims: [
      { tag: 'path', cls: S, d: 'M28 14 h16 v70 h52 v16 h-68 z' },
      { tag: 'line', cls: 'line', x1: 52, y1: 84, x2: 52, y2: 91 },
      { tag: 'line', cls: 'line', x1: 61, y1: 84, x2: 61, y2: 91 },
      { tag: 'line', cls: 'line', x1: 70, y1: 84, x2: 70, y2: 91 },
      { tag: 'line', cls: 'line', x1: 79, y1: 84, x2: 79, y2: 91 },
      { tag: 'line', cls: 'line', x1: 88, y1: 84, x2: 88, y2: 91 },
      { tag: 'line', cls: 'line', x1: 44, y1: 28, x2: 51, y2: 28 },
      { tag: 'line', cls: 'line', x1: 44, y1: 42, x2: 51, y2: 42 },
      { tag: 'line', cls: 'line', x1: 44, y1: 56, x2: 51, y2: 56 },
      { tag: 'line', cls: 'line', x1: 44, y1: 70, x2: 51, y2: 70 },
    ],
  },
  {
    name: 'level',
    prims: [
      { tag: 'rect', cls: B, x: 10, y: 48, width: 100, height: 24, rx: 5 },
      { tag: 'rect', cls: C, x: 46, y: 52, width: 28, height: 16, rx: 8 },
      { tag: 'circle', cls: Ho, cx: 53, cy: 60, r: 5 },
      { tag: 'rect', cls: S, x: 10, y: 48, width: 7, height: 24 },
      { tag: 'rect', cls: S, x: 103, y: 48, width: 7, height: 24 },
      { tag: 'line', cls: 'line', x1: 24, y1: 52, x2: 24, y2: 68 },
      { tag: 'line', cls: 'line', x1: 96, y1: 52, x2: 96, y2: 68 },
    ],
  },
  {
    name: 'chisel',
    prims: [
      { tag: 'rect', cls: S, x: 48, y: 12, width: 24, height: 6, rx: 3 },
      { tag: 'rect', cls: Wd, x: 50, y: 18, width: 20, height: 30, rx: 9 },
      { tag: 'rect', cls: B, x: 52, y: 48, width: 16, height: 7 },
      { tag: 'path', cls: S, d: 'M54 55 h12 l-3 32 h-6 z' },
      { tag: 'path', cls: L, d: 'M57 87 h6 l-3 12 z' },
    ],
  },
  {
    name: 'tape',
    prims: [
      { tag: 'circle', cls: R, cx: 56, cy: 60, r: 30 },
      { tag: 'circle', cls: Ho, cx: 56, cy: 60, r: 21 },
      { tag: 'circle', cls: R, cx: 56, cy: 60, r: 8 },
      { tag: 'rect', cls: S, x: 82, y: 54, width: 24, height: 11, rx: 4 },
      { tag: 'rect', cls: Ho, x: 28, y: 52, width: 12, height: 16 },
      { tag: 'rect', cls: S, x: 50, y: 30, width: 12, height: 6, rx: 2 },
    ],
  },
];

function prim(parent, p) {
  const n = document.createElementNS(NS, p.tag);
  for (const k of Object.keys(p)) {
    if (k === 'tag' || k === 'cls') continue;
    n.setAttribute(k, p[k]);
  }
  if (p.cls) n.setAttribute('class', p.cls);
  parent.appendChild(n);
}

const slots = [...document.querySelectorAll('.slot')];
const groups = [];
slots.forEach((slot, i) => {
  const def = TOOLS[i];
  if (!def) return;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 120 120');
  const sil = document.createElementNS(NS, 'g');
  sil.setAttribute('class', 'sil');
  const tool = document.createElementNS(NS, 'g');
  tool.setAttribute('class', 'toolg');
  def.prims.forEach((p) => {
    prim(sil, p);
    prim(tool, p);
  });
  svg.appendChild(sil);
  svg.appendChild(tool);
  slot.appendChild(svg);
  groups.push(tool);
});

gsap.set(groups, { opacity: 0 });

const headOld = document.querySelector('.head.h-old');
const headNew = document.querySelector('[data-head-new]');
const ready = document.querySelector('[data-ready]');
const button = document.querySelector('[data-go]');

let home = false;
let tl = null;

const bench = (i) => ({
  x: ((i % 5) - 2) * window.innerWidth * 0.18 + (i % 2 ? 60 : -60),
  y: window.innerHeight * 0.75,
  r: (i % 2 ? 1 : -1) * (55 + ((i * 37) % 40)),
});

button.addEventListener('click', () => {
  if (tl && tl.isActive()) return;
  home = !home;
  button.textContent = home ? 'Send them down' : 'Call the tools home';
  tl = gsap.timeline();
  if (home) {
    groups.forEach((g, i) => {
      const o = bench(i);
      const at = i * STAGGER;
      tl.fromTo(
        g,
        { x: o.x, y: o.y, scale: 1.15, opacity: 0 },
        { x: 0, y: 0, scale: 1, opacity: 1, duration: FLIGHT, ease: `back.out(${OVERSHOOT})` },
        at
      );
      tl.fromTo(g, { rotation: o.r }, { rotation: 0, duration: FLIGHT, ease: `back.out(${TWIST})` }, at);
    });
    tl.to(headOld, { autoAlpha: 0, yPercent: -14, duration: 0.28, ease: 'power2.in' }, 0.42);
    tl.fromTo(
      headNew,
      { autoAlpha: 0, yPercent: 14 },
      { autoAlpha: 1, yPercent: 0, duration: 0.32, ease: 'power2.out' },
      0.56
    );
    tl.fromTo(ready, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.25, ease: 'power2.out' }, 0.88);
  } else {
    groups.forEach((g, i) => {
      const o = bench(groups.length - 1 - i);
      const at = i * STAGGER;
      tl.to(g, { x: o.x, y: o.y, rotation: -o.r, scale: 1.12, opacity: 0, duration: FLIGHT, ease: 'power2.in' }, at);
    });
    tl.to(ready, { autoAlpha: 0, duration: 0.2 }, 0.3);
    tl.to(headNew, { autoAlpha: 0, yPercent: -14, duration: 0.26, ease: 'power2.in' }, 0.4);
    tl.fromTo(
      headOld,
      { autoAlpha: 0, yPercent: 14 },
      { autoAlpha: 1, yPercent: 0, duration: 0.3, ease: 'power2.out' },
      0.52
    );
  }
});
