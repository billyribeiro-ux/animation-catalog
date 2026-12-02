/**
 * Parallax layers. Every [data-speed] element drifts around its layout position while its scope
 * crosses the viewport: 1 moves with the page, below 1 lags behind (background), above 1 runs
 * ahead (foreground). The travel is the speed difference times the distance the scope scrolls,
 * so the layout position is always the resting state.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds each layer lags behind the scroll
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!reduced) {
  gsap.utils.toArray('[data-speed-scope]').forEach((scope) => {
    // A scope already on screen when the page loads (a hero) starts from its layout position and
    // only drifts from there; a scope that enters from below is centred: offset before, rest in the middle.
    const onScreen = scope.getBoundingClientRect().top < window.innerHeight;
    const start = onScreen ? 'top top' : 'top bottom';
    const span = () => scope.offsetHeight + (onScreen ? 0 : window.innerHeight);

    scope.querySelectorAll('[data-speed]').forEach((layer) => {
      const speed = parseFloat(layer.dataset.speed) || 1;
      const travel = () => (1 - speed) * span();
      gsap.fromTo(
        layer,
        { y: () => (onScreen ? 0 : -travel() / 2) },
        {
          y: () => (onScreen ? travel() : travel() / 2),
          ease: 'none',
          scrollTrigger: { trigger: scope, start, end: 'bottom top', scrub: SCRUB, invalidateOnRefresh: true },
        },
      );
    });
  });
}
