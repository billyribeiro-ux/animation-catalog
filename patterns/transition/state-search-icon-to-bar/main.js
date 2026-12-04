/**
 * Masthead search morph. A round 56px search button grows into a full-width input pill:
 * the navigation links part as the pill passes over them, the caret engages, and a row of
 * trending chips drops in under the bar. The close affordance folds everything back.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const EXPAND = 1.9; // seconds for the pill to reach full width
const EASE = 'power3.inOut'; // long in-out so the growth reads mid-flight anywhere
const HINTS_AT = 0.85; // seconds into the expansion when the trending chips drop in
const HINTS_DURATION = 0.7; // seconds the chips take to arrive
const COLLAPSE = 0.9; // seconds to fold back into the round icon
const PILL = 56; // resting width of the round search button
const ICON = 20; // magnifier glyph size, px
const ICON_PAD = 17; // icon inset once the pill is open, px
// ---------------------------------------------------------------------------------------------

const bar = document.querySelector('[data-bar]');
const brand = document.querySelector('[data-brand]');
const search = document.querySelector('[data-search]');
const icon = search.querySelector('.icon-glass');
const field = search.querySelector('.field');
const clearBtn = search.querySelector('.clear');
const hints = document.querySelector('[data-hints]');
const fades = gsap.utils.toArray('.fade');

const ICON_NUDGE = (PILL - ICON) / 2 - ICON_PAD; // centers the glyph while the pill is a circle
let expanded = false;

gsap.set(field, { autoAlpha: 0 });
gsap.set(clearBtn, { autoAlpha: 0 });
gsap.set(icon, { x: ICON_NUDGE });
gsap.set(hints, { y: -12 });

const fullWidth = () => Math.max(340, bar.clientWidth - brand.offsetWidth - 8);

function expand() {
  expanded = true;
  gsap.killTweensOf([search, icon, field, clearBtn, hints].concat(fades));
  gsap.to(search, { width: fullWidth(), duration: EXPAND, ease: EASE });
  gsap.to(icon, { x: 0, duration: EXPAND, ease: EASE });
  gsap.to(field, { autoAlpha: 1, duration: 0.7, ease: 'power2.out', delay: EXPAND * 0.28 });
  gsap.to(clearBtn, { autoAlpha: 1, duration: 0.45, ease: 'power1.out', delay: EXPAND * 0.55 });
  gsap.to(fades, { autoAlpha: 0, x: 18, duration: EXPAND * 0.42, ease: 'power2.in', stagger: 0.035 });
  gsap.to(hints, { autoAlpha: 1, y: 0, duration: HINTS_DURATION, ease: 'power2.out', delay: HINTS_AT });
  gsap.delayedCall(EXPAND * 0.3, () => field.focus({ preventScroll: true }));
}

function collapse() {
  expanded = false;
  field.blur();
  gsap.killTweensOf([search, icon, field, clearBtn, hints].concat(fades));
  gsap.to(search, { width: PILL, duration: COLLAPSE, ease: EASE });
  gsap.to(icon, { x: ICON_NUDGE, duration: COLLAPSE, ease: EASE });
  gsap.to(field, { autoAlpha: 0, duration: 0.22, ease: 'power1.in' });
  gsap.to(clearBtn, { autoAlpha: 0, duration: 0.18, ease: 'power1.in' });
  gsap.to(fades, { autoAlpha: 1, x: 0, duration: 0.55, ease: 'power2.out', stagger: 0.035, delay: 0.12 });
  gsap.to(hints, { autoAlpha: 0, y: -10, duration: 0.4, ease: 'power2.in' });
}

search.addEventListener('click', (event) => {
  if (event.target.closest('.clear')) collapse();
  else if (!expanded) expand();
});
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && expanded) collapse();
});
window.addEventListener('resize', () => {
  if (expanded) gsap.set(search, { width: fullWidth() });
});
