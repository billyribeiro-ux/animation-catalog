/**
 * Sticky footer reveal. The footer is fixed under the page and the main content is a sheet whose
 * bottom margin equals the footer's height, so the last stretch of scroll lifts the sheet off the
 * footer instead of pushing it ahead. The footer's own content settles into place as it is
 * uncovered, which makes it read as something the page was resting on rather than a slide-in.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const FOOT = 0.78; // share of the viewport the footer occupies
const SCRUB = 0.6; // seconds the footer content lags behind the uncover
const RISE = 34; // percent of its height the footer content travels while it is uncovered
// ---------------------------------------------------------------------------------------------

const sheet = document.querySelector('[data-sheet]');
const foot = document.querySelector('[data-foot]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.documentElement.style.setProperty('--foot', `${FOOT * 100}vh`);

if (!reduced) {
  // The uncover runs from the sheet's bottom edge reaching the viewport bottom to the sheet having
  // risen by the footer's full height, which is exactly where the page ends.
  gsap.fromTo(
    foot,
    { yPercent: RISE },
    {
      yPercent: 0,
      ease: 'none',
      scrollTrigger: {
        trigger: sheet,
        start: 'bottom bottom',
        end: () => `bottom top+=${(1 - FOOT) * 100}%`,
        scrub: SCRUB,
      },
    },
  );
}

// Anchor links glide; the gate's own window.scrollTo stays instant.
document.querySelectorAll('[data-glide]').forEach((link) =>
  link.addEventListener('click', (event) => {
    event.preventDefault();
    const top = link.dataset.glide === 'end' ? document.scrollingElement.scrollHeight : 0;
    window.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
  }),
);
