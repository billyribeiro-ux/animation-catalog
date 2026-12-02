/**
 * Slide-in cart drawer with staggered items.
 *
 * Clicking the bag button fades in a dim scrim, slides the off-canvas drawer into view from the
 * right edge, and staggers each line item and the checkout summary in along the drawer's travel
 * axis so the contents feel choreographed rather than glued to a rigid slab.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DRAWER_DURATION = 1.05; // seconds for the drawer panel to slide in
const ITEM_STAGGER = 0.16; // seconds between successive cart items arriving
const ITEM_OFFSET_X = 48; // px each item glides from inside the drawer
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const trigger = document.querySelector('[data-cart-trigger]');
const backdrop = document.querySelector('[data-backdrop]');
const drawer = document.querySelector('[data-drawer]');
const closeBtn = document.querySelector('[data-drawer-close]');
const items = [...document.querySelectorAll('[data-cart-item]')];
const footer = document.querySelector('[data-drawer-foot]');

let isOpen = false;
let activeTl = null;

// Set initial off-canvas state before any interaction.
gsap.set(drawer, { xPercent: 100 });
gsap.set(backdrop, { autoAlpha: 0 });
gsap.set(items, { x: ITEM_OFFSET_X, opacity: 0 });
gsap.set(footer, { y: 24, opacity: 0 });

function openDrawer() {
  if (isOpen) return;
  isOpen = true;
  if (activeTl) activeTl.kill();

  backdrop.classList.add('is-open');

  activeTl = gsap.timeline();
  activeTl
    .to(backdrop, { autoAlpha: 1, duration: 0.65, ease: 'power2.out' }, 0)
    .to(drawer, { xPercent: 0, duration: DRAWER_DURATION, ease: EASE }, 0)
    .to(
      items,
      {
        x: 0,
        opacity: 1,
        duration: 0.68,
        stagger: ITEM_STAGGER,
        ease: EASE,
      },
      0.46
    )
    .to(
      footer,
      {
        y: 0,
        opacity: 1,
        duration: 0.65,
        ease: EASE,
      },
      0.92
    );
}

function closeDrawer() {
  if (!isOpen) return;
  isOpen = false;
  if (activeTl) activeTl.kill();

  activeTl = gsap.timeline({
    onComplete() {
      backdrop.classList.remove('is-open');
    },
  });
  activeTl
    .to(footer, { y: 16, opacity: 0, duration: 0.25, ease: 'power2.in' }, 0)
    .to(items, { x: ITEM_OFFSET_X * 0.6, opacity: 0, duration: 0.28, stagger: 0.04, ease: 'power2.in' }, 0.04)
    .to(drawer, { xPercent: 100, duration: 0.55, ease: 'power3.in' }, 0.14)
    .to(backdrop, { autoAlpha: 0, duration: 0.45, ease: 'power2.inOut' }, 0.18);
}

trigger.addEventListener('click', openDrawer);
closeBtn.addEventListener('click', closeDrawer);
backdrop.addEventListener('click', closeDrawer);
