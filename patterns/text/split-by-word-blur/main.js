/**
 * Blur-to-focus scrub: a sticky paragraph is split into words and every word starts as a soft
 * ghost. Scroll progress is scrubbed into a sequential stagger, so words sharpen one after
 * another in reading order while a counter reports how much has come into focus.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the sharpening lags behind the scroll
const BLUR = 7; // start blur radius, in px
const GHOST = 0.16; // opacity of a word before it sharpens
const WORD_WINDOW = 0.32; // share of the scroll in which a single word finishes sharpening
// ---------------------------------------------------------------------------------------------

const paragraph = document.querySelector('[data-ghost]');
const count = document.querySelector('[data-count]');
const fill = document.querySelector('[data-fill]');

document.fonts.ready.then(() => {
  const split = SplitText.create(paragraph, { type: 'words' });
  const words = split.words;
  const total = words.length;
  const stagger = (1 - WORD_WINDOW) / Math.max(1, total - 1);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const apply = (progress) => {
    const done = Math.max(0, Math.min(total, Math.floor((progress - WORD_WINDOW) / stagger) + 1));
    count.textContent = `${String(done).padStart(3, '0')} / ${String(total).padStart(3, '0')}`;
    gsap.set(fill, { scaleX: progress });
  };

  gsap.set(words, { filter: `blur(${BLUR}px)`, opacity: GHOST });

  if (reduced) {
    gsap.set(words, { filter: 'blur(0px)', opacity: 1 });
    apply(1);
    return;
  }

  gsap
    .timeline({
      scrollTrigger: {
        trigger: '[data-track]',
        start: 'top top',
        end: 'bottom bottom',
        scrub: SCRUB,
        onUpdate(self) {
          apply(self.progress);
        },
      },
    })
    .to(
      words,
      {
        filter: 'blur(0px)',
        opacity: 1,
        ease: 'none',
        duration: WORD_WINDOW,
        stagger,
      },
      0
    );

  apply(0);
});
