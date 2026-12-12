/**
 * Die-cut window lift. On click a brass rule stamps the die line into the cover sheet, the
 * cut window swings open on its right hinge like a flap (revealing the incoming page
 * through the aperture), and then the perforated cover falls away, leaving the new page.
 * The way back runs the same press in reverse.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STAMP_AT = 0.06; // seconds after the click when the brass rule stamps down
const STAMP_T = 0.3; // seconds the stamp takes
const SWING_AT = 0.55; // seconds after the click when the flap starts to swing
const SWING_T = 1.23; // seconds the flap takes to swing open
const SWING_DEG = 106; // final flap angle around its right hinge
const FALL_AT = 1.76; // seconds after the click when the cover falls away
const FALL_T = 0.22; // seconds the fall takes
const PERSPECTIVE = 1600; // perspective depth in pixels for the flap swing
// ---------------------------------------------------------------------------------------------

const cover = document.querySelector('[data-cover]');
const flap = document.querySelector('[data-flap]');
const rule = document.querySelector('[data-rule]');
const shadow = document.querySelector('[data-shadow]');

cover.style.perspective = `${PERSPECTIVE}px`;

gsap.set(rule, { autoAlpha: 0, scale: 1.12 });
gsap.set(shadow, { autoAlpha: 0 });

const tl = gsap.timeline({ paused: true });

tl
  // The die stamps: the brass rule snaps down onto the stock.
  .to(rule, { autoAlpha: 1, scale: 1, duration: STAMP_T, ease: 'power4.in' }, STAMP_AT)
  .fromTo(rule, { filter: 'brightness(2.1)' }, { filter: 'brightness(1)', duration: 0.34, ease: 'power2.out' }, STAMP_AT + 0.06)
  // The press kisses the cut piece before it lifts.
  .to(flap, { scale: 0.986, duration: 0.1, ease: 'power2.in' }, 0.26)
  .to(flap, { scale: 1, duration: 0.18, ease: 'power2.out' }, 0.36)
  // The flap's shadow falls into the aperture as it starts to lift.
  .to(shadow, { autoAlpha: 1, duration: 0.3, ease: 'power1.in' }, 0.5)
  // The window swings open on its hinge, showing the incoming page.
  .to(flap, { rotationY: SWING_DEG, duration: SWING_T, ease: 'power2.inOut' }, SWING_AT)
  .to(shadow, { autoAlpha: 0, duration: 0.75, ease: 'power1.out' }, SWING_AT + 0.11)
  // The perforated cover falls away and the new page stands alone.
  .to(cover, { yPercent: 118, rotation: 3.5, duration: FALL_T, ease: 'power2.in' }, FALL_AT);

document.querySelector('[data-go]').addEventListener('click', () => {
  tl.play();
});
document.querySelector('[data-back]').addEventListener('click', () => {
  tl.reverse();
});
