/**
 * Dropdown scale: a menu grows out of its trigger, scaling and fading in from a point just
 * above its resting place, then its options stagger down into view a beat later.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 0.32; // seconds for the menu to scale and fade in
const FROM_SCALE = 0.9; // scale the menu starts at
const FROM_Y = -8; // px above its resting place the menu starts
const ORIGIN = 'top center'; // the point it grows from
const EASE = 'power3.out'; // arrival curve of the menu
const ITEM_START = 0.08; // seconds before the first item begins
const ITEM_DURATION = 0.35; // seconds for one item to arrive
const ITEM_STAGGER = 0.035; // seconds between successive items
const ITEM_RISE = 10; // px each item starts above its resting place
const CLOSE_DURATION = 0.18; // seconds for the menu to leave
// ---------------------------------------------------------------------------------------------

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) gsap.globalTimeline.timeScale(100);

const root = document.querySelector('[data-dropdown]');
const trigger = root.querySelector('[data-trigger]');
const value = root.querySelector('[data-value]');
const chevron = root.querySelector('[data-chevron]');
const menu = root.querySelector('[data-menu]');
const items = gsap.utils.toArray(menu.children);

// One paused timeline holds the whole entrance.
const open = gsap
  .timeline({ paused: true })
  .fromTo(
    menu,
    { autoAlpha: 0, scale: FROM_SCALE, y: FROM_Y, transformOrigin: ORIGIN },
    { autoAlpha: 1, scale: 1, y: 0, duration: DURATION, ease: EASE },
    0,
  )
  .to(chevron, { rotate: 180, duration: DURATION, ease: EASE }, 0)
  .fromTo(
    items,
    { autoAlpha: 0, y: -ITEM_RISE },
    { autoAlpha: 1, y: 0, duration: ITEM_DURATION, stagger: ITEM_STAGGER, ease: 'power2.out' },
    ITEM_START,
  );

const close = gsap
  .timeline({ paused: true })
  .to(menu, { autoAlpha: 0, scale: 0.96, y: FROM_Y / 2, duration: CLOSE_DURATION, ease: 'power2.in' }, 0)
  .to(chevron, { rotate: 0, duration: CLOSE_DURATION, ease: 'power2.in' }, 0);

let isOpen = false;
function setOpen(next) {
  isOpen = next;
  trigger.setAttribute('aria-expanded', String(next));
  if (next) {
    close.pause();
    open.restart();
  } else {
    open.pause();
    close.restart();
  }
}

trigger.addEventListener('click', () => setOpen(!isOpen));

// Choosing an option moves the check, updates the trigger and dismisses the menu.
items.forEach((item) =>
  item.addEventListener('click', () => {
    items.forEach((other) => other.setAttribute('aria-selected', String(other === item)));
    value.textContent = item.querySelector('span').textContent;
    setOpen(false);
  }),
);

document.addEventListener('pointerdown', (event) => {
  if (isOpen && !root.contains(event.target)) setOpen(false);
});
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && isOpen) {
    setOpen(false);
    trigger.focus();
  }
});
