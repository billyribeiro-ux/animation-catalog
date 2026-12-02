/**
 * Card lift. A hovered card rises a few pixels while its shadow grows from a thin contact
 * line into a wide, soft one; the picture zooms slightly and the action pill floats up into
 * its corner. One paused timeline per card plays on entry and reverses on exit, so the card
 * always settles back along the path it came.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LIFT = -10; // px the card rises
const SCALE = 1.015; // slight growth as it rises
const RAISE = 0.45; // seconds to rise
const LOWER = 0.6; // seconds to settle back down
const EASE = 'power3.out';
const ZOOM = 1.06; // picture scale while hovered
const ZOOM_TIME = 0.9; // seconds the zoom takes; slower than the lift so it keeps settling
// Same three shadows as the stylesheet, deeper. Colours first so the strings line up.
const SHADOW =
  'rgba(23,18,10,0.32) 0 36px 56px -24px, rgba(23,18,10,0.14) 0 12px 20px -12px, rgba(23,18,10,0.04) 0 0 0 1px';
// ---------------------------------------------------------------------------------------------

const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll('[data-card]').forEach((card) => {
  const picture = card.querySelector('img');
  const action = card.querySelector('[data-action]');

  if (calm) {
    gsap.set(action, { opacity: 1, y: 0 });
    return;
  }

  const hover = gsap
    .timeline({ paused: true, defaults: { duration: RAISE, ease: EASE } })
    .to(card, { y: LIFT, scale: SCALE, boxShadow: SHADOW }, 0)
    .to(picture, { scale: ZOOM, duration: ZOOM_TIME }, 0)
    .to(action, { y: 0, opacity: 1, duration: RAISE * 0.8 }, 0.04);

  const enter = () => hover.timeScale(1).play();
  const leave = () => hover.timeScale(RAISE / LOWER).reverse();

  card.addEventListener('pointerenter', enter);
  card.addEventListener('pointerleave', leave);
  card.addEventListener('focusin', enter);
  card.addEventListener('focusout', leave);
});
