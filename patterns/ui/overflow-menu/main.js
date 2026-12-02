/**
 * Overflow menu that expands from its trigger anchor with staggered action items.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PANEL_DURATION = 0.75; // seconds for the popover container to scale open
const ITEM_DURATION = 0.5; // seconds for each menu row to settle
const ITEM_STAGGER = 0.1; // seconds between staggered menu rows
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const trigger = document.querySelector('[data-overflow-trigger]');
const menu = document.querySelector('[data-overflow-menu]');
const items = [...document.querySelectorAll('[data-menu-item]')];

let open = false;

gsap.set(menu, { autoAlpha: 0, scale: 0.86, y: -10 });
gsap.set(items, { opacity: 0, x: -12 });

const tl = gsap.timeline({ paused: true });
tl.to(menu, { autoAlpha: 1, scale: 1, y: 0, duration: PANEL_DURATION, ease: EASE }, 0)
  .to(items, { opacity: 1, x: 0, duration: ITEM_DURATION, stagger: ITEM_STAGGER, ease: EASE }, 0.25);

trigger.addEventListener('click', () => {
  open = !open;
  trigger.setAttribute('aria-expanded', String(open));
  if (open) {
    tl.play();
  } else {
    tl.reverse();
  }
});
