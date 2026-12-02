/**
 * Char fade scrub: a passage is split into characters after the fonts are ready. Its section
 * pins, and scroll lights the characters one after another, left to right, top to bottom, so
 * the reader's pace is the scroll's pace. A progress line and counter follow the scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const DIM = 0.12; // opacity of a character before its turn
const EACH = 0.35; // timeline units between one character and the next starting
const RUN = 220; // percent of the viewport height of scroll spent reading
const SCRUB = 0.5; // seconds the fade lags behind the scroll
const START = 'top top'; // the section pins when its top reaches the top of the viewport
// ---------------------------------------------------------------------------------------------

const section = document.querySelector('[data-read]');
const bar = document.querySelector('[data-bar]');
const count = document.querySelector('[data-count]');
const total = document.querySelector('[data-total]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (reduced) {
  bar.style.transform = 'scaleX(1)';
} else {
  document.fonts.ready.then(() => {
    SplitText.create('[data-scrub]', {
      type: 'lines,words,chars',
      autoSplit: true, // re-split when the column changes width, and rebuild the animation
      onSplit(self) {
        const pad = (value) => String(value).padStart(3, '0');
        total.textContent = pad(self.chars.length);
        return gsap.fromTo(
          self.chars,
          { opacity: DIM },
          {
            opacity: 1,
            ease: 'none',
            duration: 1,
            stagger: { each: EACH },
            scrollTrigger: {
              trigger: section,
              start: START,
              end: () => '+=' + window.innerHeight * (RUN / 100),
              pin: true,
              scrub: SCRUB,
              anticipatePin: 1,
              onUpdate: (trigger) => {
                bar.style.transform = `scaleX(${trigger.progress})`;
                count.textContent = pad(Math.round(trigger.progress * self.chars.length));
              },
            },
          },
        );
      },
    });
  });
}
