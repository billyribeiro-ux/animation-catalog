/**
 * Breadcrumb ellipsis expand. The middle levels sit in a zero-width, overflow-hidden strip
 * after the "··· 3" pill. Clicking the pill animates the strip to its natural scrollWidth so
 * the trail unrolls in place while the pill collapses away, and the revealed links stagger
 * in with a small slide. Clicking anywhere on the expanded trail rolls it back up.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const EXPAND = 1.5; // seconds for the strip to unroll
const COLLAPSE = 0.9; // seconds for the strip to roll back up
const STAGGER = 0.09; // seconds between revealed links
const EASE = 'power3.inOut'; // curve of the unroll itself
// ---------------------------------------------------------------------------------------------

const crumb = document.querySelector('[data-crumb]');
const more = document.querySelector('[data-more]');
const mid = document.querySelector('[data-mid]');
const links = [...mid.querySelectorAll('a')];

let open = false;
let moreWidth = 0;

// Measure once the fonts are in, so the natural widths are the ones the reader sees.
document.fonts.ready.then(() => {
  moreWidth = more.offsetWidth;
});

function expand() {
  open = true;
  gsap.to(mid, { width: mid.scrollWidth, duration: EXPAND, ease: EASE });
  gsap.to(more, { autoAlpha: 0, width: 0, padding: 0, duration: 0.45, ease: 'power2.in' });
  gsap.from(links, {
    autoAlpha: 0,
    x: -14,
    duration: 0.55,
    ease: 'power2.out',
    stagger: STAGGER,
    delay: 0.15,
    clearProps: 'all',
  });
}

function collapse() {
  open = false;
  gsap.to(mid, { width: 0, duration: COLLAPSE, ease: EASE });
  gsap.to(more, {
    autoAlpha: 1,
    width: moreWidth,
    padding: '6px 13px',
    duration: 0.5,
    ease: 'power2.out',
    delay: COLLAPSE * 0.45,
  });
}

more.addEventListener('click', (event) => {
  event.stopPropagation();
  if (!open) expand();
});

crumb.addEventListener('click', () => {
  if (open) collapse();
});
