/**
 * Section progress. One indicator per chapter sits in a fixed rail. Each indicator fills while
 * its chapter crosses the centre line of the viewport, so the rail reads as one continuous
 * progress line broken at the chapter edges; the chapter on the line is the active one.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.5; // seconds a fill lags behind the scroll
const START = 'top center'; // a chapter begins to fill when its top reaches the centre line
const END = 'bottom center'; // ...and is full once its bottom reaches it
// ---------------------------------------------------------------------------------------------

const chapters = gsap.utils.toArray('[data-chapter]');
const segments = gsap.utils.toArray('.seg');
const count = document.querySelector('[data-count]');
const percent = document.querySelector('[data-percent]');
const pad = (value) => String(value).padStart(2, '0');

chapters.forEach((chapter, index) => {
  const segment = segments[index];
  gsap.fromTo(
    segment.querySelector('.fill'),
    { scaleY: 0 },
    {
      scaleY: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: chapter,
        start: index === 0 ? 'top top' : START, // the first chapter fills from the very top of the page
        end: END,
        scrub: SCRUB,
        onToggle(self) {
          segment.classList.toggle('is-active', self.isActive);
          if (self.isActive) count.textContent = `${pad(index + 1)} / ${pad(chapters.length)}`;
        },
      },
    },
  );
});

// Whole-page percentage, for the readout under the rail.
ScrollTrigger.create({
  start: 0,
  end: 'max',
  onUpdate: (self) => (percent.textContent = `${Math.round(self.progress * 100)}%`),
});
