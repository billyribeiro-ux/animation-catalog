/**
 * Full-screen menu. One paused timeline holds the whole entrance: the panel wipes down from
 * the top edge, then each link rises into a clipped mask a beat after the one above it.
 *
 * Closing runs that same timeline backwards, faster. `easeReverse` gives the backwards run
 * its own curve, so a link that arrived on a long expo-out leaves on a decisive in-curve
 * instead of crawling out along the tail of its arrival.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WIPE = 0.85; // seconds for the panel to wipe down from the top edge
const LINK_START = 0.42; // seconds after opening that the first link begins to rise
const LINK_DURATION = 0.9; // seconds for one link to rise into its mask
const STAGGER = 0.065; // seconds between successive links
const RISE = 120; // percent of its own height each link starts below its mask
const EASE = 'expo.out'; // arrival curve of each link
const REVERSE_EASE = 'power3.in'; // curve for the backwards run (GSAP 3.15 easeReverse)
const CLOSE_SPEED = 1.6; // timeScale of the reversed timeline
// ---------------------------------------------------------------------------------------------

const root = document.documentElement;
const menu = document.querySelector('[data-menu]');
const toggle = document.querySelector('[data-toggle]');
const toggleLabel = document.querySelector('[data-toggle-label]');
const page = document.querySelector('[data-page]');
const links = gsap.utils.toArray('[data-menu-link]');
const meta = gsap.utils.toArray('[data-menu-meta]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// Under reduced motion every move takes no time, so the menu still opens and closes.
const seconds = (value) => (reduced ? 0 : value);

let isOpen = false;

const timeline = gsap.timeline({
  paused: true,
  defaults: { easeReverse: REVERSE_EASE },
  onComplete: () => links[0]?.focus({ preventScroll: true }),
  onReverseComplete: () => {
    timeline.timeScale(1);
    root.removeAttribute('data-menu-open');
    root.style.overflow = '';
    page.inert = false;
    toggle.focus({ preventScroll: true });
  },
});

timeline
  .set(menu, { visibility: 'visible' }, 0)
  .fromTo(
    menu,
    { clipPath: 'inset(0% 0% 100% 0%)' },
    { clipPath: 'inset(0% 0% 0% 0%)', duration: seconds(WIPE), ease: 'expo.inOut' },
    0,
  )
  .to(toggleLabel, { yPercent: -50, duration: seconds(0.35), ease: 'power3.out' }, seconds(0.05))
  .fromTo(
    links,
    { yPercent: RISE },
    { yPercent: 0, duration: seconds(LINK_DURATION), ease: EASE, stagger: seconds(STAGGER) },
    seconds(LINK_START),
  )
  .fromTo(
    meta,
    { autoAlpha: 0, y: 14 },
    { autoAlpha: 1, y: 0, duration: seconds(0.45), ease: 'power3.out', stagger: seconds(0.06) },
    seconds(LINK_START + 0.25),
  );

function openMenu() {
  if (isOpen) return;
  isOpen = true;
  root.setAttribute('data-menu-open', '');
  root.style.overflow = 'hidden';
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

// A destination is chosen: the menu gets out of the way instead of jumping the page beneath it.
document.querySelectorAll('[data-menu-link], [data-menu-dismiss]').forEach((link) => {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    closeMenu();
  });
});
