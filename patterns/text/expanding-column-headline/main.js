/**
 * Expanding column headline: cycles three stacked headline lines through left, center and
 * right horizontal alignments, capturing each layout state with GSAP Flip so every line
 * glides smoothly across the column grid.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const FORMATIONS = [
  ['left', 'center', 'right'],
  ['right', 'left', 'center'],
  ['center', 'right', 'left'],
];
const GLIDE_DURATION = 0.85; // seconds for a FLIP glide between column alignments
const LINE_STAGGER = 0.08; // seconds between the three stacked headline lines
const HOLD_DELAY = 0.35; // seconds to pause after landing before advancing
const EASE = 'power3.inOut'; // interpolation curve for horizontal glides
// ---------------------------------------------------------------------------------------------

const rows = [...document.querySelectorAll('[data-row]')];
const words = [...document.querySelectorAll('[data-word]')];
const tags = [...document.querySelectorAll('[data-tag]')];
const pills = [...document.querySelectorAll('[data-preset]')];
const codeEl = document.querySelector('[data-code]');

let current = 0;
let timer = null;

function applyFormation(nextIndex, animate = true) {
  current = ((nextIndex % FORMATIONS.length) + FORMATIONS.length) % FORMATIONS.length;
  const formation = FORMATIONS[current];
  const state = animate ? Flip.getState(words) : null;

  rows.forEach((row, idx) => {
    row.classList.remove('align-left', 'align-center', 'align-right');
    row.classList.add(`align-${formation[idx]}`);
    tags[idx].textContent = `0${idx + 1} / ${formation[idx].toUpperCase()}`;
  });

  pills.forEach((pill, idx) => pill.classList.toggle('active', idx === current));
  const summary = formation.map((a) => a[0].toUpperCase()).join('-');
  codeEl.textContent = `STATE 0${current + 1} / ${summary}`;

  if (animate && state) {
    Flip.from(state, {
      duration: GLIDE_DURATION,
      ease: EASE,
      stagger: LINE_STAGGER,
      overwrite: true,
      onComplete: scheduleNext,
    });
  }
}

function scheduleNext() {
  if (timer) timer.kill();
  timer = gsap.delayedCall(HOLD_DELAY, () => applyFormation(current + 1, true));
}

pills.forEach((pill) => {
  pill.addEventListener('click', () => {
    if (timer) timer.kill();
    applyFormation(Number(pill.dataset.preset), true);
  });
});

// Start in formation 0, then trigger the first FLIP glide quickly so time captures catch motion.
applyFormation(0, false);
timer = gsap.delayedCall(0.18, () => applyFormation(1, true));
