/**
 * List unstack. A pinned index starts as a deck: every row sits on the same spot, tilted a
 * little like a hand of cards. Scroll deals them into a list one row at a time from the top
 * of the deck, each travelling from the centre of the deck to its own place in the column.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the dealing lags behind the scroll
const PIN_LENGTH = 2; // viewports of scroll the index stays pinned
const HOLD = 0.1; // share of the pin the deck rests before the first row leaves
const DEAL = 0.3; // share of the pin one row takes to reach its place
const STAGGER = 0.09; // share of the pin between one row leaving and the next
const STACK_STEP = 7; // px each row peeks out above the row below it in the deck
const STACK_TILT = 1.8; // degrees between neighbouring rows in the deck
const STACK_SCALE = 0.94; // scale of the rows while they are stacked
// ---------------------------------------------------------------------------------------------

const scene = document.querySelector('[data-scene]');
const list = scene.querySelector('[data-list]');
const rows = [...list.querySelectorAll('.row')];
const hint = scene.querySelector('[data-hint]');

// How far a row must travel from its place in the list down to the centre of the deck.
const toDeck = (row) => {
  const listBounds = list.getBoundingClientRect();
  const rowBounds = row.getBoundingClientRect();
  return listBounds.top + listBounds.height / 2 - (rowBounds.top + rowBounds.height / 2);
};

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: scene,
    start: 'top top',
    end: () => `+=${window.innerHeight * PIN_LENGTH}`,
    pin: true,
    scrub: SCRUB,
    anticipatePin: 1,
    invalidateOnRefresh: true,
  },
});

// Rows leave from the top of the deck, so the last row in the list is dealt first.
timeline.fromTo(
  rows,
  {
    y: (index, row) => toDeck(row) - index * STACK_STEP,
    rotation: (index) => (index - (rows.length - 1) / 2) * STACK_TILT,
    scale: STACK_SCALE,
  },
  { y: 0, rotation: 0, scale: 1, duration: DEAL, ease: 'power2.inOut', stagger: { each: STAGGER, from: 'end' } },
  HOLD,
);

const dealt = HOLD + STAGGER * (rows.length - 1) + DEAL; // when the last row lands
timeline.to(hint, { autoAlpha: 0, duration: 0.08 }, dealt);
timeline.set({}, {}, 1); // pads the timeline so it spans exactly 0 to 1

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  timeline.scrollTrigger.kill();
  timeline.progress(1);
}
