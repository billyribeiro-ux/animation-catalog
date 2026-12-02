/**
 * Color sweep: the text exists twice, stacked: a base copy and a tinted copy clipped to
 * nothing. Hovering opens the clip from left to right with a slanted edge, so the new colour
 * sweeps across the letters. Leaving sweeps it out the other side.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.3; // seconds for the colour to cross the text
const EASE = 'power2.inOut';
const LEAN = 15; // percent the sweeping edge leans: the bottom leads the top
const REACH = 135; // percent of the width the clip travels; past 100 leaves nothing behind
const HIDDEN_LEFT = 'polygon(-20% 0, -20% 0, -35% 100%, -35% 100%)';
const SHOWN = `polygon(-20% 0, ${REACH}% 0, ${REACH - LEAN}% 100%, -35% 100%)`;
const HIDDEN_RIGHT = `polygon(${REACH}% 0, ${REACH}% 0, ${REACH - LEAN}% 100%, ${REACH - LEAN}% 100%)`;
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll('.sweep').forEach((element) => {
  const tint = element.querySelector('.tint');
  if (reduced) {
    element.addEventListener('mouseenter', () => gsap.set(tint, { clipPath: SHOWN }));
    element.addEventListener('mouseleave', () => gsap.set(tint, { clipPath: HIDDEN_LEFT }));
    return;
  }
  const enter = () => gsap.to(tint, { clipPath: SHOWN, duration: DURATION, ease: EASE, overwrite: true });
  const leave = () =>
    gsap.to(tint, {
      clipPath: HIDDEN_RIGHT,
      duration: DURATION,
      ease: EASE,
      overwrite: true,
      onComplete: () => gsap.set(tint, { clipPath: HIDDEN_LEFT }),
    });
  element.addEventListener('mouseenter', enter);
  element.addEventListener('mouseleave', leave);
  element.addEventListener('focus', enter);
  element.addEventListener('blur', leave);
});
