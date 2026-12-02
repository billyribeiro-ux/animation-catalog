/**
 * Side drawer. One paused timeline holds the entrance: the scrim fades up while the panel
 * slides in from the right edge; once the panel is most of the way in, the line items slide
 * in from the right a beat apart and the totals rise under them. Closing plays the same
 * timeline backwards, faster.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE = 0.7; // seconds for the panel to slide in from the right edge
const ITEMS_START = 0.2; // seconds after opening that the first line item begins
const ITEM = 0.6; // seconds for one line item to arrive
const STAGGER = 0.08; // seconds between line items
const OFFSET = 56; // px each line item starts to the right of its place
const FOOT_DELAY = 0.14; // seconds after the last line item starts that the totals rise
const EASE = 'expo.out'; // arrival curve of the panel
const CLOSE_SPEED = 1.6; // timeScale of the reversed timeline
// ---------------------------------------------------------------------------------------------

const root = document.documentElement;
const scrim = document.querySelector('[data-scrim]');
const drawer = document.querySelector('[data-drawer]');
const openButton = document.querySelector('[data-open]');
const closeButton = document.querySelector('[data-close]');
const page = document.querySelector('[data-page]');
const items = gsap.utils.toArray('[data-item]');
const foot = drawer.querySelector('[data-foot]');

// Under reduced motion every move takes no time, so the drawer still opens and closes.
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const seconds = (value) => (reduced ? 0 : value);

let isOpen = false;

const timeline = gsap.timeline({
  paused: true,
  onComplete: () => closeButton.focus({ preventScroll: true }),
  onReverseComplete: () => {
    timeline.timeScale(1);
    root.style.overflow = '';
    page.inert = false;
    openButton.focus({ preventScroll: true });
  },
});

timeline
  .set([scrim, drawer], { visibility: 'visible' }, 0)
  .to(scrim, { opacity: 1, duration: seconds(SLIDE * 0.7), ease: 'power2.out' }, 0)
  .fromTo(drawer, { xPercent: 100 }, { xPercent: 0, duration: seconds(SLIDE), ease: EASE }, 0)
  .fromTo(
    items,
    { x: OFFSET, autoAlpha: 0 },
    { x: 0, autoAlpha: 1, duration: seconds(ITEM), ease: 'power3.out', stagger: seconds(STAGGER) },
    seconds(ITEMS_START),
  )
  .fromTo(
    foot,
    { y: 28, autoAlpha: 0 },
    { y: 0, autoAlpha: 1, duration: seconds(0.55), ease: 'power3.out' },
    seconds(ITEMS_START + STAGGER * (items.length - 1) + ITEM * 0.5 + FOOT_DELAY),
  );

function open() {
  if (isOpen) return;
  isOpen = true;
  root.style.overflow = 'hidden';
  page.inert = true;
  openButton.setAttribute('aria-expanded', 'true');
  timeline.timeScale(1).play();
}

function close() {
  if (!isOpen) return;
  isOpen = false;
  openButton.setAttribute('aria-expanded', 'false');
  timeline.timeScale(CLOSE_SPEED).reverse();
}

openButton.addEventListener('click', open);
closeButton.addEventListener('click', close);
scrim.addEventListener('click', close);
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') close();
});
