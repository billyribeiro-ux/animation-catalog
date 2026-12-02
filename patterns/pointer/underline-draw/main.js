/**
 * Directional underline: on hover a link's underline is drawn in from the side the pointer
 * entered through (left, right, or out from the centre when it arrives over the middle third)
 * and on leave it withdraws toward the side the pointer exits by. While the link is hot a soft
 * glint travels along the line in the direction it was drawn. Keyboard focus draws from the left.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ENTER_DURATION = 0.5; // seconds to draw the line in
const ENTER_EASE = 'power4.out';
const LEAVE_DURATION = 0.4; // seconds to withdraw it
const LEAVE_EASE = 'power3.in';
const SHEEN_DURATION = 1.3; // seconds for a glint to cross the line
const SHEEN_PAUSE = 0.9; // seconds between glints
// ---------------------------------------------------------------------------------------------

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const FROM = { left: '0% 50%', right: '100% 50%', center: '50% 50%' };
// Withdrawn toward the opposite side, so the line follows the pointer out.
const TO = { left: '100% 50%', right: '0% 50%', center: '50% 50%' };
const time = (seconds) => (reducedMotion ? 0 : seconds);

document.querySelectorAll('.draw').forEach((link) => {
  const text = link.querySelector('.draw__text');
  const line = link.querySelector('.draw__line');
  const sheen = link.querySelector('.draw__sheen');
  let glint = null;
  let forward = true; // drawn left to right

  /** Which third of the link the pointer is over: where it came in, or where it is leaving. */
  const sideOf = (event) => {
    if (!event) return 'left';
    const box = text.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    return x < 1 / 3 ? 'left' : x > 2 / 3 ? 'right' : 'center';
  };

  const drawIn = (event) => {
    const side = sideOf(event);
    forward = side !== 'right';
    // A line still on its way out simply turns around; a fresh one starts from the entry side.
    if (Number(gsap.getProperty(line, 'scaleX')) < 0.02) gsap.set(line, { transformOrigin: FROM[side] });
    gsap.to(line, { scaleX: 1, duration: time(ENTER_DURATION), ease: ENTER_EASE, overwrite: 'auto' });
    glint?.kill();
    const width = text.offsetWidth;
    gsap.set(sheen, { x: forward ? -sheen.offsetWidth : width });
    glint = gsap.fromTo(
      sheen,
      { x: forward ? -sheen.offsetWidth : width },
      {
        x: forward ? width : -sheen.offsetWidth,
        duration: time(SHEEN_DURATION),
        ease: 'power1.inOut',
        repeat: -1,
        repeatDelay: SHEEN_PAUSE,
        onStart: () => gsap.set(sheen, { opacity: 0.85 }),
      },
    );
  };

  const drawOut = (event) => {
    const side = sideOf(event);
    if (Number(gsap.getProperty(line, 'scaleX')) > 0.98) gsap.set(line, { transformOrigin: TO[side] });
    gsap.to(line, { scaleX: 0, duration: time(LEAVE_DURATION), ease: LEAVE_EASE, overwrite: 'auto' });
    glint?.kill();
    glint = null;
    gsap.set(sheen, { opacity: 0 });
  };

  link.addEventListener('pointerenter', (event) => event.pointerType === 'mouse' && drawIn(event));
  link.addEventListener('pointerleave', (event) => event.pointerType === 'mouse' && drawOut(event));
  link.addEventListener('focus', () => link.matches(':focus-visible') && drawIn(null));
  link.addEventListener('blur', () => drawOut(null));
});
