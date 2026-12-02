/**
 * Hero CTA pulsing for attention with dual expanding rings, surface breath, and sheen sweep.
 *
 * Two offset silhouette rings radiate from behind the primary button while a rhythmic scale beat,
 * diagonal light streak, and trailing arrow nudge draw the eye without feeling jittery.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CYCLE = 2.1; // seconds per full attention-pulse cycle
const RING_SCALE_X = 1.38; // horizontal expansion multiplier for the pulsing rings
const RING_SCALE_Y = 1.92; // vertical expansion multiplier for the pulsing rings
const BUTTON_BREATH = 1.045; // peak scale of the CTA during each beat
const ARROW_NUDGE = 6; // px horizontal travel of the trailing arrow
// ---------------------------------------------------------------------------------------------

const wrap = document.querySelector('[data-cta-wrap]');
const button = document.querySelector('[data-cta]');
const rings = gsap.utils.toArray('[data-ring]');
const sheen = document.querySelector('[data-sheen]');
const arrow = document.querySelector('[data-arrow]');

const idleAnimations = [];

rings.forEach((ring, index) => {
  const tl = gsap.timeline({ repeat: -1 });
  tl.fromTo(
    ring,
    { scaleX: 1, scaleY: 1, opacity: 0.85 },
    { scaleX: RING_SCALE_X, scaleY: RING_SCALE_Y, opacity: 0, duration: CYCLE, ease: 'power2.out' },
    0,
  );
  tl.progress(index * 0.5);
  idleAnimations.push(tl);
});

const beat = gsap.timeline({ repeat: -1 });
beat
  .to(
    button,
    {
      scale: BUTTON_BREATH,
      boxShadow: '0 18px 54px rgba(249, 115, 22, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.65)',
      duration: CYCLE * 0.36,
      ease: 'sine.inOut',
    },
    0,
  )
  .to(
    button,
    {
      scale: 1,
      boxShadow: '0 12px 34px rgba(249, 115, 22, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.4)',
      duration: CYCLE * 0.64,
      ease: 'sine.inOut',
    },
    CYCLE * 0.36,
  )
  .fromTo(
    sheen,
    { xPercent: -170 },
    { xPercent: 420, duration: CYCLE * 0.68, ease: 'power2.inOut' },
    0.08,
  )
  .to(arrow, { x: ARROW_NUDGE, duration: CYCLE * 0.28, ease: 'power2.out' }, 0.1)
  .to(arrow, { x: 0, duration: CYCLE * 0.42, ease: 'power2.inOut' }, CYCLE * 0.38);

idleAnimations.push(beat);

wrap.addEventListener('pointerenter', () => {
  idleAnimations.forEach((anim) => anim.pause());
  gsap.to(button, {
    scale: 1.05,
    boxShadow: '0 20px 56px rgba(249, 115, 22, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.65)',
    duration: 0.25,
    ease: 'power2.out',
  });
  gsap.to(arrow, { x: ARROW_NUDGE, duration: 0.25, ease: 'power2.out' });
});

wrap.addEventListener('pointerleave', () => {
  gsap.to(button, { scale: 1, duration: 0.25, ease: 'power2.out' });
  gsap.to(arrow, { x: 0, duration: 0.25, ease: 'power2.out' });
  idleAnimations.forEach((anim) => anim.play());
});

button.addEventListener('click', () => {
  gsap.fromTo(button, { scale: 0.96 }, { scale: 1.04, duration: 0.35, ease: 'back.out(2.2)' });
});
