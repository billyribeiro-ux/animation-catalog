/**
 * Split doors. The outgoing page is split down the middle into two leaves, each
 * showing one half of the view through a full-width window. Both leaves slide
 * outward at the same time while the incoming view settles from a slight zoom
 * underneath, so the reveal feels like a stage curtain rather than a wipe.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.2; // seconds for the doors to part
const EASE = 'power1.inOut'; // even, theatrical glide
const UNDER_ZOOM = 1.07; // the incoming view starts zoomed in this far and settles to 1
const OVERSWING = 1.04; // doors travel past 100% so their soft shadow edge fully clears
// ---------------------------------------------------------------------------------------------

const left = document.querySelector('[data-door-left]');
const right = document.querySelector('[data-door-right]');
const under = document.querySelector('[data-under]');
const count = document.querySelector('[data-count]');

// The right leaf shows the right half of the same page: clone the original into its window.
right.querySelector('.door__inner').appendChild(document.querySelector('.page--a').cloneNode(true));

gsap.set(under, { scale: UNDER_ZOOM, transformOrigin: '50% 60%' });

const tl = gsap.timeline({ paused: true });
tl.to(left, { xPercent: -100 * OVERSWING, duration: DURATION, ease: EASE }, 0)
  .to(right, { xPercent: 100 * OVERSWING, duration: DURATION, ease: EASE }, 0)
  .to(under, { scale: 1, duration: DURATION, ease: 'power2.inOut' }, 0);

tl.eventCallback('onComplete', () => {
  count.textContent = '02';
});
tl.eventCallback('onReverseComplete', () => {
  count.textContent = '01';
});

const next = document.querySelector('.js-next');
const back = document.querySelector('.js-back');
next.addEventListener('click', () => {
  if (!tl.isActive() && tl.progress() < 1) tl.play();
});
back.addEventListener('click', () => {
  if (!tl.isActive() && tl.progress() > 0) tl.reverse();
});
