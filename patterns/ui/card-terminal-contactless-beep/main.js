/**
 * Contactless card terminal. A GSAP timeline plays the whole transaction from one tap: the
 * card slides onto the reader, four arc waves pulse and the LED ring floods while it rides,
 * then a checkmark blooms on screen and the receipt feeds out in stepped, chattering jumps.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CARD_FROM = 340; // px to the right of the reader where the tap card starts
const TAP_IN = 0.3; // seconds the card takes to arrive on the reader
const HOLD = 0.75; // seconds the card rides the reader
const CHECK_AT = 1.36; // seconds after the tap when the checkmark blooms
const FEED_AT = 1.38; // seconds after the tap when the printer starts
const FEED_TIME = 0.85; // seconds the receipt takes to feed out
const FEED_STEPS = 9; // stepped feeds — the printer chatter
const AMOUNT = '£24.50';
// ---------------------------------------------------------------------------------------------

const term = document.querySelector('[data-term]');
const zone = document.querySelector('.tap-zone');
const card = document.querySelector('[data-card]');
const check = document.querySelector('[data-check]');
const flash = document.querySelector('[data-flash]');
const clip = document.querySelector('[data-clip]');
const paper = document.querySelector('[data-receipt]');

document.querySelectorAll('[data-amount]').forEach((el) => {
  el.textContent = AMOUNT;
});

const feed = { p: 0 };
const applyFeed = () => {
  clip.style.height = `${(feed.p * paper.offsetHeight).toFixed(1)}px`;
};

// Park the card off to the right and hide the result marks; the click brings them in.
gsap.set(card, { xPercent: -50, yPercent: -50, x: CARD_FROM, rotation: -10, autoAlpha: 0 });
gsap.set(check, { scale: 0.2, autoAlpha: 0 });
gsap.set(flash, { autoAlpha: 0 });
applyFeed();
document.fonts.ready.then(applyFeed);

const tl = gsap.timeline({ paused: true });
tl.set(card, { autoAlpha: 1 }, 0.01)
  .to(card, { x: 0, rotation: 0, duration: TAP_IN, ease: 'power3.out' }, 0.02)
  .call(() => term.classList.add('is-reading'), null, 0.02 + TAP_IN)
  .to(card, { y: 3, duration: 0.13, yoyo: true, repeat: 3, ease: 'sine.inOut' }, 0.02 + TAP_IN)
  .to(card, { x: CARD_FROM, rotation: 9, autoAlpha: 0, duration: 0.26, ease: 'power2.in' }, 0.02 + TAP_IN + HOLD)
  .call(
    () => {
      term.classList.remove('is-reading');
      term.classList.add('is-approved');
    },
    null,
    0.02 + TAP_IN + HOLD + 0.27
  )
  .fromTo(check, { scale: 0.2, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.36, ease: 'back.out(2.2)' }, CHECK_AT)
  .fromTo(flash, { scale: 0.4, autoAlpha: 0.85 }, { scale: 1.8, autoAlpha: 0, duration: 0.5, ease: 'power2.out' }, CHECK_AT)
  .to(feed, { p: 1, duration: FEED_TIME, ease: `steps(${FEED_STEPS})`, onUpdate: applyFeed }, FEED_AT);

zone.addEventListener('click', () => {
  if (tl.isActive()) return;
  term.classList.remove('is-approved');
  gsap.set(check, { scale: 0.2, autoAlpha: 0 });
  gsap.set(flash, { autoAlpha: 0 });
  feed.p = 0;
  applyFeed();
  tl.restart();
});
