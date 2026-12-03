/**
 * Scrubbed SVG progress ring with synced percentage readout.
 *
 * Maps scroll progress onto a circular stroke's dashoffset, an orbiting terminal dot, 60 outer
 * radial dial ticks, and a central percentage counter so circular completion reads crisply at
 * every point along the scroll track.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.55; // seconds the ring and readout lag behind scroll
const RING_RADIUS = 138; // radius of the main SVG progress circle
const TICK_COUNT = 60; // outer dial ticks around the circumference
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const CENTER = 180;
const CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const arc = document.querySelector('[data-arc]');
const tip = document.querySelector('[data-tip]');
const ticksGroup = document.querySelector('[data-ticks]');
const numEl = document.querySelector('[data-num]');
const degEl = document.querySelector('[data-deg]');
const phaseLabel = document.querySelector('[data-phase-label]');
const statusEl = document.querySelector('[data-status]');
const footerReadout = document.querySelector('[data-footer-readout]');
const phaseRows = [...document.querySelectorAll('[data-phase]')];

const PHASES = [
  { label: 'Baseline Intake', status: 'PHASE 01 · INTAKE' },
  { label: 'Active Calibration', status: 'PHASE 02 · CALIBRATION' },
  { label: 'Audit Verified', status: 'PHASE 03 · COMMISSIONED' },
];

// Build radial dial ticks once around the outer perimeter.
const ticks = [];
for (let i = 0; i < TICK_COUNT; i++) {
  const angle = (i / TICK_COUNT) * Math.PI * 2 - Math.PI / 2;
  const major = i % 5 === 0;
  const r1 = 156;
  const r2 = major ? 168 : 163;
  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('x1', (CENTER + Math.cos(angle) * r1).toFixed(2));
  line.setAttribute('y1', (CENTER + Math.sin(angle) * r1).toFixed(2));
  line.setAttribute('x2', (CENTER + Math.cos(angle) * r2).toFixed(2));
  line.setAttribute('y2', (CENTER + Math.sin(angle) * r2).toFixed(2));
  line.setAttribute('stroke', 'rgba(19, 22, 28, 0.16)');
  line.setAttribute('stroke-width', major ? '2' : '1.2');
  line.setAttribute('stroke-linecap', 'round');
  ticksGroup.appendChild(line);
  ticks.push(line);
}

arc.setAttribute('stroke-dasharray', `${CIRCUMFERENCE.toFixed(2)}`);

const state = { progress: 0 };

function render(progress) {
  const offset = CIRCUMFERENCE * (1 - progress);
  arc.setAttribute('stroke-dashoffset', `${offset.toFixed(2)}`);

  const theta = progress * Math.PI * 2 - Math.PI / 2;
  tip.setAttribute('cx', (CENTER + Math.cos(theta) * RING_RADIUS).toFixed(2));
  tip.setAttribute('cy', (CENTER + Math.sin(theta) * RING_RADIUS).toFixed(2));

  const pct = Math.round(progress * 100);
  const deg = Math.round(progress * 360);
  numEl.textContent = String(pct);
  degEl.textContent = `${String(deg).padStart(3, '0')}° / 360°`;
  footerReadout.textContent = `${String(pct).padStart(3, '0')}% Complete`;

  const litTicks = Math.round(progress * TICK_COUNT);
  for (let i = 0; i < TICK_COUNT; i++) {
    ticks[i].setAttribute('stroke', i < litTicks ? '#0d7a6f' : 'rgba(19, 22, 28, 0.16)');
  }

  const phaseIdx = progress < 0.34 ? 0 : progress < 0.67 ? 1 : 2;
  phaseLabel.textContent = PHASES[phaseIdx].label;
  statusEl.textContent = PHASES[phaseIdx].status;
  phaseRows.forEach((row, i) => row.classList.toggle('is-active', i === phaseIdx));
}

render(0);

gsap.to(state, {
  progress: 1,
  ease: 'none',
  onUpdate() {
    render(state.progress);
  },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
