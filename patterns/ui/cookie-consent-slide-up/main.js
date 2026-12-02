/**
 * Cookie consent slide up.
 *
 * Clicking the privacy preferences control slides a floating cookie consent banner up from
 * below the viewport edge and staggers its category pills and action buttons into view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.45; // seconds for the banner to rise into place
const OFFSET_Y = 160; // starting vertical offset below the viewport in px
const STAGGER = 0.08; // seconds between internal pills and buttons
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const banner = document.querySelector('[data-banner]');
const openBtn = document.querySelector('[data-open-consent]');
const closeBtns = [...document.querySelectorAll('[data-close-consent]')];
const items = [...banner.querySelectorAll('[data-stagger]')];

let tl = null;
let isOpen = false;

gsap.set(banner, { y: OFFSET_Y, autoAlpha: 0 });
gsap.set(items, { y: 12, opacity: 0 });

function showBanner() {
  if (tl) tl.kill();
  isOpen = true;
  tl = gsap.timeline();
  tl.to(banner, { y: 0, autoAlpha: 1, duration: DURATION, ease: EASE }, 0).to(
    items,
    { y: 0, opacity: 1, duration: 0.65, stagger: STAGGER, ease: 'power2.out' },
    0.45
  );
}

function hideBanner() {
  if (tl) tl.kill();
  isOpen = false;
  tl = gsap.to(banner, { y: OFFSET_Y, autoAlpha: 0, duration: 0.55, ease: 'power2.in' });
}

openBtn.addEventListener('click', () => {
  if (isOpen) hideBanner();
  else showBanner();
});

closeBtns.forEach((btn) => btn.addEventListener('click', hideBanner));
