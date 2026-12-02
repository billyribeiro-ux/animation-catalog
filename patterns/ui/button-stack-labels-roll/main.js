/**
 * Button stack labels roll: a clipped one-line window holds a vertical stack of labels.
 * Clicking the button rolls the inner stack to the next label and updates the stage badge
 * and companion pipeline list.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROLL_DURATION = 1.5; // seconds for the label stack to roll to the next item
const ROLL_EASE = 'power3.inOut';
const STAGE_COLORS = ['#ff5c35', '#f59e0b', '#34d399', '#60a5fa'];
// ---------------------------------------------------------------------------------------------

const button = document.querySelector('[data-roll-btn]');
const stack = document.querySelector('[data-roll-stack]');
const badge = document.querySelector('[data-roll-badge]');
const stageNote = document.querySelector('[data-stage-note]');
const items = [...document.querySelectorAll('[data-step-list] .step-item')];
const labels = [...stack.querySelectorAll('.roll-label')];
const total = labels.length;

let current = 0;
let activeTween = null;

function advance() {
  current = (current + 1) % total;
  const targetYPercent = -(current / total) * 100;
  const num = String(current + 1).padStart(2, '0');
  const tot = String(total).padStart(2, '0');

  if (activeTween) activeTween.kill();

  activeTween = gsap.timeline();
  activeTween
    .to(stack, {
      yPercent: targetYPercent,
      duration: ROLL_DURATION,
      ease: ROLL_EASE,
    }, 0)
    .to(button, {
      backgroundColor: STAGE_COLORS[current],
      borderColor: STAGE_COLORS[current],
      duration: ROLL_DURATION * 0.85,
      ease: 'power2.inOut',
    }, 0);

  badge.textContent = `${num} / ${tot}`;
  stageNote.textContent = `Stage ${num}`;
  items.forEach((item, index) => {
    item.classList.toggle('is-active', index === current);
  });
}

button.addEventListener('click', advance);
