/**
 * Skewed overlay sweep. The navigation overlay enters from the left already sheared, so its
 * leading edge cuts across the page diagonally; the shear eases to zero as the overlay docks
 * and each link straightens on its own beat behind it. Closing re-shears and sweeps back out.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP = 1.6; // seconds the overlay takes to cross and dock
const SKEW = -7; // degrees of shear held while travelling
const LINK_STAGGER = 0.1; // seconds between links straightening
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const overlay = document.querySelector('[data-overlay]');
const trigger = document.querySelector('[data-trigger]');
const closeBtn = document.querySelector('[data-close]');
const links = overlay.querySelectorAll('[data-link]');
const aside = overlay.querySelector('[data-aside]');

let open = false;
let tl = null;

gsap.set(overlay, { autoAlpha: 0, xPercent: -112, skewX: SKEW });
gsap.set(links, { y: 64, skewY: 5, autoAlpha: 0 });
gsap.set(aside, { y: 30, autoAlpha: 0 });

function setOpen(next) {
  if (next === open) return;
  if (tl) tl.kill();
  open = next;
  trigger.setAttribute('aria-expanded', String(next));
  overlay.setAttribute('aria-hidden', String(!next));
  tl = gsap.timeline();
  if (next) {
    tl.set(overlay, { autoAlpha: 1 }, 0)
      .fromTo(
        overlay,
        { xPercent: -112, skewX: SKEW },
        { xPercent: 0, skewX: 0, duration: SWEEP, ease: EASE },
        0
      )
      .to(links, { y: 0, skewY: 0, autoAlpha: 1, duration: 1.0, ease: 'power3.out', stagger: LINK_STAGGER }, 0.5)
      .to(aside, { y: 0, autoAlpha: 1, duration: 0.9, ease: 'power2.out' }, 0.75);
  } else {
    tl.to(links, { y: 40, autoAlpha: 0, duration: 0.3, ease: 'power2.in', stagger: 0.04 }, 0)
      .to(aside, { y: 20, autoAlpha: 0, duration: 0.3, ease: 'power2.in' }, 0)
      .to(overlay, { xPercent: -112, skewX: SKEW, duration: 0.9, ease: 'power3.in' }, 0.15)
      .set(overlay, { autoAlpha: 0 }, 1.05);
  }
}

trigger.addEventListener('click', () => setOpen(!open));
closeBtn.addEventListener('click', () => setOpen(false));
