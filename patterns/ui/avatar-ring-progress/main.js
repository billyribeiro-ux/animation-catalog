/**
 * Avatar ring progress: sweeps an SVG stroke arc around a circular avatar using stroke-dashoffset
 * while positioning a glowing tip dot along the circumference and checking off milestones.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const START_PROGRESS = 0.24; // initial arc fill fraction on load
const TARGET_PROGRESS = 1.0; // completed arc fill fraction after trigger
const DURATION = 1.85; // seconds for the ring sweep
const RING_RADIUS = 100; // SVG circle radius in viewBox units
const RING_CENTER = 112; // SVG circle center coordinate
const EASE = 'power2.inOut'; // sweep pacing curve
// ---------------------------------------------------------------------------------------------

const arc = document.querySelector('[data-ring-arc]');
const halo = document.querySelector('[data-ring-halo]');
const tip = document.querySelector('[data-ring-tip]');
const pctEl = document.querySelector('[data-pct]');
const trigger = document.querySelector('[data-trigger]');
const btnLabel = document.querySelector('[data-btn-label]');
const milestones = [...document.querySelectorAll('[data-step]')];

const circumference = 2 * Math.PI * RING_RADIUS;
arc.setAttribute('stroke-dasharray', `${circumference} ${circumference}`);

const state = { progress: START_PROGRESS };
let completed = false;
let tween = null;

function renderProgress(p) {
  const clamped = Math.max(0, Math.min(1, p));
  arc.setAttribute('stroke-dashoffset', String(circumference * (1 - clamped)));

  // Position the glowing tip marker at the exact leading edge of the arc
  const angle = -Math.PI / 2 + clamped * Math.PI * 2;
  tip.setAttribute('cx', (RING_CENTER + Math.cos(angle) * RING_RADIUS).toFixed(2));
  tip.setAttribute('cy', (RING_CENTER + Math.sin(angle) * RING_RADIUS).toFixed(2));

  pctEl.textContent = `${Math.round(clamped * 100)}%`;

  milestones.forEach((row) => {
    const threshold = Number(row.dataset.step);
    row.classList.toggle('is-done', clamped >= threshold);
  });
}

function animateTo(target) {
  if (tween) tween.kill();
  const tl = gsap.timeline();
  tween = tl;

  tl.to(state, {
    progress: target,
    duration: DURATION,
    ease: EASE,
    onUpdate: () => renderProgress(state.progress),
  });

  if (target >= 0.99) {
    tl.fromTo(
      halo,
      { opacity: 0.45, scale: 0.98, transformOrigin: '50% 50%' },
      { opacity: 0, scale: 1.08, duration: 0.7, ease: 'power2.out' },
      DURATION - 0.15
    );
  }
}

renderProgress(START_PROGRESS);

trigger.addEventListener('click', () => {
  completed = !completed;
  btnLabel.textContent = completed ? 'Reset progress' : 'Complete verification';
  animateTo(completed ? TARGET_PROGRESS : START_PROGRESS);
});
