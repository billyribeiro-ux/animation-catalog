/**
 * Kerning compression lockup.
 *
 * A serif display word starts with 0.42em of air between its letters. A scrubbed timeline
 * compresses the tracking into a tight editorial lockup while a hairline rule under the word
 * follows the measure inward — its end width is measured from the word itself, so the rule
 * hugs the closed lockup exactly. A small caption lands once the word has closed, and the
 * readout reports the live tracking value.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_WIDE_EM = 0.42; // starting letter-spacing, em
const TRACK_TIGHT_EM = -0.02; // ending letter-spacing, em
const COMPRESS_SPAN = 0.8; // timeline seconds the compression occupies
const SCRUB = 0.6; // seconds the compression lags behind the scroll
// ---------------------------------------------------------------------------------------------

const word = document.querySelector('[data-word]');
const rule = document.querySelector('[data-rule]');
const caption = document.querySelector('[data-caption]');
const readout = document.querySelector('[data-readout]');

document.fonts.ready.then(() => {
  // Measure both states so the hairline can hug the closed lockup exactly. The left padding
  // mirrors the tracking so the word stays optically centred as its trailing space changes.
  const padFor = (track) => `${Math.max(0, track)}em`;
  word.style.letterSpacing = `${TRACK_TIGHT_EM}em`;
  word.style.paddingLeft = padFor(TRACK_TIGHT_EM);
  const tightWidth = word.getBoundingClientRect().width;
  word.style.letterSpacing = `${TRACK_WIDE_EM}em`;
  word.style.paddingLeft = padFor(TRACK_WIDE_EM);
  const wideWidth = word.getBoundingClientRect().width;

  gsap.set(word, { letterSpacing: `${TRACK_WIDE_EM}em`, paddingLeft: padFor(TRACK_WIDE_EM) });
  gsap.set(rule, { width: Math.max(1, Math.min(wideWidth, window.innerWidth * 0.9)) });
  gsap.set(caption, { autoAlpha: 0, y: 16 });

  const timeline = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      onUpdate(self) {
        const p = gsap.utils.clamp(0, 1, self.progress / COMPRESS_SPAN);
        const track = TRACK_WIDE_EM + (TRACK_TIGHT_EM - TRACK_WIDE_EM) * p;
        readout.textContent = `tracking ${track >= 0 ? '+' : '-'}${Math.abs(track).toFixed(3)}em`;
      },
    },
  });

  timeline.to(word, {
    letterSpacing: `${TRACK_TIGHT_EM}em`,
    paddingLeft: padFor(TRACK_TIGHT_EM),
    duration: COMPRESS_SPAN,
  }, 0);
  timeline.to(rule, { width: tightWidth, duration: COMPRESS_SPAN }, 0);
  timeline.to(caption, { autoAlpha: 1, y: 0, duration: 0.15, ease: 'power2.out' }, COMPRESS_SPAN);
});
