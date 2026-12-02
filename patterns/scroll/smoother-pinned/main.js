/**
 * Pinned section inside ScrollSmoother. The whole page is smoothed, so the pinned element
 * lives in transformed content: ScrollTrigger pins it by transform instead of position:fixed,
 * and the horizontal run is scrubbed across the pin just as it would be on a native page.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollSmoother } from 'gsap/ScrollSmoother';

gsap.registerPlugin(ScrollTrigger, ScrollSmoother);

// --- Tunables ---------------------------------------------------------------------------------
const SMOOTH = 1.2; // seconds the content lags behind the native scroll
const PIN_LENGTH = 2; // viewports of scroll the section stays pinned
const SCRUB = 1; // seconds the horizontal run lags behind the scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const track = document.querySelector('[data-track]');
const count = document.querySelector('[data-count]');
const bar = document.querySelector('[data-bar]');
const panels = track.querySelectorAll('.panel').length;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const smoother = ScrollSmoother.create({
  wrapper: '#smooth-wrapper',
  content: '#smooth-content',
  smooth: reduced ? 0 : SMOOTH,
  smoothTouch: 0,
});

if (reduced) {
  stage.classList.add('reduced');
} else {
  gsap.to(track, {
    // Far enough left that the last card ends a comfortable margin from the right edge.
    x: () => -(track.scrollWidth - stage.clientWidth),
    ease: 'none',
    scrollTrigger: {
      trigger: stage,
      start: 'top top',
      end: () => `+=${window.innerHeight * PIN_LENGTH}`,
      pin: true,
      scrub: SCRUB,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate(self) {
        count.textContent = String(Math.min(panels, 1 + Math.floor(self.progress * panels))).padStart(2, '0');
        gsap.set(bar, { scaleX: self.progress });
      },
    },
  });
}
