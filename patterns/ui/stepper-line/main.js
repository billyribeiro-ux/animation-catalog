/**
 * Progress stepper with a drawn connector. Continuing scales the fill of the connector from
 * its left end; when the line reaches the next node that node pops into the accent state
 * with an expanding pulse, while the node behind it flips to a drawn check. Going back
 * retracts the connectors from their right end. Each step's panel swaps behind the line.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LINE_DURATION = 1.2; // seconds for a connector to draw from one node to the next
const LINE_EASE = 'power2.inOut';
const ARRIVE = 0.78; // share of the draw after which the next node pops
const POP = 0.7; // seconds for a node to settle after it pops
const PANEL_OUT = 0.25; // seconds for the current panel to leave
const PANEL_IN = 0.3; // seconds after the draw starts that the next panel enters
const PANEL_DURATION = 0.55; // seconds for the next panel to arrive
// ---------------------------------------------------------------------------------------------

const steps = gsap.utils.toArray('[data-step]');
const panels = gsap.utils.toArray('[data-panel]');
const next = document.querySelector('[data-next]');
const back = document.querySelector('[data-back]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const seconds = (value) => (reduced ? 0 : value);
const last = steps.length - 1;

let current = 0;
let busy = false;

function paint(index) {
  steps.forEach((step, i) => {
    step.classList.toggle('is-done', i < index);
    step.classList.toggle('is-current', i === index);
    if (i === index) step.setAttribute('aria-current', 'step');
    else step.removeAttribute('aria-current');
  });
  back.disabled = index === 0;
  next.textContent = index === last ? 'Start over' : 'Continue';
}

function arrive(index) {
  const node = steps[index].querySelector('.step__node');
  const pulse = steps[index].querySelector('.step__pulse');
  const check = steps[index - 1]?.querySelector('.step__check path');
  gsap.fromTo(node, { scale: 0.7 }, { scale: 1, duration: seconds(POP), ease: 'elastic.out(1, 0.5)' });
  gsap.fromTo(pulse, { scale: 1, opacity: 0.7 }, { scale: 2.3, opacity: 0, duration: seconds(POP), ease: 'power2.out' });
  if (check) {
    const length = check.getTotalLength();
    gsap.fromTo(check, { strokeDasharray: length, strokeDashoffset: length }, { strokeDashoffset: 0, duration: seconds(0.35), ease: 'power2.out' });
  }
}

function go(to) {
  if (busy || to === current) return;
  busy = true;
  const dir = to > current ? 1 : -1;
  const tl = gsap.timeline({ onComplete: () => (busy = false) });
  tl.to(panels[current], { autoAlpha: 0, y: -16 * dir, duration: seconds(PANEL_OUT), ease: 'power2.in' })
    .fromTo(
      panels[to],
      { autoAlpha: 0, y: 26 * dir },
      { autoAlpha: 1, y: 0, duration: seconds(PANEL_DURATION), ease: 'power3.out' },
      seconds(PANEL_IN),
    );
  if (to > current) {
    tl.fromTo(
      steps[current].querySelector('.step__fill'),
      { scaleX: 0, transformOrigin: '0% 50%' },
      { scaleX: 1, duration: seconds(LINE_DURATION), ease: LINE_EASE },
      0,
    ).add(() => {
      paint(to);
      arrive(to);
    }, seconds(LINE_DURATION * ARRIVE));
  } else {
    const fills = steps.slice(to, current).map((step) => step.querySelector('.step__fill'));
    tl.to(fills, { scaleX: 0, transformOrigin: '100% 50%', duration: seconds(LINE_DURATION * 0.7), ease: LINE_EASE }, 0)
      .add(() => paint(to), seconds(LINE_DURATION * 0.7));
  }
}

next.addEventListener('click', () => go(current === last ? 0 : current + 1));
back.addEventListener('click', () => go(current - 1));
