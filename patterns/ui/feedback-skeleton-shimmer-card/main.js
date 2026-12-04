/**
 * Skeleton shimmer for an editorial feed. Every article card starts as a skeleton that
 * pulses and sweeps a diagonal light band; one by one the cards resolve into their real
 * content, then the feed "refreshes", the skeletons return and the loop starts over.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LOAD_TIMES = [1.5, 2.5, 3.5, 4.5]; // seconds into the loop when each card resolves
const RESET_AT = 7.0;                    // seconds into the loop when the feed refreshes
const CYCLE = 8.4;                       // seconds of one full loop
// ---------------------------------------------------------------------------------------------

const cards = [...document.querySelectorAll('[data-card]')];
const sync = document.querySelector('[data-sync]');

const skeletons = cards.map((card) => card.querySelector('[data-skel]'));
const reals = cards.map((card) => card.querySelector('[data-real]'));

const tl = gsap.timeline({ repeat: -1 });

cards.forEach((card, index) => {
  tl.to(skeletons[index], { autoAlpha: 0, duration: 0.45, ease: 'power1.out' }, LOAD_TIMES[index]);
  tl.fromTo(
    reals[index],
    { autoAlpha: 0, yPercent: 7 },
    { autoAlpha: 1, yPercent: 0, duration: 0.6, ease: 'power2.out' },
    LOAD_TIMES[index] + 0.12
  );
});

tl.call(() => {
  sync.textContent = 'Updated just now';
}, null, 5.6);

tl.to(reals, { autoAlpha: 0, yPercent: -5, duration: 0.3, ease: 'power1.in' }, RESET_AT);
tl.set(skeletons, { autoAlpha: 1 }, RESET_AT + 0.32);
tl.call(() => {
  sync.textContent = 'Fetching new stories…';
}, null, RESET_AT + 0.34);
