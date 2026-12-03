/**
 * Tooltip fade + scale. A question-mark trigger waits a short beat once the pointer rests on
 * it, then its note fades and scales up from the trigger's edge with a back-eased settle.
 * While open it floats almost imperceptibly so it never reads as a static sticker, and it
 * retreats quickly when the pointer leaves.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DELAY = 0.18; // seconds the pointer must rest before the tooltip starts
const DURATION = 0.9; // seconds for the fade and scale
const HIDE_DURATION = 0.3; // seconds for the retreat
const SCALE_FROM = 0.9; // scale the tooltip starts from
const RISE = 10; // px the tooltip drifts up while appearing
const FLOAT = 3; // px of idle float while the tooltip is open
const EASE = 'back.out(1.5)';
// ---------------------------------------------------------------------------------------------

document.querySelectorAll('[data-tip]').forEach((button) => {
  const tip = button.parentElement.querySelector('.tooltip');
  if (!tip) return;
  let open = false;

  gsap.set(tip, { autoAlpha: 0, scale: SCALE_FROM, y: RISE, transformOrigin: '50% 115%' });

  const show = () => {
    if (open) return;
    open = true;
    gsap.killTweensOf(tip);
    gsap.to(tip, { autoAlpha: 1, scale: 1, y: 0, duration: DURATION, delay: DELAY, ease: EASE, overwrite: true });
    gsap.to(tip, { y: -FLOAT, duration: 1.6, delay: DELAY + DURATION, ease: 'sine.inOut', yoyo: true, repeat: -1 });
  };

  const hide = () => {
    if (!open) return;
    open = false;
    gsap.killTweensOf(tip);
    gsap.to(tip, { autoAlpha: 0, scale: SCALE_FROM, y: RISE, duration: HIDE_DURATION, ease: 'power2.in', overwrite: true });
  };

  button.addEventListener('mouseenter', show);
  button.addEventListener('focus', show);
  button.addEventListener('mouseleave', hide);
  button.addEventListener('blur', hide);
});
