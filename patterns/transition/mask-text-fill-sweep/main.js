/**
 * Mask text fill sweep transition.
 *
 * A dark transition curtain fades in with oversized display lettering acting as a mask: a vivid
 * gradient fill sweeps across the letterforms via clip-path and background-clip: text while the
 * underlying view swaps, then the lettering scales out to reveal the new view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ENTER_DURATION = 0.35; // seconds for the transition curtain to appear
const SWEEP_DURATION = 1.15; // seconds for the color sweep to fill through the masked text
const EXIT_DURATION = 0.55; // seconds for the curtain and text to clear
const WORDS = ['KINETIC', 'CHROME']; // masked display word for each destination view
// ---------------------------------------------------------------------------------------------

const views = gsap.utils.toArray('[data-view]');
const overlay = document.querySelector('[data-overlay]');
const wordWrap = document.querySelector('[data-word-wrap]');
const wordGhost = document.querySelector('[data-word-ghost]');
const wordFill = document.querySelector('[data-word-fill]');
const trigger = document.querySelector('[data-trigger]');

let current = 0;
let busy = false;

function runTransition() {
  if (busy) return;
  busy = true;
  const next = (current + 1) % views.length;
  const label = WORDS[next];

  wordGhost.textContent = label;
  wordFill.textContent = label;

  gsap.set(overlay, { autoAlpha: 0 });
  gsap.set(wordWrap, { scale: 0.94, opacity: 1 });
  gsap.set(wordFill, { clipPath: 'inset(0% 100% 0% 0%)' });

  const tl = gsap.timeline({
    onComplete() {
      current = next;
      busy = false;
    },
  });

  tl.to(overlay, {
    autoAlpha: 1,
    duration: ENTER_DURATION,
    ease: 'power2.out',
  })
    .to(
      wordFill,
      {
        clipPath: 'inset(0% 0% 0% 0%)',
        duration: SWEEP_DURATION,
        ease: 'power2.inOut',
      },
      ENTER_DURATION * 0.7
    )
    .call(
      () => {
        views[current].classList.remove('is-active');
        views[next].classList.add('is-active');
        trigger.classList.toggle('is-dark', next === 1);
      },
      null,
      ENTER_DURATION + SWEEP_DURATION * 0.55
    )
    .to(
      wordWrap,
      {
        scale: 1.14,
        opacity: 0,
        duration: EXIT_DURATION,
        ease: 'power3.in',
      },
      ENTER_DURATION + SWEEP_DURATION * 0.95
    )
    .to(
      overlay,
      {
        autoAlpha: 0,
        duration: EXIT_DURATION,
        ease: 'power2.inOut',
      },
      ENTER_DURATION + SWEEP_DURATION
    );
}

trigger.addEventListener('click', runTransition);
