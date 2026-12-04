/**
 * Blur and tracking resolve. Each block is split into characters; on entry the letters fade
 * up out of a heavy blur while the whole line collapses from wide letter-spacing into its
 * final tracking, so the type reads as resolving into focus.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const BLUR = 16; // px of blur a letter starts with
const TRACK = 0.42; // em of extra letter-spacing the line starts with
const DURATION = 1.15; // seconds for the letters to sharpen
const TRACK_DURATION = 1.6; // seconds for the tracking to collapse (a little longer)
const STAGGER = 0.032; // seconds between successive letters
const START = 'top 88%'; // when a block begins revealing on entry
// ---------------------------------------------------------------------------------------------

document.fonts.ready.then(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.querySelectorAll('[data-reveal]').forEach((element) => {
    const split = SplitText.create(element, {
      type: 'chars,words', // words stay unbroken, so multi-line headings wrap at spaces
      onSplit(self) {
        const trigger = { trigger: element, start: START, once: true };
        const fontSize = parseFloat(getComputedStyle(element).fontSize) || 16;
        const base = parseFloat(getComputedStyle(element).letterSpacing) || 0;
        // The line: wide tracking at rest collapses into the CSS tracking.
        gsap.from(element, {
          letterSpacing: `${(base + TRACK * fontSize) / fontSize}em`,
          duration: TRACK_DURATION,
          ease: 'power3.out',
          scrollTrigger: trigger,
        });
        // The letters: heavy blur and invisible, sharpening one after another.
        return gsap.fromTo(
          self.chars,
          { opacity: 0, filter: `blur(${BLUR}px)` },
          {
            opacity: 1,
            filter: 'blur(0px)',
            duration: DURATION,
            ease: 'power2.out',
            stagger: STAGGER,
            scrollTrigger: trigger,
          }
        );
      },
    });
    if (reduced) split.revert();
  });
});
