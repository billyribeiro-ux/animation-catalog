/**
 * Hamburger-to-X morph with a staggered two-phase bar choreography and full-screen drawer reveal.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CONVERGE_DURATION = 0.45; // seconds for outer bars to collapse to the center
const ROTATE_DURATION = 0.65; // seconds for the bars to fan into the X
const DRAWER_DURATION = 1.1; // seconds for the drawer curtain to open
const LINK_STAGGER = 0.1; // seconds between staggered navigation links
// ---------------------------------------------------------------------------------------------

const toggle = document.querySelector('[data-menu-toggle]');
const drawer = document.querySelector('[data-drawer]');
const topLine = document.querySelector("[data-line='top']");
const midLine = document.querySelector("[data-line='mid']");
const botLine = document.querySelector("[data-line='bot']");
const items = [...document.querySelectorAll('[data-drawer-item]')];

let isOpen = false;

gsap.set(items, { y: 36, opacity: 0 });

const tl = gsap.timeline({ paused: true });
tl.to(midLine, { scaleX: 0, opacity: 0, duration: CONVERGE_DURATION * 0.7, ease: 'power2.in' }, 0)
  .to(topLine, { y: 8, duration: CONVERGE_DURATION, ease: 'power2.inOut' }, 0.05)
  .to(botLine, { y: -8, duration: CONVERGE_DURATION, ease: 'power2.inOut' }, 0.1)
  .to(topLine, { rotation: 45, backgroundColor: '#e84d2a', duration: ROTATE_DURATION, ease: 'back.out(1.7)' }, CONVERGE_DURATION + 0.05)
  .to(botLine, { rotation: -45, backgroundColor: '#e84d2a', duration: ROTATE_DURATION, ease: 'back.out(1.7)' }, CONVERGE_DURATION + 0.12)
  .to(drawer, { clipPath: 'inset(0 0 0% 0)', duration: DRAWER_DURATION, ease: 'power3.inOut' }, 0.08)
  .to(items, { y: 0, opacity: 1, duration: 0.7, stagger: LINK_STAGGER, ease: 'power3.out' }, 0.55);

toggle.addEventListener('click', () => {
  isOpen = !isOpen;
  toggle.setAttribute('aria-expanded', String(isOpen));
  drawer.setAttribute('aria-hidden', String(!isOpen));
  drawer.classList.toggle('is-open', isOpen);
  if (isOpen) {
    tl.play();
  } else {
    tl.reverse();
  }
});
