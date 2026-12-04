/**
 * Hamburger to close icon with a full-screen menu.
 *
 * Clicking the button swings the outer bars into a symmetrical X and collapses the
 * middle one while a circular wipe expands the menu overlay out of the button itself;
 * the oversized nav links then rise out of their line masks in a stagger. The header
 * flips to the dark scheme so the controls stay readable on top of the menu. Clicking
 * again wipes everything back to the article.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ICON_TIME = 0.75;    // seconds the bars take to re-form
const OVERLAY_TIME = 1.25; // seconds the circular wipe takes
const LINK_STAGGER = 0.1;  // seconds between menu links arriving
const WIPE_MAX = 2200;     // px radius that covers any viewport corner to corner
// ---------------------------------------------------------------------------------------------

const burger = document.querySelector('[data-burger]');
const bars = gsap.utils.toArray('.burger .bar');
const overlay = document.querySelector('[data-overlay]');
const links = gsap.utils.toArray('.links .line');
const meta = document.querySelector('.meta');
const word = document.querySelector('[data-word]');
const headerText = document.querySelectorAll('.wordmark, .menu-word');

let open = false;
let busy = false;

function toggle() {
  if (busy) return;
  busy = true;
  open = !open;
  const box = burger.getBoundingClientRect();
  const ox = box.left + box.width / 2;
  const oy = box.top + box.height / 2;
  burger.setAttribute('aria-expanded', String(open));
  const timeline = gsap.timeline({ onComplete: () => { busy = false; } });
  if (open) {
    timeline
      .to(bars[0], { y: 8, rotation: 45, duration: ICON_TIME, ease: 'power3.inOut' }, 0)
      .to(bars[1], { scaleX: 0.2, autoAlpha: 0.25, duration: ICON_TIME * 0.6, ease: 'power2.in' }, 0)
      .to(bars[2], { y: -8, rotation: -45, duration: ICON_TIME, ease: 'power3.inOut' }, 0)
      .fromTo(
        overlay,
        { clipPath: `circle(0px at ${ox}px ${oy}px)` },
        { clipPath: `circle(${WIPE_MAX}px at ${ox}px ${oy}px)`, duration: OVERLAY_TIME, ease: 'power3.inOut' },
        0.05
      )
      .to(headerText, { color: '#f4f0e6', duration: 0.4, ease: 'power2.out' }, 0.25)
      .to(burger, { backgroundColor: '#f4f0e6', duration: 0.4, ease: 'power2.out' }, 0.25)
      .to(bars, { backgroundColor: '#191610', duration: 0.4, ease: 'power2.out' }, 0.25)
      .fromTo(links, { yPercent: 120 }, { yPercent: 0, duration: 0.9, stagger: LINK_STAGGER, ease: 'power4.out' }, 0.55)
      .fromTo(meta, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out' }, 0.95)
      .to(word, { autoAlpha: 0, duration: 0.15 }, 0)
      .add(() => { word.textContent = 'Close'; }, 0.28)
      .fromTo(word, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25 }, 0.38);
  } else {
    timeline
      .to(overlay, { clipPath: `circle(0px at ${ox}px ${oy}px)`, duration: 0.6, ease: 'power3.in' }, 0)
      .to(links, { yPercent: 120, duration: 0.45, stagger: 0.04, ease: 'power2.in' }, 0)
      .to(meta, { autoAlpha: 0, duration: 0.3 }, 0)
      .to(headerText, { color: '#191610', duration: 0.4, ease: 'power2.out' }, 0.3)
      .to(burger, { backgroundColor: '#191610', duration: 0.4, ease: 'power2.out' }, 0.3)
      .to(bars, { backgroundColor: '#f4f0e6', duration: 0.4, ease: 'power2.out' }, 0.3)
      .to(bars[0], { y: 0, rotation: 0, duration: ICON_TIME, ease: 'power3.inOut' }, 0.15)
      .to(bars[1], { scaleX: 1, autoAlpha: 1, duration: 0.4, ease: 'power2.out' }, 0.3)
      .to(bars[2], { y: 0, rotation: 0, duration: ICON_TIME, ease: 'power3.inOut' }, 0.15)
      .to(word, { autoAlpha: 0, duration: 0.12 }, 0)
      .add(() => { word.textContent = 'Menu'; }, 0.25)
      .fromTo(word, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2 }, 0.32);
  }
}

burger.addEventListener('click', toggle);
