/**
 * iOS push parallax. The incoming view slides the full width in from the right while
 * the outgoing view only parallax-drifts 30 percent of the way left and dims slightly,
 * so the stack reads as depth rather than a swap. A gradient on the incoming view's
 * left edge casts the classic moving shadow onto the page underneath.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.9; // seconds for the push to settle
const EASE = 'power2.inOut'; // the platform-standard eased push
const PARALLAX = -30; // percent of its own width the outgoing view drifts left
const DIM = 0.35; // opacity of the dimming veil on the outgoing view
// ---------------------------------------------------------------------------------------------

const outgoing = document.querySelector('[data-outgoing]');
const incoming = document.querySelector('[data-incoming]');
const dim = document.querySelector('[data-dim]');
const count = document.querySelector('[data-count]');

const tl = gsap.timeline({ paused: true });
tl.fromTo(
  incoming,
  { xPercent: 100 },
  { xPercent: 0, duration: DURATION, ease: EASE },
  0
)
  .fromTo(outgoing, { xPercent: 0 }, { xPercent: PARALLAX, duration: DURATION, ease: EASE }, 0)
  .fromTo(dim, { opacity: 0 }, { opacity: DIM, duration: DURATION, ease: EASE }, 0);

tl.eventCallback('onComplete', () => {
  count.textContent = 'Day 4';
});
tl.eventCallback('onReverseComplete', () => {
  count.textContent = '1 of 3';
});

const next = document.querySelector('.js-next');
const back = document.querySelector('.js-back');
next.addEventListener('click', () => {
  if (!tl.isActive() && tl.progress() < 1) tl.play();
});
back.addEventListener('click', () => {
  if (!tl.isActive() && tl.progress() > 0) tl.reverse();
});
