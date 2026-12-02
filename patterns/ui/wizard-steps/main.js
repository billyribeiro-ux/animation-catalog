/**
 * Multi-step wizard. Panels are stacked in one viewport. A step forward slides the current
 * panel out toward the left while the next one slides in from the right edge and its fields
 * rise in; Back runs the same move in the other direction. The stepper follows: the link
 * behind the finished step fills and its number turns into a check.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE = 0.55; // seconds for the incoming panel to cross the viewport
const EXIT = 0.38; // seconds for the outgoing panel to leave
const PUSH = 26; // percent of its width the outgoing panel drifts before it fades
const RISE = 14; // pixels the incoming fields rise
const STAGGER = 0.04; // seconds between incoming fields
const EASE_OUT = 'power3.out';
const EASE_IN = 'power2.in';
// ---------------------------------------------------------------------------------------------

const panels = gsap.utils.toArray('[data-panel]');
const steps = gsap.utils.toArray('[data-step]');
const links = gsap.utils.toArray('[data-link]');
const back = document.querySelector('[data-back]');
const next = document.querySelector('[data-next]');
const nextLabel = document.querySelector('[data-next-label]');
const count = document.querySelector('[data-count]');
let index = 0;
let timeline = null;

function goTo(requested) {
  const target = gsap.utils.clamp(0, panels.length - 1, requested);
  if (target === index) return;
  const forward = target > index;
  const from = panels[index];
  const to = panels[target];
  index = target;
  timeline?.kill();

  timeline = gsap
    .timeline()
    // The incoming panel sits on top; anything left from an interrupted move is cleared.
    .set(panels.filter((panel) => panel !== to && panel !== from), { autoAlpha: 0 })
    .set(to, { zIndex: 2 })
    .set(from, { zIndex: 1 })
    .to(from, { autoAlpha: 0, xPercent: forward ? -PUSH : PUSH, duration: EXIT, ease: EASE_IN }, 0)
    .fromTo(
      to,
      { autoAlpha: 0, xPercent: forward ? 100 : -100 },
      { autoAlpha: 1, xPercent: 0, duration: SLIDE, ease: EASE_OUT },
      0.07,
    )
    .fromTo(
      to.children,
      { y: RISE, autoAlpha: 0 },
      { y: 0, autoAlpha: 1, duration: 0.5, ease: EASE_OUT, stagger: STAGGER },
      0.2,
    );

  steps.forEach((step, i) => {
    step.classList.toggle('is-current', i === index);
    step.classList.toggle('is-done', i < index);
  });
  links.forEach((link, i) => gsap.to(link.firstElementChild, { scaleX: i < index ? 1 : 0, duration: 0.5, ease: 'power2.inOut' }));

  count.textContent = index + 1;
  back.disabled = index === 0;
  nextLabel.textContent = index === panels.length - 1 ? 'Finish' : 'Continue';
}

next.addEventListener('click', () => goTo(index + 1));
back.addEventListener('click', () => goTo(index - 1));
