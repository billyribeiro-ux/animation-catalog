/**
 * Search overlay: clicking the compact search field in a docs header morphs that same element
 * into a large centred input while the page behind dims and blurs. Flip measures the field in
 * both layouts and tweens its position, size, type size and corners between them.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const MORPH = 0.55; // seconds for the field to travel to the centre of the screen
const MORPH_EASE = 'power3.inOut'; // curve of the morph
const PROPS = 'fontSize, borderRadius, borderColor'; // styles tweened between the two sizes
const SHADOW = '0px 24px 60px -24px rgba(20, 21, 28, 0.55)'; // shadow the field gains as it grows
const SCRIM = 0.4; // seconds for the page behind to dim and blur
const HINT = 0.18; // seconds for the shortcut hint to swap
const RESULT_START = 0.22; // seconds before the first suggested page appears
const RESULT_DURATION = 0.4; // seconds for one suggested page to arrive
const RESULT_STAGGER = 0.04; // seconds between successive suggested pages
const RESULT_RISE = 14; // px each suggested page starts below its resting place
// ---------------------------------------------------------------------------------------------

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) gsap.globalTimeline.timeScale(100);

const root = document.documentElement;
const field = document.querySelector('[data-field]');
const input = field.querySelector('input');
const hintKey = field.querySelector('[data-hint-k]');
const hintEsc = field.querySelector('[data-hint-esc]');
const scrim = document.querySelector('[data-scrim]');
const entries = gsap.utils.toArray('[data-results] > *');
const NO_SHADOW = '0px 0px 0px 0px rgba(20, 21, 28, 0)';

let isOpen = false;

function open() {
  if (isOpen) return;
  isOpen = true;
  // Record the compact layout, switch to the overlay layout, then animate between the two.
  const state = Flip.getState(field, { props: PROPS });
  root.classList.add('is-searching');
  // scale: false tweens the real width and height, so the text inside never stretches.
  Flip.from(state, { targets: field, scale: false, props: PROPS, duration: MORPH, ease: MORPH_EASE });
  gsap.fromTo(field, { boxShadow: NO_SHADOW }, { boxShadow: SHADOW, duration: MORPH, ease: MORPH_EASE });
  gsap.to(scrim, { autoAlpha: 1, duration: SCRIM, ease: 'power2.out' });
  gsap.to(hintKey, { autoAlpha: 0, duration: HINT, ease: 'power1.out' });
  gsap.to(hintEsc, { autoAlpha: 1, duration: HINT, ease: 'power1.out', delay: MORPH * 0.5 });
  gsap.fromTo(
    entries,
    { autoAlpha: 0, y: RESULT_RISE },
    { autoAlpha: 1, y: 0, duration: RESULT_DURATION, stagger: RESULT_STAGGER, ease: 'power3.out', delay: RESULT_START },
  );
  input.focus();
}

function close() {
  if (!isOpen) return;
  isOpen = false;
  const leaving = MORPH * 0.8;
  const state = Flip.getState(field, { props: PROPS });
  root.classList.remove('is-searching');
  Flip.from(state, { targets: field, scale: false, props: PROPS, duration: leaving, ease: MORPH_EASE });
  gsap.to(field, { boxShadow: NO_SHADOW, duration: leaving, ease: MORPH_EASE });
  gsap.to(scrim, { autoAlpha: 0, duration: SCRIM * 0.7, ease: 'power2.in' });
  gsap.to(hintEsc, { autoAlpha: 0, duration: HINT, ease: 'power1.in' });
  gsap.to(hintKey, { autoAlpha: 1, duration: HINT, ease: 'power1.out', delay: leaving * 0.5 });
  gsap.to(entries, { autoAlpha: 0, y: -8, duration: 0.22, ease: 'power2.in' });
  input.blur();
}

field.addEventListener('click', open);
scrim.addEventListener('click', close);
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') close();
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    open();
  }
});
