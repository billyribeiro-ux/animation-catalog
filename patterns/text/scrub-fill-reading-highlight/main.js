/**
 * Reading highlight. The paragraph is split into words after the fonts are ready, every
 * word is dimmed to a whisper, and a scrubbed timeline hands the light from word to word as
 * the block passes through the viewport. Key clauses take the accent colour instead of ink.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const DIM = '#cbc3b2'; // resting colour of an unread word
const INK = '#211b12'; // colour of a lit word
const ACCENT = '#a84b22'; // colour of lit words inside <em>
const START = 'top 78%'; // when the paragraph begins to light up
const END = 'bottom 52%'; // scroll position where the last word is lit
const SCRUB = 0.6; // seconds the light lags behind the scroll
const STAGGER = 0.004; // seconds between neighbouring words
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const para = document.querySelector('[data-reading]');
const count = document.querySelector('[data-count]');
const total = document.querySelector('[data-total]');
let split = null;
let tween = null;

const build = () => {
  if (tween) {
    if (tween.scrollTrigger) tween.scrollTrigger.kill();
    tween.kill();
  }
  if (split) split.revert();

  split = SplitText.create(para, { type: 'words' });
  const words = split.words;
  total.textContent = String(words.length).padStart(3, '0');
  gsap.set(words, { color: DIM });

  tween = gsap.to(words, {
    color: (i, el) => (el.closest('em') ? ACCENT : INK),
    ease: 'none',
    duration: 1,
    stagger: STAGGER,
    scrollTrigger: {
      trigger: para,
      start: START,
      end: END,
      scrub: SCRUB,
      onUpdate(self) {
        count.textContent = String(Math.round(self.progress * words.length)).padStart(3, '0');
      },
    },
  });
};

if (reduced) {
  document.fonts.ready.then(() => {
    para.style.color = INK;
    total.textContent = String(para.textContent.trim().split(/\s+/).length).padStart(3, '0');
    count.textContent = total.textContent;
  });
} else {
  document.fonts.ready.then(build);
  let rT;
  window.addEventListener('resize', () => {
    clearTimeout(rT);
    rT = setTimeout(build, 250);
  });
}
