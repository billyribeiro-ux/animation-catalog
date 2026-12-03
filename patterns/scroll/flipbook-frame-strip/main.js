/**
 * Flipbook frame strip: scroll steps discretely through 12 crisp vector animation frames of
 * a crank-and-piston mechanical motion study with live frame-counter telemetry.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TOTAL_FRAMES = 12; // discrete animation frames across the scroll track
const CRANK_RADIUS = 82; // SVG px radius of the crank pin
const ROD_LENGTH = 260; // SVG px length of the connecting rod
// ---------------------------------------------------------------------------------------------

const crankEl = document.querySelector('[data-crank]');
const rodEl = document.querySelector('[data-rod]');
const pistonEl = document.querySelector('[data-piston]');
const pinEl = document.querySelector('[data-pin]');
const wristEl = document.querySelector('[data-wrist]');
const spokesEl = document.querySelector('[data-spokes]');
const stripEl = document.querySelector('[data-strip]');
const frameEl = document.querySelector('[data-frame]');
const degEl = document.querySelector('[data-deg]');
const strokeEl = document.querySelector('[data-stroke]');

// Build 12 filmstrip indicator cells
const cells = [];
for (let i = 0; i < TOTAL_FRAMES; i++) {
  const cell = document.createElement('div');
  cell.className = 'strip-cell';
  cell.textContent = String(i + 1).padStart(2, '0');
  stripEl.appendChild(cell);
  cells.push(cell);
}

// Build 6 flywheel spokes
const SVG_NS = 'http://www.w3.org/2000/svg';
for (let i = 0; i < 6; i++) {
  const a = (i * Math.PI) / 3;
  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('x1', '210');
  line.setAttribute('y1', '160');
  line.setAttribute('x2', (210 + Math.cos(a) * 78).toFixed(1));
  line.setAttribute('y2', (160 + Math.sin(a) * 78).toFixed(1));
  spokesEl.appendChild(line);
}

function drawFrame(index) {
  const deg = (index / TOTAL_FRAMES) * 360;
  const rad = (deg * Math.PI) / 180;
  const pinX = 210 + Math.cos(rad) * CRANK_RADIUS;
  const pinY = 160 + Math.sin(rad) * CRANK_RADIUS;
  const dy = pinY - 160;
  const wristX = pinX + Math.sqrt(Math.max(0, ROD_LENGTH * ROD_LENGTH - dy * dy));

  crankEl.setAttribute('x2', pinX.toFixed(1));
  crankEl.setAttribute('y2', pinY.toFixed(1));
  pinEl.setAttribute('cx', pinX.toFixed(1));
  pinEl.setAttribute('cy', pinY.toFixed(1));

  rodEl.setAttribute('x1', pinX.toFixed(1));
  rodEl.setAttribute('y1', pinY.toFixed(1));
  rodEl.setAttribute('x2', wristX.toFixed(1));
  rodEl.setAttribute('y2', '160');

  wristEl.setAttribute('cx', wristX.toFixed(1));
  pistonEl.setAttribute('x', (wristX - 28).toFixed(1));
  gsap.set(spokesEl, { rotation: deg, svgOrigin: '210 160' });

  frameEl.textContent = `${String(index + 1).padStart(2, '0')} / ${TOTAL_FRAMES}`;
  degEl.textContent = `${String(Math.round(deg)).padStart(3, '0')}°`;
  const stroke = ((wristX - 470) * 0.5).toFixed(1);
  strokeEl.textContent = `${Number(stroke) >= 0 ? '+' : ''}${stroke} mm`;

  cells.forEach((c, i) => c.classList.toggle('active', i === index));
}

drawFrame(0);

ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    const idx = Math.min(TOTAL_FRAMES - 1, Math.floor(self.progress * TOTAL_FRAMES));
    drawFrame(idx);
  },
});
