/**
 * Split pane. A control on the divider collapses or restores the side pane: the pane's width
 * tweens to zero while its contents fade out ahead of it, and they return only once it is
 * open, so nothing is squeezed mid-way. The divider also drags; the pane remembers that
 * width and reopens to it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 0.8; // seconds to open or close
const EASE = 'power3.inOut';
const FADE = 0.22; // seconds for the contents to leave; they return in the last FADE of opening
const NUDGE = -14; // pixels the contents shift toward the edge as they leave
const SPIN = 0.55; // share of DURATION in which the control turns around
const MIN = 200; // narrowest the pane can be dragged
const MAX = 440; // widest
// ---------------------------------------------------------------------------------------------

// Under reduced motion the pane snaps; it still opens and closes.
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const seconds = (value) => (reduced ? 0 : value);

const pane = document.querySelector('[data-pane]');
const content = document.querySelector('[data-pane-content]');
const divider = document.querySelector('[data-divider]');
const toggle = document.querySelector('[data-toggle]');

let isOpen = true;
let openWidth = pane.offsetWidth;

function setOpen(next) {
  isOpen = next;
  toggle.setAttribute('aria-expanded', String(isOpen));
  toggle.setAttribute('aria-label', isOpen ? 'Collapse sidebar' : 'Open sidebar');
  gsap.to(pane, { width: isOpen ? openWidth : 0, duration: seconds(DURATION), ease: EASE, overwrite: true });
  gsap.to(content, {
    autoAlpha: isOpen ? 1 : 0,
    x: isOpen ? 0 : NUDGE,
    duration: seconds(FADE),
    delay: isOpen ? seconds(DURATION - FADE) : 0,
    ease: 'power2.out',
    overwrite: true,
  });
  gsap.to(toggle, { rotation: isOpen ? 0 : 180, duration: seconds(DURATION * SPIN), ease: 'power2.inOut', overwrite: true });
}

toggle.addEventListener('click', () => setOpen(!isOpen));

// Dragging the divider is for a person with a pointer: the pane keeps the width it is left at.
let startX = 0;
let startWidth = 0;
divider.addEventListener('pointerdown', (event) => {
  if (!isOpen || event.target.closest('[data-toggle]')) return;
  divider.setPointerCapture(event.pointerId);
  startX = event.clientX;
  startWidth = pane.offsetWidth;
  gsap.killTweensOf(pane);
  document.body.classList.add('is-dragging');
});
divider.addEventListener('pointermove', (event) => {
  if (!divider.hasPointerCapture(event.pointerId)) return;
  openWidth = gsap.utils.clamp(MIN, MAX, startWidth + event.clientX - startX);
  pane.style.width = `${openWidth}px`;
});
const endDrag = () => document.body.classList.remove('is-dragging');
divider.addEventListener('pointerup', endDrag);
divider.addEventListener('pointercancel', endDrag);
