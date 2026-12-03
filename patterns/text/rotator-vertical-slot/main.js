/**
 * Vertical slot rotator. The words live in one tall column inside a clipped one-line
 * window; a repeating timeline walks the column up by one row at a time, exactly like a
 * flip counter. A clone of the first word rides at the bottom of the column so the final
 * step shows the same pixels as the start, making the loop seamless.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROLL = 0.8; // seconds one word takes to roll into place
const HOLD = 0.6; // seconds a word rests before the next roll
const EASE = 'power3.inOut'; // arrival curve of each roll
// ---------------------------------------------------------------------------------------------

const stack = document.querySelector('[data-stack]');

// Clone the first word so the last step lands on the same pixels the loop restarts on.
stack.appendChild(stack.firstElementChild.cloneNode(true));

const rows = stack.children.length;
const STEP = 100 / rows; // one row, as a percentage of the column's own height

const timeline = gsap.timeline({ repeat: -1 });
for (let i = 1; i < rows; i++) {
  timeline.to(
    stack,
    { yPercent: -STEP * i, duration: ROLL, ease: EASE },
    (i - 1) * (ROLL + HOLD)
  );
}

gsap.from('.kicker, .lede, .strip figure', {
  autoAlpha: 0,
  y: 24,
  duration: 0.8,
  ease: 'power2.out',
  stagger: 0.07,
  delay: 0.15,
});
