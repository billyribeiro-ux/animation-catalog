/**
 * Word cycle horizontal: one word of the headline lives in a clipped slot. The current word
 * slides out to the left while the next slides in from the right, and the slot eases to the
 * width of the arriving word so the rest of the line follows it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WORDS = ['move.', 'breathe.', 'linger.', 'matter.'];
const DURATION = 0.8; // seconds a swap takes
const HOLD = 0.9; // seconds a word rests before the next swap
const FIRST_DELAY = 0.9; // seconds before the first swap
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const cycle = document.querySelector('.cycle');
const dots = document.querySelector('.dots');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

WORDS.forEach(() => dots.appendChild(document.createElement('i')));

if (!reduced) {
  let index = 0;
  const setActive = () => [...dots.children].forEach((dot, i) => gsap.to(dot, { opacity: i === index ? 1 : 0.22, duration: 0.4 }));
  setActive();

  const swap = () => {
    const current = cycle.firstElementChild;
    const next = document.createElement('span');
    next.className = 'word';
    next.textContent = WORDS[(index = (index + 1) % WORDS.length)];
    cycle.appendChild(next);
    setActive();

    const from = current.offsetWidth;
    const to = next.offsetWidth;
    gsap
      .timeline()
      .set(cycle, { width: from })
      .to(cycle, { width: to, duration: DURATION, ease: EASE }, 0)
      .to(current, { xPercent: -100, duration: DURATION, ease: EASE }, 0)
      .fromTo(next, { x: from }, { x: 0, duration: DURATION, ease: EASE }, 0)
      .add(() => {
        current.remove();
        gsap.set([cycle, next], { clearProps: 'width,x' });
      }, DURATION)
      .add(swap, DURATION + HOLD);
  };
  gsap.delayedCall(FIRST_DELAY, swap);
}
