/**
 * Code-line highlight: a sticky editor sits beside scrolling tutorial steps. Whichever step
 * has crossed the reading line owns the editor: its lines get the accent band, the rest dim,
 * and the header reports the active range. No library — scroll events toggle classes, CSS
 * transitions do the motion.
 */

// --- Tunables ---------------------------------------------------------------------------------
const READING_LINE = 0.62; // fraction of the viewport height that activates a step
// ---------------------------------------------------------------------------------------------

const lines = [...document.querySelectorAll('[data-code] li')];
const steps = [...document.querySelectorAll('[data-step]')];
const range = document.querySelector('[data-range]');
let active = -1;

function activate(index) {
  if (index === active) return;
  active = index;
  const step = steps[index];
  const a = Number(step.dataset.a);
  const b = Number(step.dataset.b);
  lines.forEach((li, i) => li.classList.toggle('on', i >= a && i <= b));
  steps.forEach((s, i) => s.classList.toggle('on', i === index));
  range.textContent = `lines ${a + 1}–${b + 1}`;
}

function update() {
  let index = 0;
  steps.forEach((step, i) => {
    if (step.getBoundingClientRect().top <= window.innerHeight * READING_LINE) index = i;
  });
  activate(index);
}

window.addEventListener('scroll', update, { passive: true });
window.addEventListener('resize', update);
update();
