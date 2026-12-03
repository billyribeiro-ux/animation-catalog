/**
 * Page curtain drop and lift transition.
 * A full-viewport curtain drops from above to cover the page, pauses while the view swaps,
 * then lifts back upward to reveal the incoming view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DROP_DURATION = 0.85;
const HOLD_DURATION = 0.22;
const LIFT_DURATION = 0.85;
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const triggers = [...document.querySelectorAll('[data-transition]')];
const curtain = document.querySelector('[data-curtain]');
const curtainTitle = document.querySelector('[data-curtain-title]');
const titles = ['Act I · Velvet', 'Act II · Linen'];

let active = 0;
let busy = false;

gsap.set(curtain, { yPercent: -100 });

function transition() {
  if (busy) return;
  busy = true;
  const next = (active + 1) % views.length;
  curtainTitle.textContent = titles[next];

  gsap.set(curtain, { yPercent: -100 });

  const tl = gsap.timeline({
    onComplete: () => {
      busy = false;
    },
  });

  tl.to(curtain, {
    yPercent: 0,
    duration: DROP_DURATION,
    ease: EASE,
  })
    .add(() => {
      views[active].classList.remove('is-active');
      views[next].classList.add('is-active');
      active = next;
    })
    .to(curtain, {
      yPercent: -100,
      duration: LIFT_DURATION,
      delay: HOLD_DURATION,
      ease: EASE,
    });
}

triggers.forEach((btn) => btn.addEventListener('click', transition));
