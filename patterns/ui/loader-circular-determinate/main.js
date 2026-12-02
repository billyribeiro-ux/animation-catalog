/**
 * Determinate circular progress ring.
 *
 * Measures the SVG circle circumference and drives stroke-dashoffset alongside the centered
 * percentage readout and phase checklist on a repeating GSAP timeline.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE_DURATION = 3.0; // seconds for 0% -> 100%
const HOLD_DURATION = 0.8; // seconds to pause at 100% before restarting
const RADIUS = 92; // SVG circle radius in viewBox units
// ---------------------------------------------------------------------------------------------

const arc = document.querySelector('[data-arc]');
const pctEl = document.querySelector('[data-pct]');
const statusEl = document.querySelector('[data-status]');
const phases = [...document.querySelectorAll('[data-phase]')].map((el) => ({
  el,
  tag: el.querySelector('[data-tag]'),
  at: Number(el.dataset.phase),
}));

const circumference = 2 * Math.PI * RADIUS;
arc.setAttribute('stroke-dasharray', String(circumference));
arc.setAttribute('stroke-dashoffset', String(circumference));

const state = { progress: 0 };

function render() {
  const pct = Math.round(state.progress * 100);
  const offset = circumference * (1 - state.progress);
  arc.setAttribute('stroke-dashoffset', offset.toFixed(2));
  pctEl.textContent = String(pct);

  if (pct >= 100) {
    statusEl.textContent = 'Verified';
  } else if (pct >= 78) {
    statusEl.textContent = 'Verifying';
  } else if (pct >= 35) {
    statusEl.textContent = 'Uploading';
  } else {
    statusEl.textContent = 'Encrypting';
  }

  phases.forEach((phase, index) => {
    const nextAt = index < phases.length - 1 ? phases[index + 1].at : 100;
    const isDone = pct >= nextAt;
    const isActive = !isDone && pct >= phase.at;
    phase.el.classList.toggle('done', isDone);
    phase.el.classList.toggle('active', isActive);
    phase.tag.textContent = isDone ? 'Done' : isActive ? 'Active' : 'Queued';
  });
}

const tl = gsap.timeline({ repeat: -1, repeatDelay: HOLD_DURATION });
tl.fromTo(
  state,
  { progress: 0 },
  {
    progress: 1,
    duration: CYCLE_DURATION,
    ease: 'power1.inOut',
    onUpdate: render,
  }
);

render();
