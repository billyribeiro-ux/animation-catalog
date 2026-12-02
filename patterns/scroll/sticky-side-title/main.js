/**
 * Sticky side title. The article is a stack of grid rows, one per chapter. Each row's title cell
 * is position: sticky, so it leaves the flow and rides beside its own chapter's text until the
 * row ends, where the next title scrolls up to take over. No pinning is involved. ScrollTrigger
 * only adds what CSS cannot: a reading line under each title that fills while its chapter is
 * being read, and the live state that colours the chapter number.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.4; // seconds the reading line lags behind the scroll
const START = 'top 15%'; // the chapter's top crossing this line begins its reading line
const END = 'bottom 60%'; // the chapter's bottom crossing this line completes it
// ---------------------------------------------------------------------------------------------

document.querySelectorAll('[data-chapter]').forEach((chapter) => {
  gsap.fromTo(
    chapter.querySelector('[data-fill]'),
    { scaleX: 0 },
    {
      scaleX: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: chapter,
        start: START,
        end: END,
        scrub: SCRUB,
        onToggle(self) {
          chapter.classList.toggle('is-live', self.isActive);
        },
      },
    },
  );
});
