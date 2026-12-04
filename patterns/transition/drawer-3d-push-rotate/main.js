/**
 * 3D push drawer. The sidebar waits off-canvas to the left. Opening pushes the whole page
 * toward the drawer and hinges it backward around the drawer's far edge with rotateY under a
 * shared perspective, dimming the receding page with a shade; closing reverses the same moves.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TILT = 13; // degrees the page rotates back around the drawer edge
const PAGE_MOVE = 1.7; // seconds the push and rotation take
const DRAWER_IN = 1.15; // seconds the sidebar takes to slide in
const LINK_STAGGER = 0.08; // seconds between drawer links arriving
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const page = document.querySelector('[data-page]');
const drawer = document.querySelector('[data-drawer]');
const shade = document.querySelector('[data-shade]');
const trigger = document.querySelector('[data-trigger]');
const links = drawer.querySelectorAll('[data-link]');

let open = false;
let tl = null;

// Position lives only in GSAP: a CSS translateX here would be parsed as pixels and then
// doubled by the xPercent below, leaving the drawer stranded off-screen.
gsap.set(drawer, { xPercent: -100, autoAlpha: 1 });
gsap.set(links, { x: -24, autoAlpha: 0 });

function setOpen(next) {
  if (next === open) return;
  if (tl) tl.kill();
  open = next;
  trigger.setAttribute('aria-expanded', String(next));
  drawer.setAttribute('aria-hidden', String(!next));
  tl = gsap.timeline();
  if (next) {
    tl.to(page, { x: drawer.offsetWidth, rotationY: TILT, duration: PAGE_MOVE, ease: EASE }, 0)
      .to(shade, { opacity: 1, duration: PAGE_MOVE, ease: EASE }, 0)
      .to(drawer, { xPercent: 0, duration: DRAWER_IN, ease: 'power3.out' }, 0.3)
      .to(links, { x: 0, autoAlpha: 1, duration: 0.9, ease: 'power2.out', stagger: LINK_STAGGER }, 0.65);
  } else {
    tl.to(links, { x: -24, autoAlpha: 0, duration: 0.3, ease: 'power2.in', stagger: 0.03 }, 0)
      .to(drawer, { xPercent: -100, duration: 0.85, ease: 'power3.in' }, 0.1)
      .to(page, { x: 0, rotationY: 0, duration: PAGE_MOVE * 0.75, ease: EASE }, 0.15)
      .to(shade, { opacity: 0, duration: PAGE_MOVE * 0.75, ease: EASE }, 0.15);
  }
}

trigger.addEventListener('click', () => setOpen(!open));
