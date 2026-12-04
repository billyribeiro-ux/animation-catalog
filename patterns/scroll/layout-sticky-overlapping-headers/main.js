/**
 * Sticky overlapping chapter headers. Each chapter owns a solid bar docked with
 * `position: sticky; top: 0`. While a chapter is read its bar holds the top of the screen;
 * when the next chapter scrolls up, its bar arrives at the same offset and the previous bar
 * rides up and out with the end of its own section — CSS sticky does the docking and the
 * push, with no script. A scrubbed tween lifts each bar's title out of a clip as the bar
 * travels up to dock, so every arrival reads as one move.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TITLE_RISE = 130; // percent of its own height a bar title starts below its clip
const DOCK_END = 'top 30%'; // scroll position (bar top) at which the title is fully risen
// ---------------------------------------------------------------------------------------------

document.querySelectorAll('.chapter').forEach((chapter) => {
  const title = chapter.querySelector('.bar-title');
  gsap.fromTo(
    title,
    { yPercent: TITLE_RISE },
    {
      yPercent: 0,
      ease: 'power2.out',
      scrollTrigger: { trigger: chapter, start: 'top bottom', end: DOCK_END, scrub: true },
    }
  );
});
