/**
 * Card flip: hovering the flashcard turns it over in 3D. One paused timeline per card rotates
 * the inner wrapper 180° on its Y axis (dipping in scale as it passes edge-on, so it feels
 * lifted). It plays forwards on enter and backwards, faster, on leave.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TURN = 0.8; // seconds to turn the card over
const DIP = 0.9; // scale at the halfway point, where the card is edge-on
const EASE = 'power3.inOut';
const BACK = 1.5; // timeScale for turning back
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const hoverable = window.matchMedia('(hover: hover)').matches;

gsap.utils.toArray('[data-flip]').forEach((card) => {
  const inner = card.querySelector('.flip__inner');
  const turn = gsap
    .timeline({ paused: true })
    .to(inner, { rotationY: 180, duration: TURN, ease: EASE })
    .to(inner, { scale: DIP, duration: TURN / 2, ease: 'power2.in' }, 0)
    .to(inner, { scale: 1, duration: TURN / 2, ease: 'power2.out' }, TURN / 2);

  const show = (flipped) => {
    card.classList.toggle('is-flipped', flipped);
    card.setAttribute('aria-pressed', String(flipped));
    if (reduced) turn.progress(flipped ? 1 : 0);
    else if (flipped) turn.timeScale(1).play();
    else turn.timeScale(BACK).reverse();
  };

  if (hoverable) {
    card.addEventListener('mouseenter', () => show(true));
    card.addEventListener('mouseleave', () => show(false));
  } else {
    card.addEventListener('click', () => show(!card.classList.contains('is-flipped')));
  }
  card.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      show(!card.classList.contains('is-flipped'));
    }
  });
});
