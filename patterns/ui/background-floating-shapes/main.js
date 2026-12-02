/**
 * Background Floating Shapes: multi-depth geometric SVG primitives drift along smooth
 * harmonic paths and gently rotate behind foreground UI content, with subtle pointer parallax.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPEED = 1.15; // global multiplier for float frequency
const DRIFT_X = 46; // horizontal travel amplitude in pixels (scaled by depth)
const DRIFT_Y = 38; // vertical travel amplitude in pixels (scaled by depth)
const ROTATE_RANGE = 28; // degrees of rotational sway
const PARALLAX = 22; // pixels of subtle pointer offset at full depth
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const field = document.querySelector('[data-field]');

const SHAPES = [
  { kind: 'circle', x: 10, y: 18, size: 118, depth: 0.7, fill: '#3b5bfd', opacity: 0.24, phase: 0.2, freqX: 0.72, freqY: 0.56 },
  { kind: 'ring', x: 86, y: 16, size: 136, depth: 0.9, stroke: '#ff6b4a', strokeW: 14, opacity: 0.42, phase: 1.4, freqX: 0.65, freqY: 0.82 },
  { kind: 'pill', x: 16, y: 74, size: 148, depth: 1.0, fill: '#12b886', opacity: 0.28, phase: 2.3, freqX: 0.85, freqY: 0.62 },
  { kind: 'triangle', x: 82, y: 72, size: 124, depth: 0.95, fill: '#ff6b4a', opacity: 0.28, phase: 0.9, freqX: 0.78, freqY: 0.71 },
  { kind: 'square', x: 26, y: 14, size: 78, depth: 1.15, stroke: '#3b5bfd', strokeW: 5, opacity: 0.48, phase: 3.1, freqX: 0.92, freqY: 0.74 },
  { kind: 'diamond', x: 74, y: 24, size: 84, depth: 1.05, fill: '#fab005', opacity: 0.34, phase: 4.2, freqX: 0.88, freqY: 0.68 },
  { kind: 'ring', x: 7, y: 48, size: 96, depth: 1.1, stroke: '#12b886', strokeW: 9, opacity: 0.44, phase: 5.0, freqX: 0.76, freqY: 0.89 },
  { kind: 'pill', x: 90, y: 46, size: 122, depth: 0.85, fill: '#3b5bfd', opacity: 0.26, phase: 1.9, freqX: 0.69, freqY: 0.77 },
  { kind: 'cross', x: 30, y: 82, size: 58, depth: 1.2, stroke: '#ff6b4a', strokeW: 7, opacity: 0.56, phase: 2.8, freqX: 0.95, freqY: 0.84 },
  { kind: 'circle', x: 68, y: 82, size: 92, depth: 0.8, fill: '#12b886', opacity: 0.28, phase: 3.8, freqX: 0.81, freqY: 0.66 },
  { kind: 'triangle', x: 48, y: 10, size: 76, depth: 0.9, stroke: '#101624', strokeW: 3.5, opacity: 0.24, phase: 0.6, freqX: 0.84, freqY: 0.73 },
  { kind: 'square', x: 88, y: 86, size: 68, depth: 1.1, fill: '#3b5bfd', opacity: 0.26, phase: 4.8, freqX: 0.91, freqY: 0.79 },
  { kind: 'diamond', x: 14, y: 34, size: 52, depth: 1.25, fill: '#fab005', opacity: 0.48, phase: 5.5, freqX: 1.05, freqY: 0.88 },
  { kind: 'cross', x: 64, y: 13, size: 46, depth: 1.15, stroke: '#12b886', strokeW: 6, opacity: 0.52, phase: 1.1, freqX: 0.98, freqY: 0.92 },
];

function createShapeSvg(spec) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('width', String(spec.size));
  svg.setAttribute('height', String(spec.size));

  let node;
  if (spec.kind === 'circle') {
    node = document.createElementNS(SVG_NS, 'circle');
    node.setAttribute('cx', '50');
    node.setAttribute('cy', '50');
    node.setAttribute('r', '42');
    node.setAttribute('fill', spec.fill);
  } else if (spec.kind === 'ring') {
    node = document.createElementNS(SVG_NS, 'circle');
    node.setAttribute('cx', '50');
    node.setAttribute('cy', '50');
    node.setAttribute('r', '36');
    node.setAttribute('fill', 'none');
    node.setAttribute('stroke', spec.stroke);
    node.setAttribute('stroke-width', String(spec.strokeW));
  } else if (spec.kind === 'pill') {
    node = document.createElementNS(SVG_NS, 'rect');
    node.setAttribute('x', '10');
    node.setAttribute('y', '28');
    node.setAttribute('width', '80');
    node.setAttribute('height', '44');
    node.setAttribute('rx', '22');
    node.setAttribute('fill', spec.fill);
  } else if (spec.kind === 'triangle') {
    node = document.createElementNS(SVG_NS, 'polygon');
    node.setAttribute('points', '50,12 88,82 12,82');
    node.setAttribute('stroke-linejoin', 'round');
    if (spec.fill) {
      node.setAttribute('fill', spec.fill);
    } else {
      node.setAttribute('fill', 'none');
      node.setAttribute('stroke', spec.stroke);
      node.setAttribute('stroke-width', String(spec.strokeW));
    }
  } else if (spec.kind === 'square') {
    node = document.createElementNS(SVG_NS, 'rect');
    node.setAttribute('x', '16');
    node.setAttribute('y', '16');
    node.setAttribute('width', '68');
    node.setAttribute('height', '68');
    node.setAttribute('rx', '14');
    if (spec.fill) {
      node.setAttribute('fill', spec.fill);
    } else {
      node.setAttribute('fill', 'none');
      node.setAttribute('stroke', spec.stroke);
      node.setAttribute('stroke-width', String(spec.strokeW));
    }
  } else if (spec.kind === 'diamond') {
    node = document.createElementNS(SVG_NS, 'rect');
    node.setAttribute('x', '22');
    node.setAttribute('y', '22');
    node.setAttribute('width', '56');
    node.setAttribute('height', '56');
    node.setAttribute('rx', '10');
    node.setAttribute('transform', 'rotate(45 50 50)');
    node.setAttribute('fill', spec.fill);
  } else {
    node = document.createElementNS(SVG_NS, 'path');
    node.setAttribute('d', 'M 50 18 L 50 82 M 18 50 L 82 50');
    node.setAttribute('stroke', spec.stroke);
    node.setAttribute('stroke-width', String(spec.strokeW));
    node.setAttribute('stroke-linecap', 'round');
    node.setAttribute('fill', 'none');
  }

  svg.appendChild(node);
  return svg;
}

const items = SHAPES.map((spec) => {
  const wrap = document.createElement('div');
  wrap.className = 'shape';
  wrap.style.left = `${spec.x}%`;
  wrap.style.top = `${spec.y}%`;
  wrap.style.marginLeft = `${-spec.size / 2}px`;
  wrap.style.marginTop = `${-spec.size / 2}px`;
  wrap.style.opacity = String(spec.opacity);
  wrap.appendChild(createShapeSvg(spec));
  field.appendChild(wrap);
  return { el: wrap, spec };
});

const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

window.addEventListener('pointermove', (event) => {
  pointer.tx = (event.clientX / window.innerWidth - 0.5) * 2;
  pointer.ty = (event.clientY / window.innerHeight - 0.5) * 2;
});

function render(nowSec) {
  pointer.x += (pointer.tx - pointer.x) * 0.08;
  pointer.y += (pointer.ty - pointer.y) * 0.08;

  for (let i = 0; i < items.length; i++) {
    const { el, spec } = items[i];
    const t = nowSec * SPEED;
    const dx = Math.sin(t * spec.freqX + spec.phase) * DRIFT_X * spec.depth + pointer.x * PARALLAX * spec.depth;
    const dy = Math.cos(t * spec.freqY + spec.phase * 1.3) * DRIFT_Y * spec.depth + pointer.y * PARALLAX * spec.depth;
    const rot = Math.sin(t * 0.55 + spec.phase) * ROTATE_RANGE + t * 14 * (i % 2 === 0 ? 1 : -1);
    const scale = 1 + Math.sin(t * 0.7 + spec.phase) * 0.06;
    gsap.set(el, { x: dx, y: dy, rotation: rot, scale });
  }
}

// Render initial frame synchronously so the first capture is painted immediately.
render(0);

const start = performance.now();
function frame(now) {
  render((now - start) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
