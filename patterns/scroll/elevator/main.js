/**
 * Elevator: a building cutaway (ground floor, twelve furnished floors, roof plant) slides
 * past an elevator-cab window while the scroll ascends. A giant floor counter and a tick
 * rail mirror the ride. The building is built from a small data spec, one band per floor.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const FLOOR_H = 300; // px of one floor slab
const SCRUB = 1;     // seconds the cab lags behind the scroll
const BANDS = [      // bottom to top; items are [type, left %, bottom px]
  { tag: 'G · STREET LEVEL', h: 190, cls: 'ground', ghost: 'G', items: [['tree', 14, 0], ['door', 46, 0], ['tree', 74, 0]] },
  { tag: '01 · LOBBY', items: [['desk', 16, 26], ['rug', 40, 10], ['tree', 62, 4]] },
  { tag: '02 · CAFÉ', items: [['counter', 14, 18], ['table', 56, 22], ['plant', 80, 12]] },
  { tag: '03 · CO-WORKING', items: [['desk', 14, 24], ['desk', 48, 24], ['plant', 82, 14]] },
  { tag: '04 · STUDIO', items: [['desk', 20, 24], ['rug', 52, 10], ['shelf', 76, 4]] },
  { tag: '05 · RESIDENCE 5A', items: [['bed', 14, 20], ['rug', 46, 10], ['plant', 82, 12]] },
  { tag: '06 · RESIDENCE 6A', items: [['sofa', 16, 22], ['table', 60, 20], ['tree', 80, 8]] },
  { tag: '07 · READING ROOM', items: [['shelf', 12, 4], ['shelf', 34, 4], ['sofa', 62, 22]] },
  { tag: '08 · GYM', items: [['rug', 16, 8], ['counter', 54, 16], ['plant', 84, 12]] },
  { tag: '09 · RESIDENCE 9A', items: [['bed', 18, 20], ['table', 60, 20], ['plant', 84, 12]] },
  { tag: '10 · TERRACE', items: [['tree', 16, 8], ['tree', 48, 8], ['table', 76, 20]] },
  { tag: '11 · SUITES', items: [['sofa', 14, 22], ['rug', 44, 10], ['table', 74, 20]] },
  { tag: '12 · PENTHOUSE', items: [['sofa', 18, 22], ['table', 56, 20], ['tree', 82, 8]] },
  { tag: 'ROOF · PLANT', h: 210, cls: 'roof', ghost: 'R', items: [['tank', 66, 14], ['mast', 24, 14]] },
];
// ---------------------------------------------------------------------------------------------

const shaft = document.querySelector('[data-shaft]');
const stack = document.querySelector('[data-floors]');
const num = document.querySelector('[data-num]');
const dot = document.querySelector('[data-dot]');
let travel = 0;
let current = 0;

BANDS.forEach((band, bi) => {
  const el = document.createElement('div');
  el.className = band.cls ? `band ${band.cls}` : 'floor';
  el.style.height = `${band.h || FLOOR_H}px`;
  const tag = document.createElement('span');
  tag.className = 'tag';
  tag.textContent = band.tag;
  const ghost = document.createElement('span');
  ghost.className = 'ghost';
  ghost.textContent = band.ghost || String(bi);
  el.append(tag, ghost);
  band.items.forEach(([type, x, y]) => {
    const item = document.createElement('i');
    item.className = `it ${type}`;
    item.style.left = `${x}%`;
    item.style.bottom = `${y}px`;
    el.appendChild(item);
  });
  stack.appendChild(el);
});

function measure() {
  travel = Math.max(0, stack.offsetHeight - shaft.clientHeight);
}

function render(p) {
  current = p;
  stack.style.transform = `translate3d(0, ${(-p * travel).toFixed(1)}px, 0)`;
  num.textContent = String(Math.min(12, 1 + Math.round(p * 11))).padStart(2, '0');
  dot.style.top = `${(p * 100).toFixed(2)}%`;
}

const state = { p: 0 };
gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
}).to(state, { p: 1, ease: 'none', duration: 1, onUpdate: () => render(state.p) }, 0);

measure();
render(0);
window.addEventListener('resize', () => {
  measure();
  render(current);
});
