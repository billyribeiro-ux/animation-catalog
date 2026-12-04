/**
 * Ink-wash reveal. The photograph lives inside an SVG <image> with a luminance mask; the mask
 * holds six hand-jittered brush strokes that scale across the frame one after another, plus
 * droplets that pop along each wet edge. All geometry is generated in JS so the strokes stay
 * organic and in the pixel coordinates of the plate.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STROKES = 6; // brush strokes across the plate
const STROKE_W = 360; // width of one stroke in the 1600-unit plate space
const DURATION = 1.0; // seconds one stroke takes to lay down
const STAGGER = 0.62; // seconds between stroke starts
const WOBBLE = 30; // px of edge jitter that makes a stroke read as a brush
const SPECKS = 16; // droplets scattered along the wet edges
const SEED = 11;
// ---------------------------------------------------------------------------------------------

const NS = 'http://www.w3.org/2000/svg';
const plate = document.querySelector('.plate svg');
const strokeGroup = document.getElementById('strokes');
const speckGroup = document.getElementById('specks');

let seed = SEED;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const jaggedEdge = (x, yFrom, yTo) => {
  const steps = 9;
  const points = [];
  for (let s = 0; s <= steps; s++) {
    const y = Math.round(yFrom + (yTo - yFrom) * (s / steps));
    points.push([Math.round(x + (rand() - 0.5) * 2 * WOBBLE), y]);
  }
  return points;
};

const step = (1600 - STROKE_W) / (STROKES - 1);
const strokes = [];
const specks = [];
for (let i = 0; i < STROKES; i++) {
  const x0 = Math.round(i * step);
  const x1 = x0 + STROKE_W;
  const d =
    'M' + jaggedEdge(x1, -60, 1060).map((p) => p.join(' ')).join(' L') +
    ' L' + jaggedEdge(x0, 1060, -60).map((p) => p.join(' ')).join(' L') +
    ' Z';
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', d);
  path.setAttribute('fill', '#fff');
  path.setAttribute('opacity', (0.94 + rand() * 0.06).toFixed(2));
  strokeGroup.appendChild(path);
  strokes.push(path);

  // droplets flicked just past this stroke's wet edge
  const drops = 2 + Math.floor(rand() * 2);
  for (let k = 0; k < drops && specks.length < SPECKS; k++) {
    const circle = document.createElementNS(NS, 'circle');
    circle.setAttribute('cx', Math.round(x1 + rand() * 80 - 15));
    circle.setAttribute('cy', Math.round(rand() * 1000));
    circle.setAttribute('r', (3 + rand() * 9).toFixed(1));
    circle.setAttribute('fill', '#fff');
    speckGroup.appendChild(circle);
    specks.push({ node: circle, at: i * STAGGER + DURATION * 0.45 });
  }
}

gsap.set(strokes, { scaleX: 0, transformOrigin: '0% 50%' });
gsap.set(specks.map((speck) => speck.node), { scale: 0, transformOrigin: '50% 50%' });
gsap.set(plate, { autoAlpha: 1 });

const timeline = gsap.timeline({ delay: 0.05 });
strokes.forEach((stroke, i) => {
  timeline.to(stroke, { scaleX: 1, duration: DURATION, ease: 'power2.inOut' }, i * STAGGER);
});
specks.forEach((speck) => {
  timeline.to(speck.node, { scale: 1, duration: 0.45, ease: 'back.out(2.4)' }, speck.at);
});
