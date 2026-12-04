/**
 * Checkout stepper. Continue fills the connector into the next step, pops a checkmark into
 * the step it just completed and slides the breathing halo forward while the panel content
 * crossfades; Back reverses the same moves. Placing the order completes every node.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FILL_DURATION = 1.1;   // seconds a connector line takes to fill
const PANEL_DELAY = 0.5;     // seconds the content swap waits while the line fills
const PANEL_DURATION = 0.55; // seconds the incoming panel takes to arrive
const POP = 1.6;             // overshoot of the checkmark pop
// ---------------------------------------------------------------------------------------------

const steps = [...document.querySelectorAll('.step')];
const fills = [...document.querySelectorAll('.wire-fill')];
const panels = [...document.querySelectorAll('.panel')];
const countEl = document.querySelector('[data-count]');
const continueBtn = document.querySelector('[data-continue]');
const backBtn = document.querySelector('[data-back]');

const LABELS = ['Continue to shipping', 'Continue to payment', 'Review order', 'Place order — €248.00'];
const LAST = steps.length; // virtual index of the confirmation state

let current = 1;
let busy = false;

gsap.set(panels, { autoAlpha: 0 });
gsap.set(panels[current], { autoAlpha: 1 });
gsap.set(fills[0], { scaleX: 1 });

function paint() {
  steps.forEach((step, index) => {
    step.classList.toggle('done', index < current);
    step.classList.toggle('active', index === current);
  });
  countEl.textContent = current === LAST ? 'Order 1049 · confirmed' : `Step ${current + 1} of ${steps.length}`;
  backBtn.disabled = current === 0 || current === LAST;
  continueBtn.style.visibility = current === LAST ? 'hidden' : 'visible';
  if (current < LAST) continueBtn.textContent = LABELS[current];
}

function goTo(next) {
  if (busy || next === current || next < 0 || next > LAST) return;
  busy = true;
  const forward = next > current;
  const from = current;
  current = next;

  const tl = gsap.timeline({ onComplete: () => { busy = false; } });

  if (forward) {
    const hasWire = from < fills.length;
    const markAt = hasWire ? FILL_DURATION - 0.5 : 0.15;
    if (hasWire) tl.to(fills[from], { scaleX: 1, duration: FILL_DURATION, ease: 'power2.inOut' }, 0);
    tl.add(paint, markAt);
    tl.fromTo(
      steps[from].querySelector('.tick'),
      { scale: 0 },
      { scale: 1, duration: 0.5, ease: `back.out(${POP})` },
      markAt
    );
    tl.to(panels[from], { autoAlpha: 0, yPercent: -7, duration: 0.28, ease: 'power2.in' }, PANEL_DELAY);
    tl.fromTo(
      panels[next],
      { autoAlpha: 0, yPercent: 9 },
      { autoAlpha: 1, yPercent: 0, duration: PANEL_DURATION, ease: 'power3.out' },
      PANEL_DELAY + 0.22
    );
  } else {
    tl.to(fills[next], { scaleX: 0, duration: FILL_DURATION * 0.7, ease: 'power2.in' }, 0);
    tl.add(paint, 0.24);
    tl.to(panels[from], { autoAlpha: 0, yPercent: -7, duration: 0.26, ease: 'power2.in' }, 0.05);
    tl.fromTo(
      panels[next],
      { autoAlpha: 0, yPercent: 9 },
      { autoAlpha: 1, yPercent: 0, duration: PANEL_DURATION, ease: 'power3.out' },
      0.32
    );
  }
}

continueBtn.addEventListener('click', () => goTo(current + 1));
backBtn.addEventListener('click', () => goTo(current - 1));
