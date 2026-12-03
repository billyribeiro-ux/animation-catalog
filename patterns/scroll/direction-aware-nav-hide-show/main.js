/**
 * Hide-on-scroll-down, show-on-scroll-up navigation. Scroll direction decides the nav's
 * target state; gsap.quickTo eases yPercent toward it, so the bar tucks away above the
 * viewport on the way down and slides back in the moment the scroll reverses. A thin
 * reading-progress line rides along the nav's bottom edge.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SHOW_AFTER = 120; // px of scroll past the top before the nav may hide
const MIN_MOVE = 4; // px of travel needed to flip the nav's state (kills jitter)
const SLIDE = 0.55; // seconds the hide and reveal slide takes
const HIDDEN = -112; // yPercent when tucked away, enough to clear its own shadow
// ---------------------------------------------------------------------------------------------

const nav = document.querySelector('[data-nav]');
const progress = document.querySelector('[data-progress]');
const slide = gsap.quickTo(nav, 'yPercent', { duration: SLIDE, ease: 'power3.out' });

let hidden = false;
let lastY = window.scrollY;

function onScroll() {
  const y = window.scrollY;
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  progress.style.transform = `scaleX(${(y / max).toFixed(4)})`;
  nav.classList.toggle('is-scrolled', y > 24);

  const dy = y - lastY;
  if (Math.abs(dy) >= MIN_MOVE) {
    if (dy > 0 && !hidden && y > SHOW_AFTER) {
      hidden = true;
      slide(HIDDEN);
    } else if (dy < 0 && hidden) {
      hidden = false;
      slide(0);
    }
    lastY = y;
  }
}
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

document.querySelector('[data-top]').addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: 'smooth' });
});
