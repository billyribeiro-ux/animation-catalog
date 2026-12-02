/**
 * Tracking expand. The headline is split into characters once the fonts are ready; each one
 * slides outward from the centre by its index times a spread value, which is what letter-spacing
 * does but on transforms, with the middle of the word pinned. The weight lightens as it opens.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the word lags behind the scroll
const FILL = 0.9; // share of the stage width the word spans when fully open
const WEIGHT_START = 800; // font weight while the word is closed
const WEIGHT_END = 300; // font weight when it is fully open
const SUB_AT = 0.55; // where the line under the word starts to appear
const TIGHT = -0.04; // letter-spacing of the closed word, in em (matches the stylesheet)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const word = document.querySelector('[data-word]');
const readout = document.querySelector('[data-readout]');
const signed = (value) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(2)}em`;

document.fonts.ready.then(() => {
  SplitText.create(word, {
    type: 'chars',
    onSplit(self) {
      const chars = self.chars;
      // Room to open: the stage width minus the word's own closed width, shared between the gaps.
      const spread = () => (stage.clientWidth * FILL - word.offsetWidth) / (chars.length - 1);
      const tracking = (progress) => TIGHT + (progress * spread()) / parseFloat(getComputedStyle(word).fontSize);
      gsap.set(word, { fontWeight: WEIGHT_START });

      return gsap
        .timeline({
          scrollTrigger: {
            trigger: '[data-track]',
            start: 'top top',
            end: 'bottom bottom',
            scrub: SCRUB,
            invalidateOnRefresh: true,
            onUpdate(self) {
              readout.textContent = signed(tracking(self.progress));
            },
          },
        })
        .to(chars, { x: (i) => (i - (chars.length - 1) / 2) * spread(), duration: 1, ease: 'none' }, 0)
        .to(word, { fontWeight: WEIGHT_END, duration: 1, ease: 'none' }, 0)
        .fromTo('[data-sub]', { autoAlpha: 0, y: 22 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' }, SUB_AT);
    },
  });
});
