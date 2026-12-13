/**
 * Gilt frame drop hang. On click the outgoing page's copy steps aside, a large gilt frame
 * drops from above the picture rail on two wires, swings like a pendulum and settles flat
 * on the wall; the incoming canvas opens inside the moulding and a museum label takes over
 * the copy column, so the settled page is the picture hung in gold.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FALL_AT = 0.1; // timeline second the frame starts falling
const FALL_DUR = 0.62; // seconds of the fall
const SWING_AT = 0.72; // timeline second the pendulum swing begins
const ART_AT = 1.02; // timeline second the canvas starts opening inside the mat
// -----------------------------------------------------------------------------------------------

const hang = document.querySelector('[data-hang]');
const wires = [...document.querySelectorAll('[data-wire]')];
const art = document.querySelector('[data-art]');
const img = document.querySelector('[data-img]');
const plaque = document.querySelector('[data-plaque]');
const copy = document.querySelector('[data-copy]');
const label = document.querySelector('[data-label]');
const outline = document.querySelector('[data-outline]');
const shadow = document.querySelector('[data-shadow]');

const box = hang.getBoundingClientRect();
const parkY = -(box.top + box.height + 90);

gsap.set(hang, { y: parkY });
gsap.set(wires, { autoAlpha: 0 });
gsap.set(art, { clipPath: 'inset(0% 50% 0% 50%)' });
gsap.set(img, { scale: 1.12 });
gsap.set(plaque, { autoAlpha: 0 });
gsap.set(label, { autoAlpha: 0, y: 20 });
gsap.set(shadow, { autoAlpha: 0, scale: 0.9 });

const tl = gsap.timeline({ paused: true });
tl
  // the old copy steps down and away; the wires take the load
  .to(copy, { autoAlpha: 0, y: 26, duration: 0.32, ease: 'power2.in' }, 0)
  .to(outline, { autoAlpha: 0, duration: 0.3 }, 0.2)
  .set(wires, { autoAlpha: 1 }, 0.08)
  // the frame falls, then swings level on its wires
  .to(hang, { y: 0, duration: FALL_DUR, ease: 'power2.in' }, FALL_AT)
  .to(hang, { rotation: -9, duration: 0.3, ease: 'sine.out' }, SWING_AT)
  .to(hang, { rotation: 6.5, duration: 0.3, ease: 'sine.inOut' }, SWING_AT + 0.3)
  .to(hang, { rotation: -3.5, duration: 0.28, ease: 'sine.inOut' }, SWING_AT + 0.6)
  .to(hang, { rotation: 1.5, duration: 0.22, ease: 'sine.inOut' }, SWING_AT + 0.88)
  .to(hang, { rotation: 0, duration: 0.18, ease: 'sine.inOut' }, SWING_AT + 1.1)
  // the canvas opens inside the moulding while the frame settles
  .to(art, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.4, ease: 'power3.out' }, ART_AT)
  .to(img, { scale: 1, duration: 0.55, ease: 'power3.out' }, ART_AT)
  .to(shadow, { autoAlpha: 1, scale: 1, duration: 0.5, ease: 'power2.out' }, SWING_AT + 0.2)
  // plaque and wall label arrive; the wires are unhooked
  .to(plaque, { autoAlpha: 1, duration: 0.24 }, ART_AT + 0.42)
  .to(label, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' }, ART_AT + 0.38)
  .to(wires, { autoAlpha: 0, duration: 0.24 }, ART_AT + 0.68);

document.querySelector('.trigger').addEventListener('click', () => {
  if (!tl.isActive()) tl.play(0);
});
document.querySelector('.return').addEventListener('click', () => {
  if (!tl.isActive() && tl.progress() > 0.99) tl.reverse();
});
window.addEventListener('resize', () => {
  if (!tl.isActive() && tl.progress() === 0) {
    const next = hang.getBoundingClientRect();
    gsap.set(hang, { y: -(next.top + next.height + 90) });
  }
});
