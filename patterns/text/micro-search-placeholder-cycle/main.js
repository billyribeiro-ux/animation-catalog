/**
 * Search placeholder cycle. Suggested queries live in a stacked reel behind a one-line clip
 * window inside the field; every cycle the reel rolls one line so the next suggestion
 * slides in where a static placeholder would sit. The first suggestion is duplicated at
 * the end of the stack so the wrap-around lands on an identical frame before the reel
 * snaps back invisibly. Focusing or typing in the field fades the roller out; blurring an
 * empty field brings it back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TRANSITION = 0.65;  // seconds each roll takes
const HOLD = 1.3;         // seconds a suggestion rests before the next roll
const FIRST_DELAY = 0.5;  // seconds of rest before the very first roll
const LINE = 24;          // px height of one suggestion line
// ---------------------------------------------------------------------------------------------

const field = document.querySelector('[data-field]');
const input = field.querySelector('input');
const ghost = document.querySelector('[data-ghost]');
const reel = document.querySelector('[data-reel]');

reel.appendChild(reel.children[0].cloneNode(true));
const count = reel.children.length - 1;

let index = 0;
function step() {
  index = (index + 1) % (count + 1);
  gsap
    .timeline({
      onComplete() {
        if (index === count) {
          gsap.set(reel, { y: 0 });
          index = 0;
        }
        gsap.delayedCall(HOLD, step);
      },
    })
    .to(reel, { y: -index * LINE, duration: TRANSITION, ease: 'power3.inOut' }, 0);
}
gsap.delayedCall(FIRST_DELAY, step);

const hide = () => gsap.to(ghost, { autoAlpha: 0, duration: 0.22, overwrite: true });
const show = () => {
  if (!input.value) gsap.to(ghost, { autoAlpha: 1, duration: 0.22, overwrite: true });
};
input.addEventListener('focus', hide);
input.addEventListener('input', hide);
input.addEventListener('blur', show);
