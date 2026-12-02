/**
 * Mega menu: hovering a shop navigation link wipes a full-width panel down from under the
 * header, dims the page behind it and staggers its columns into view. Leaving closes it on a
 * short delay, so the pointer can travel from the link into the panel.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WIPE = 0.7; // seconds for the panel to wipe down from under the header
const WIPE_EASE = 'power3.out'; // curve of the wipe
const SCRIM = 0.5; // seconds for the page behind to dim
const ITEM_START = 0.14; // seconds before the first column begins
const ITEM_DURATION = 0.45; // seconds for one column to arrive
const ITEM_STAGGER = 0.04; // seconds between successive columns
const ITEM_RISE = 18; // px each column starts below its resting place
const IMAGE_SCALE = 1.12; // starting scale of the featured image inside its clip
const CLOSE_DELAY = 0.25; // seconds the pointer may leave before the panel closes
const CLOSE_SPEED = 1.8; // timeScale of the reversed timeline
// ---------------------------------------------------------------------------------------------

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) gsap.globalTimeline.timeScale(100);

const bar = document.querySelector('[data-bar]');
const link = document.querySelector('[data-mega-link]');
const scrim = document.querySelector('[data-scrim]');
const panel = document.querySelector('[data-mega-panel]');
const cols = gsap.utils.toArray('[data-mega-col]');
const image = panel.querySelector('img');

// One paused timeline: wipe, dim, stagger, settle. Closing runs it backwards, faster.
const reveal = gsap
  .timeline({
    paused: true,
    onReverseComplete: () => link.setAttribute('aria-expanded', 'false'),
  })
  .set(panel, { visibility: 'visible' }, 0)
  .fromTo(panel, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: WIPE, ease: WIPE_EASE }, 0)
  .fromTo(scrim, { autoAlpha: 0 }, { autoAlpha: 1, duration: SCRIM, ease: 'power2.out' }, 0)
  .fromTo(
    cols,
    { autoAlpha: 0, y: ITEM_RISE },
    { autoAlpha: 1, y: 0, duration: ITEM_DURATION, stagger: ITEM_STAGGER, ease: 'power3.out' },
    ITEM_START,
  )
  .fromTo(image, { scale: IMAGE_SCALE }, { scale: 1, duration: 1.2, ease: 'power3.out' }, 0.1);

let isOpen = false;
let closeTimer = 0;

function open() {
  window.clearTimeout(closeTimer);
  isOpen = true;
  link.setAttribute('aria-expanded', 'true');
  reveal.timeScale(1).play();
}

function close() {
  if (!isOpen) return;
  isOpen = false;
  reveal.timeScale(CLOSE_SPEED).reverse();
}

link.addEventListener('pointerenter', open);
link.addEventListener('focus', open);
link.addEventListener('click', (event) => event.preventDefault());
bar.addEventListener('pointerleave', () => {
  closeTimer = window.setTimeout(close, CLOSE_DELAY * 1000);
});
panel.addEventListener('pointerenter', () => window.clearTimeout(closeTimer));
panel.addEventListener('pointerleave', close);
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') close();
});
