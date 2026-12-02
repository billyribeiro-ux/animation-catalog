/**
 * A parallax image visible through text. Each headline is filled with a photograph using
 * background-clip: text; a scrubbed tween pans the photo through the glyph windows while a
 * second, slower tween drifts the headline itself the other way, so the word behaves like a
 * window onto a passing landscape.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PAN = 100; // percent of the photo's overflow it travels while a poster crosses
const DRIFT = 12; // percent of its own height the headline drifts the opposite way
// ---------------------------------------------------------------------------------------------

document.querySelectorAll('.poster').forEach((poster) => {
  const cut = poster.querySelector('.cut');
  const travel = { trigger: poster, start: 'top bottom', end: 'bottom top', scrub: true };
  gsap.fromTo(cut, { backgroundPosition: '50% 0%' }, {
    backgroundPosition: `50% ${PAN}%`,
    ease: 'none',
    scrollTrigger: travel,
  });
  gsap.fromTo(cut, { yPercent: DRIFT }, {
    yPercent: -DRIFT,
    ease: 'none',
    scrollTrigger: travel,
  });
});
