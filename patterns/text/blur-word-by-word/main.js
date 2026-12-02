/**
 * Blur word by word: a passage is split into words after the fonts are ready. The section stays
 * pinned while a scrubbed timeline brings each word from blurred and faint to sharp, in reading
 * order, so the scroll decides how far the reader has got.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.4; // seconds the words lag behind the scroll
const BLUR = 9; // pixels of blur on an unread word
const FADED = 0.2; // opacity of an unread word
const DURATION = 0.6; // timeline time for one word to come into focus
const STAGGER = 0.05; // timeline time between words
const TRACK = 3.2; // viewport heights the pinned section spans
// ---------------------------------------------------------------------------------------------

const read = document.querySelector('.read');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
document.querySelector('.stage').style.height = `${TRACK * 100}vh`;

document.fonts.ready.then(() => {
  const { words } = SplitText.create('.passage', { type: 'words' });
  document.querySelector('.total').textContent = ` / ${words.length}`;
  if (reduced) return;

  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: '.stage',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate: (self) => {
        read.textContent = Math.round(self.progress * words.length);
      },
    },
  });
  tl.fromTo(
    words,
    { opacity: FADED, filter: `blur(${BLUR}px)` },
    { opacity: 1, filter: 'blur(0px)', duration: DURATION, stagger: STAGGER, ease: 'none' },
  ).fromTo('.rail i', { scaleX: 0 }, { scaleX: 1, ease: 'none', duration: tl.duration() }, 0);
});
