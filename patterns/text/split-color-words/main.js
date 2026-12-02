/**
 * Split color words. The statement is split into words; alternating words start in ink and
 * accent, and a scrubbed timeline sweeps a wave across the sentence that trades each word's
 * color for its opposite. At the end of the scroll the alternation is inverted.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the color wave lags behind the scroll
const INK = '#171410'; // base text color
const ACCENT = '#c2410c'; // alternate color traded with the base
const SWAP_SHARE = 0.78; // fraction of the scroll range the wave takes
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const statement = document.querySelector('[data-statement]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

document.fonts.ready.then(() => {
  const split = SplitText.create(statement, { type: 'words' });
  const words = split.words;

  // Alternating start colors, stored so the swap can compute each word's opposite.
  words.forEach((word, index) => {
    word.dataset.parity = index % 2 ? 'odd' : 'even';
  });
  gsap.set(words, { color: (i) => (i % 2 ? ACCENT : INK) });

  // One timeline, total duration 1, so scroll progress maps onto the whole wave.
  const each = SWAP_SHARE / Math.max(1, words.length - 1);
  const timeline = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: track,
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
        gsap.set(fill, { scaleX: self.progress });
      },
    },
  });
  timeline.to(
    words,
    {
      color: (i) => (i % 2 ? INK : ACCENT),
      duration: 1 - SWAP_SHARE,
      stagger: each,
    },
    0
  );
});
