/**
 * Nav indicator pill. One pill sits beneath the links. Hovering a link first stretches it
 * across both the old and the new link, so its leading edge arrives first, then lets its
 * trailing edge catch up. Leaving the nav returns it to the current page's link.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STRETCH = 0.3; // seconds for the pill to stretch across both links
const SETTLE = 0.8; // seconds for its trailing edge to catch up
const STRETCH_EASE = 'power2.out'; // curve of the stretch
const SETTLE_EASE = 'power3.out'; // curve of the settle
// ---------------------------------------------------------------------------------------------

const nav = document.querySelector('[data-nav]');
const pill = document.querySelector('[data-pill]');
const active = nav.querySelector('.is-active');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const seconds = (value) => (reduced ? 0 : value);

let here = active; // the link the pill is under, or heading to
let move = null;

// An element's horizontal span, measured from the nav's left edge.
function span(element) {
  const box = element.getBoundingClientRect();
  const origin = nav.getBoundingClientRect().left;
  return { left: box.left - origin, right: box.right - origin };
}

function place(link) {
  move?.kill();
  const to = span(link);
  gsap.set(pill, { x: to.left, width: to.right - to.left });
}

function moveTo(link) {
  if (link === here) return;
  here.classList.remove('is-here');
  here = link;
  link.classList.add('is-here');

  const from = span(pill); // measured where the pill is now, even mid-flight
  const to = span(link);
  const left = Math.min(from.left, to.left);
  const right = Math.max(from.right, to.right);

  move?.kill();
  move = gsap.timeline();
  move
    .to(pill, { x: left, width: right - left, duration: seconds(STRETCH), ease: STRETCH_EASE })
    .to(pill, { x: to.left, width: to.right - to.left, duration: seconds(SETTLE), ease: SETTLE_EASE });
}

place(active);
window.addEventListener('resize', () => place(here));

nav.addEventListener('pointerover', (event) => {
  const link = event.target.closest('a');
  if (link) moveTo(link);
});
nav.addEventListener('pointerleave', () => moveTo(active));
// Keyboard focus drives the same pill.
nav.addEventListener('focusin', (event) => {
  const link = event.target.closest('a');
  if (link) moveTo(link);
});
nav.addEventListener('focusout', () => moveTo(active));
