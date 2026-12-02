/**
 * Word-by-word read-along. A statement is pinned in place while its words brighten from a
 * faint grey to full ink, one after another in reading order. Scroll scrubs the reveal, so
 * the reader sets the pace and can scroll back to dim the paragraph again.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const PIN_LENGTH = '+=220%'; // how long the statement stays pinned, in viewport heights
const DIM = 0.16; // opacity of a word before it is read
const FADE = 1.6; // length of one word's fade, in word steps: 1 is crisp, 4 is a soft wash
const HEAD_START = 2; // words already lit when the statement pins
const HOLD = 4; // word steps the fully lit statement rests before the pin releases
const SCRUB = 0.8; // seconds the words lag behind the scroll
// ---------------------------------------------------------------------------------------------

const section = document.querySelector('[data-read]');
const statement = document.querySelector('[data-statement]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Without motion the statement simply reads at full strength and the page scrolls normally.
if (!reduced) {
  document.fonts.ready.then(() => {
    const split = SplitText.create(statement, { type: 'words', tag: 'span', aria: 'none' });
    const words = split.words.slice(HEAD_START);

    gsap
      .timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: PIN_LENGTH,
          pin: true,
          anticipatePin: 1,
          scrub: SCRUB,
        },
      })
      .fromTo(words, { opacity: DIM }, { opacity: 1, duration: FADE, ease: 'none', stagger: 1 })
      .to({}, { duration: HOLD });
  });
}
