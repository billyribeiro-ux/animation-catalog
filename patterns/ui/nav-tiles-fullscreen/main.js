/**
 * Fullscreen tile menu. One paused timeline holds the whole entrance: the grid fades in while the
 * page recedes, each tile wipes open from its top edge a beat after the one before it, its
 * picture settling from a zoomed start as it opens, and finally the labels rise into place.
 *
 * Closing runs the same timeline backwards, faster. The bar above uses a difference blend, so
 * it stays legible over the dark page and over the light tiles alike.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WIPE = 0.35; // seconds for the tile grid to fade in over the page
const REVEAL = 0.85; // seconds for one tile to wipe open
const STAGGER = 0.06; // seconds between one tile opening and the next
const SETTLE = 1.2; // seconds for a tile's picture to settle from its zoomed start
const ZOOM = 1.28; // scale each picture starts at
const LABEL_AT = 0.5; // seconds after opening that the labels start rising
const LABEL = 0.6; // seconds for a label to rise into place
const RECEDE = 0.97; // scale the page shrinks to behind the menu
const CLOSE_SPEED = 1.8; // timeScale of the reversed timeline
// ---------------------------------------------------------------------------------------------

const root = document.documentElement;
const menu = document.querySelector('[data-menu]');
const toggle = document.querySelector('[data-toggle]');
const toggleLabel = document.querySelector('[data-toggle-label]');
const page = document.querySelector('[data-page]');
const tiles = gsap.utils.toArray('[data-tile]');
const pictures = gsap.utils.toArray('[data-picture]');
const labels = gsap.utils.toArray('[data-line]');

let isOpen = false;
const timeline = gsap.timeline({
  paused: true,
  onReverseComplete: () => {
    timeline.timeScale(1);
    root.removeAttribute('data-menu-open');
    page.inert = false;
    toggle.focus({ preventScroll: true });
  },
});
timeline
  .set(menu, { visibility: 'visible' }, 0)
  .to(menu, { opacity: 1, duration: WIPE, ease: 'power1.out' }, 0)
  .to(toggleLabel, { yPercent: -50, duration: 0.35, ease: 'power3.out' }, 0.05)
  .fromTo(page, { scale: 1 }, { scale: RECEDE, duration: 0.9, ease: 'power3.out' }, 0)
  .fromTo(tiles, { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: REVEAL, ease: 'power4.out', stagger: STAGGER }, 0.05)
  .fromTo(pictures, { scale: ZOOM }, { scale: 1, duration: SETTLE, ease: 'power3.out', stagger: STAGGER }, 0.05)
  .fromTo(labels, { yPercent: 120 }, { yPercent: 0, duration: LABEL, ease: 'power3.out', stagger: STAGGER }, LABEL_AT);

function openMenu() {
  if (isOpen) return;
  isOpen = true;
  root.setAttribute('data-menu-open', '');
  page.inert = true;
  toggle.setAttribute('aria-expanded', 'true');
  timeline.timeScale(1).play();
}

function closeMenu() {
  if (!isOpen) return;
  isOpen = false;
  toggle.setAttribute('aria-expanded', 'false');
  timeline.timeScale(CLOSE_SPEED).reverse();
}

toggle.addEventListener('click', () => (isOpen ? closeMenu() : openMenu()));
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeMenu();
});
tiles.forEach((tile) => tile.addEventListener('click', (event) => event.preventDefault() || closeMenu()));
