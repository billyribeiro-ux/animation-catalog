/**
 * Concentric SVG progress rings drawn sequentially on scroll.
 *
 * Each ring calculates its exact circumference from its radius and sets stroke-dasharray and
 * stroke-dashoffset via script (never in CSS). A single scrubbed ScrollTrigger timeline allocates
 * one sequential quarter of the scroll range to each ring, advancing its leading tip marker and
 * syncing the corresponding telemetry card.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the rings lag behind scroll
const TICK_COUNT = 60; // perimeter graduation ticks around the outer dial
const INITIAL_SEED = 0.06; // subtle initial arc visible on the first ring at scroll 0
const PHASE_NAMES = ['01 · GEOMETRY', '02 · PHASE', '03 · HARMONIC', '04 · SYNTHESIS'];
const RING_COLORS = ['#ff6b35', '#f5b841', '#3fd1c4', '#8ea6ff'];
// ---------------------------------------------------------------------------------------------

const SVG_NS = 'http://www.w3.org/2000/svg';
const CENTER = 260;
const rings = [...document.querySelectorAll('[data-ring]')];
const tips = [...document.querySelectorAll('[data-tip]')];
const steps = [...document.querySelectorAll('[data-step]')];
const pctEls = [...document.querySelectorAll('[data-pct]')];
const totalEl = document.querySelector('[data-total]');
const phaseEl = document.querySelector('[data-phase]');
const ticksGroup = document.querySelector('[data-ticks]');

// Build perimeter graduation ticks programmatically with numeric SVG attributes.
for (let i = 0; i < TICK_COUNT; i++) {
  const angle = (i / TICK_COUNT) * Math.PI * 2 - Math.PI / 2;
  const major = i % 5 === 0;
  const r1 = major ? 236 : 240;
  const r2 = 248;
  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('x1', (CENTER + Math.cos(angle) * r1).toFixed(2));
  line.setAttribute('y1', (CENTER + Math.sin(angle) * r1).toFixed(2));
  line.setAttribute('x2', (CENTER + Math.cos(angle) * r2).toFixed(2));
  line.setAttribute('y2', (CENTER + Math.sin(angle) * r2).toFixed(2));
  line.setAttribute('class', major ? 'tick major' : 'tick');
  ticksGroup.appendChild(line);
}

const ringMeta = rings.map((el, index) => {
  const radius = Number(el.getAttribute('r'));
  const length = 2 * Math.PI * radius;
  el.setAttribute('stroke-dasharray', `${length.toFixed(2)} ${length.toFixed(2)}`);
  const startFrac = index === 0 ? INITIAL_SEED : 0;
  el.setAttribute('stroke-dashoffset', (length * (1 - startFrac)).toFixed(2));
  return { el, tip: tips[index], radius, length };
});

function setRingFraction(index, fraction) {
  const { el, tip, radius, length } = ringMeta[index];
  const clamped = Math.max(0, Math.min(1, fraction));
  el.setAttribute('stroke-dashoffset', (length * (1 - clamped)).toFixed(2));
  const angle = clamped * Math.PI * 2 - Math.PI / 2;
  tip.setAttribute('cx', (CENTER + Math.cos(angle) * radius).toFixed(2));
  tip.setAttribute('cy', (CENTER + Math.sin(angle) * radius).toFixed(2));
  tip.setAttribute('opacity', clamped > 0.01 ? '1' : '0.35');
  pctEls[index].textContent = `${String(Math.round(clamped * 100)).padStart(2, '0')}%`;
}

function updateAll(progress) {
  const count = ringMeta.length;
  const span = 1 / count;
  let activeIndex = Math.min(count - 1, Math.floor(progress * count));
  if (progress >= 0.999) activeIndex = count - 1;

  for (let i = 0; i < count; i++) {
    const raw = (progress - i * span) / span;
    const minVal = i === 0 ? INITIAL_SEED : 0;
    const frac = Math.max(minVal, Math.min(1, raw));
    setRingFraction(i, frac);
    steps[i].classList.toggle('is-active', i === activeIndex);
    steps[i].classList.toggle('is-done', raw >= 0.99);
  }

  const totalPct = Math.round(Math.max(INITIAL_SEED / count, progress) * 100);
  totalEl.textContent = `${String(totalPct).padStart(2, '0')}%`;
  phaseEl.textContent = PHASE_NAMES[activeIndex];
  phaseEl.style.color = RING_COLORS[activeIndex];
}

// Render initial scroll 0 state synchronously before building ScrollTrigger.
updateAll(0);

const state = { progress: 0 };
gsap.to(state, {
  progress: 1,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
  onUpdate() {
    updateAll(state.progress);
  },
});
