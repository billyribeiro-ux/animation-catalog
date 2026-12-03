/**
 * Isometric Stair Climb.
 * Builds a five-step SVG isometric staircase and scrubs a glowing marker up each step
 * on scroll, illuminating each milestone tier as it arrives.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const STEP_COUNT = 5;
const SCRUB = 0.7; // seconds the climb lags behind scroll
const HOP_HEIGHT = 26; // px arc lift between consecutive steps
// ---------------------------------------------------------------------------------------------

const NS = 'http://www.w3.org/2000/svg';
const stairsGroup = document.querySelector('[data-stairs]');
const marker = document.querySelector('[data-marker]');
const milestoneEls = gsap.utils.toArray('[data-milestones] .milestone');

// Isometric step geometry: step 0 at bottom-left, ascending up-right.
const dx = 76;
const dy = -44;
const rise = 26;
const halfW = 54;
const halfH = 31;
const originX = 135;
const originY = 365;

const centers = [];
const stepEls = [];

for (let i = 0; i < STEP_COUNT; i++) {
  const cx = originX + i * dx;
  const cy = originY + i * dy;
  centers.push({ x: cx, y: cy - 12 });

  const g = document.createElementNS(NS, 'g');
  g.setAttribute('class', i === 0 ? 'step is-lit' : 'step');

  const topPts = `${cx},${cy - halfH} ${cx + halfW},${cy} ${cx},${cy + halfH} ${cx - halfW},${cy}`;
  const leftPts = `${cx - halfW},${cy} ${cx},${cy + halfH} ${cx},${cy + halfH + rise} ${cx - halfW},${cy + rise}`;
  const rightPts = `${cx},${cy + halfH} ${cx + halfW},${cy} ${cx + halfW},${cy + rise} ${cx},${cy + halfH + rise}`;

  const poly = (pts, cls) => {
    const p = document.createElementNS(NS, 'polygon');
    p.setAttribute('points', pts);
    p.setAttribute('class', cls);
    return p;
  };

  g.append(poly(leftPts, 'step-left'), poly(rightPts, 'step-right'), poly(topPts, 'step-top'));

  const label = document.createElementNS(NS, 'text');
  label.setAttribute('x', cx - halfW + 10);
  label.setAttribute('y', cy + rise + 18);
  label.setAttribute('class', 'step-label');
  label.textContent = `0${i + 1}`;
  g.appendChild(label);

  stairsGroup.appendChild(g);
  stepEls.push(g);
}

const state = { progress: 0 };

function render(progress) {
  const scaled = progress * (STEP_COUNT - 1);
  const seg = Math.min(STEP_COUNT - 2, Math.floor(scaled));
  const local = scaled - seg;
  const a = centers[seg];
  const b = centers[seg + 1];

  const x = a.x + (b.x - a.x) * local;
  const y = a.y + (b.y - a.y) * local - Math.sin(local * Math.PI) * HOP_HEIGHT;
  marker.setAttribute('transform', `translate(${x.toFixed(1)}, ${y.toFixed(1)})`);

  const activeIndex = Math.round(scaled);
  stepEls.forEach((el, idx) => el.classList.toggle('is-lit', idx <= activeIndex));
  milestoneEls.forEach((el, idx) => el.classList.toggle('is-active', idx === activeIndex));
}

render(0);

gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate: () => render(state.progress),
});
