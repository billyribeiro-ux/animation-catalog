/**
 * Split action button. The primary segment runs the default export; the attached chevron
 * pill rotates and unfolds a mini menu that scales in from the caret's corner, its items
 * staggered in one after another with a footnote closing the sequence. Clicking away, an
 * item or Escape folds it back up.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const OPEN = 0.55; // seconds for the menu panel to unfold
const ITEM_STAGGER = 0.3; // seconds between items arriving
const ITEM_DURATION = 0.6; // seconds for one item to arrive
const NOTE_LAG = 0.35; // seconds after the last item that the footnote starts
// ---------------------------------------------------------------------------------------------

const split = document.querySelector('[data-split]');
const caret = split.querySelector('[data-caret]');
const main = split.querySelector('[data-main]');
const menu = split.querySelector('[data-menu]');
const items = [...menu.querySelectorAll('.menu-item')];
const note = menu.querySelector('.menu-note');

let openState = false;
let anim = null;

gsap.set(menu, { autoAlpha: 0, scale: 0.88, y: -8 });
gsap.set(items, { autoAlpha: 0, y: 12 });
gsap.set(note, { autoAlpha: 0 });

function open() {
  openState = true;
  if (anim) anim.kill();
  anim = gsap
    .timeline()
    .to(caret, { rotation: 180, duration: 0.45, ease: 'power2.inOut' }, 0)
    .to(menu, { autoAlpha: 1, scale: 1, y: 0, duration: OPEN, ease: 'power3.out' }, 0)
    .to(items, { autoAlpha: 1, y: 0, duration: ITEM_DURATION, ease: 'power2.out', stagger: ITEM_STAGGER }, 0.28)
    .to(note, { autoAlpha: 1, duration: 0.5, ease: 'power2.out' }, 0.28 + (items.length - 1) * ITEM_STAGGER + NOTE_LAG);
}

function close() {
  openState = false;
  if (anim) anim.kill();
  anim = gsap
    .timeline()
    .to(caret, { rotation: 0, duration: 0.4, ease: 'power2.inOut' }, 0)
    .to(menu, { autoAlpha: 0, scale: 0.9, y: -6, duration: 0.32, ease: 'power2.in' }, 0)
    .set(items, { autoAlpha: 0, y: 12 })
    .set(note, { autoAlpha: 0 });
}

caret.addEventListener('click', (event) => {
  event.stopPropagation();
  if (openState) close();
  else open();
});

main.addEventListener('click', () => {
  gsap.fromTo(main, { scale: 0.96 }, { scale: 1, duration: 0.4, ease: 'back.out(3)' });
});

items.forEach((item) => {
  item.addEventListener('click', () => close());
});

document.addEventListener('click', (event) => {
  if (openState && !split.contains(event.target)) close();
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && openState) close();
});
