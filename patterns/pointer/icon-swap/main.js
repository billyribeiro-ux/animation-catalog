/**
 * Icon swap. On hover (and keyboard focus) the icon in a button slides up out of a clip that
 * fits it exactly while a second icon slides in from below, so the button changes its picture
 * without changing size. The button's own hover colour changes underneath with a CSS transition.
 * On leave the pair slides back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWAP = { duration: 0.45, ease: 'power3.out' }; // one slide of the icon pair
const TRAVEL = 115; // percent of the icon's height each icon travels
const RETURN = 1.5; // speed of the slide back on leave
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll('[data-icon]').forEach((button) => {
  const [first, second] = button.querySelectorAll('.icon-btn__clip svg');
  const swap = gsap
    .timeline({ paused: true })
    .to(first, { yPercent: -TRAVEL, ...SWAP }, 0)
    .fromTo(second, { yPercent: TRAVEL }, { yPercent: 0, ...SWAP }, 0);

  const play = () => swap.timeScale(reduced ? 40 : 1).play();
  const back = () => swap.timeScale(reduced ? 40 : RETURN).reverse();
  button.addEventListener('pointerenter', (event) => event.pointerType === 'mouse' && play());
  button.addEventListener('pointerleave', (event) => event.pointerType === 'mouse' && back());
  button.addEventListener('focus', () => button.matches(':focus-visible') && play());
  button.addEventListener('blur', back);
});
