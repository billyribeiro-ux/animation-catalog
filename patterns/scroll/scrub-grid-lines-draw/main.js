/**
 * Architectural grid draw, scrubbed by scroll. A sticky board holds one SVG drawing. A single
 * scrubbed timeline draws the centre crosshair and compass ring first, grows the plan lattice
 * outward from the middle bay by bay, strokes the room outlines in one pass, then brings the
 * axis marks, room labels and a floor sweep in as the sheet completes.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the drawing trails the scroll
const STEP_X = 96; // px between vertical lattice lines (viewBox is 1280 wide)
const STEP_Y = 72; // px between horizontal lattice lines (viewBox is 720 tall)
// ---------------------------------------------------------------------------------------------

const CX = 640;
const CY = 360;
const NS = 'http://www.w3.org/2000/svg';
const svg = document.querySelector('[data-svg]');
const readout = document.querySelector('[data-readout]');
const make = (name, attrs = {}) => {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
};

// Lattice: one line per bay, sorted so the bays nearest the centre draw first.
const vLines = [];
const hLines = [];
for (let x = 64; x <= 1216; x += STEP_X) {
  vLines.push({ d: Math.abs(x - CX), node: make('line', { x1: x, y1: 0, x2: x, y2: 720, class: 'grid-line' + (x === CX ? ' strong' : '') }) });
}
for (let y = 0; y <= 720; y += STEP_Y) {
  hLines.push({ d: Math.abs(y - CY), node: make('line', { x1: 0, y1: y, x2: 1280, y2: y, class: 'grid-line' + (y === CY ? ' strong' : '') }) });
}
[...vLines, ...hLines].sort((a, b) => a.d - b.d).forEach(({ node }) => svg.querySelector('[data-grid]').append(node));
vLines.sort((a, b) => a.d - b.d);
hLines.sort((a, b) => a.d - b.d);

// Axis marks along the top edge and the left edge.
const gNotes = svg.querySelector('[data-notes]');
const notes = [...svg.querySelectorAll('[data-note]')];
vLines.forEach(({ node }, i) => {
  const t = make('text', { x: node.getAttribute('x1'), y: 30, 'text-anchor': 'middle', class: 'axis' });
  t.textContent = 'ABCDEFGHIJKLM'[i];
  gNotes.append(t);
  notes.push(t);
});
hLines.forEach(({ node }, i) => {
  const t = make('text', { x: 14, y: Number(node.getAttribute('y1')) + 3, class: 'axis' });
  t.textContent = String(i + 1).padStart(2, '0');
  gNotes.append(t);
  notes.push(t);
});

// Stroke-on elements: measure each path and hide it behind its own dash.
const ring = svg.querySelector('[data-ring]');
const rooms = [...svg.querySelectorAll('[data-room]')];
[ring, ...rooms].forEach((node) => {
  const len = node.getTotalLength();
  node.setAttribute('stroke-dasharray', `${len} ${len}`);
  node.setAttribute('stroke-dashoffset', len);
});

const vNodes = vLines.map(({ node }) => node);
const hNodes = hLines.map(({ node }) => node);
const crossV = svg.querySelector('[data-cross-v]');
const crossH = svg.querySelector('[data-cross-h]');
const sweep = svg.querySelector('[data-sweep]');

gsap.set(vNodes, { scaleY: 0, transformOrigin: 'center' });
gsap.set(hNodes, { scaleX: 0, transformOrigin: 'center' });
gsap.set([crossV, crossH], { scale: 0, transformOrigin: 'center' });
gsap.set(notes, { autoAlpha: 0, y: 10 });
gsap.set(sweep, { scaleX: 0, transformOrigin: 'left center' });

// One timeline spans the whole sheet: seconds on a 0-1 scale, scrubbed by the pinned section.
const tl = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '.plan',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
    },
  },
});
tl.to([crossV, crossH], { scale: 1, duration: 0.06, stagger: 0.03, ease: 'power2.out' }, 0)
  .to(ring, { strokeDashoffset: 0, duration: 0.14, ease: 'power1.inOut' }, 0.03)
  .to(vNodes, { scaleY: 1, duration: 0.4, stagger: { each: 0.013, from: 'center' }, ease: 'power1.inOut' }, 0.08)
  .to(hNodes, { scaleX: 1, duration: 0.4, stagger: { each: 0.015, from: 'center' }, ease: 'power1.inOut' }, 0.16)
  .to(rooms, { strokeDashoffset: 0, duration: 0.18, stagger: 0.05, ease: 'power1.inOut' }, 0.54)
  .to(notes, { autoAlpha: 1, y: 0, duration: 0.12, stagger: 0.008, ease: 'power2.out' }, 0.62)
  .to(sweep, { scaleX: 1, duration: 0.12, ease: 'power2.inOut' }, 0.86);
