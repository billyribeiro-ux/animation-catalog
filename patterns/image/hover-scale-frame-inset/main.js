/**
 * Hover tightens a gallery mat: the frame's inset shrinks smoothly while the print inside
 * zooms forward and the cast shadow deepens. One paused timeline plays on enter and
 * reverses, faster, on leave.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MAT = 52; // resting mat inset, px
const MAT_HOVER = 14; // mat inset while hovered, px
const ZOOM = 1.14; // print zoom at full hover
const DURATION = 2.4; // seconds for the full press-in
const LEAVE_SPEED = 2.3; // how much faster the release runs
// ---------------------------------------------------------------------------------------------

const frame = document.querySelector('.frame');
const img = frame.querySelector('img');

const press = gsap.timeline({ paused: true, defaults: { ease: 'power3.inOut' } });
press
  .to(frame, { '--mat': `${MAT_HOVER}px`, duration: DURATION }, 0)
  .to(img, { scale: ZOOM, duration: DURATION * 1.08 }, 0)
  .to(frame, {
    boxShadow: '0 46px 110px rgba(43, 36, 25, 0.55), 0 14px 32px rgba(43, 36, 25, 0.36)',
    duration: DURATION,
  }, 0);

frame.addEventListener('pointerenter', () => press.timeScale(1).play());
frame.addEventListener('pointerleave', () => press.timeScale(LEAVE_SPEED).reverse());
