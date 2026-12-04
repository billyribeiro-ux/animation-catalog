/**
 * Footnote tooltip pop. Hovering an inline superscript citation pops a crisp floating
 * editorial card above it: a small rise with a back-ease overshoot, a hairline tether down to
 * the mark, and a gentle idle levitation for as long as the reader stays.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const POP = 0.8; // seconds for the card to pop in
const EASE = 'back.out(1.6)'; // the overshoot that makes it feel crisp
const FLOAT = 6; // px of idle levitation while open
const FLOAT_TIME = 1.4; // seconds for one float cycle
// ---------------------------------------------------------------------------------------------

document.querySelectorAll('.mark').forEach((mark) => {
  const card = mark.querySelector('.card');
  let floatTween = null;

  gsap.set(card, { autoAlpha: 0, y: 14, scale: 0.9, transformOrigin: '50% 100%' });

  const open = () => {
    if (floatTween) floatTween.kill();
    gsap.to(card, { autoAlpha: 1, y: 0, scale: 1, duration: POP, ease: EASE, overwrite: 'auto' });
    floatTween = gsap.to(card, {
      yPercent: -FLOAT,
      duration: FLOAT_TIME,
      ease: 'sine.inOut',
      yoyo: true,
      repeat: -1,
      delay: POP * 0.6,
    });
  };

  const close = () => {
    if (floatTween) {
      floatTween.kill();
      floatTween = null;
    }
    gsap.to(card, { autoAlpha: 0, y: 10, scale: 0.94, duration: 0.28, ease: 'power2.in', overwrite: 'auto' });
  };

  mark.addEventListener('mouseenter', open);
  mark.addEventListener('mouseleave', close);
  mark.addEventListener('focus', open);
  mark.addEventListener('blur', close);
});
