/**
 * Cascade menu: a sheet drops in under the header and its links fall into place one after
 * another, each still tilted as it lands and straightening with a small overshoot. Because each
 * link starts while the one above is still in flight, the list reads as a single cascade rather
 * than a row of items switching on.
 *
 * One paused timeline holds the whole entrance. Closing runs it backwards, faster.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SHEET = 0.5; // seconds for the sheet to drop in and the page to recede behind it
const LINK_AT = 0.18; // seconds after opening that the first link starts to fall
const DROP = 0.8; // seconds for one link to fall into place
const STAGGER = 0.075; // seconds between one link starting and the next
const FALL = 70; // pixels each link starts above its place
const TILT = -7; // degrees each link starts tilted, straightening as it lands
const EASE = 'back.out(1.6)'; // landing curve; the overshoot gives the small bounce
const RECEDE = 0.982; // scale the page shrinks to behind the sheet
const CLOSE_SPEED = 1.6; // timeScale of the reversed timeline
// ---------------------------------------------------------------------------------------------

const root = document.documentElement;
const veil = document.querySelector('[data-veil]');
const sheet = document.querySelector('[data-sheet]');
const page = document.querySelector('[data-page]');
const toggle = document.querySelector('[data-toggle]');
const toggleLabel = document.querySelector('[data-toggle-label]');
const links = gsap.utils.toArray('[data-link]');
const side = document.querySelector('[data-side]');

let isOpen = false;
const timeline = gsap.timeline({
  paused: true,
  onReverseComplete: () => {
    timeline.timeScale(1);
    root.style.overflow = '';
    page.inert = false;
    toggle.focus({ preventScroll: true });
  },
});
timeline
  .set([veil, sheet], { visibility: 'visible' }, 0)
  .to(veil, { opacity: 1, duration: SHEET, ease: 'power2.out' }, 0)
  .fromTo(sheet, { xPercent: -50, y: -28, scaleY: 0.7, opacity: 0 }, { y: 0, scaleY: 1, opacity: 1, duration: SHEET, ease: 'power3.out' }, 0)
  .fromTo(page, { scale: 1 }, { scale: RECEDE, duration: SHEET, ease: 'power3.out' }, 0)
  .to(toggleLabel, { yPercent: -50, duration: 0.35, ease: 'power3.out' }, 0.05)
  .fromTo(
    links,
    { y: FALL * -1, rotation: TILT, opacity: 0 },
    { y: 0, rotation: 0, opacity: 1, duration: DROP, ease: EASE, stagger: STAGGER },
    LINK_AT,
  )
  .fromTo(side, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power3.out' }, LINK_AT + 0.25);

function openMenu() {
  if (isOpen) return;
  isOpen = true;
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
links.forEach((link) => link.addEventListener('click', (event) => event.preventDefault() || closeMenu()));
