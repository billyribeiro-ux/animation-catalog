/**
 * Quote reveal. The pull quote is split into words that sit as a faint ghost until scroll
 * brightens them one after another to full ink; the attribution then arrives last — rule
 * draws, name rises, role follows. One scrubbed timeline of duration 1 drives the sequence.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the sequence lags behind the scroll
const GHOST = 0.16; // ghost opacity of the words before they are read
const WORD_END = 0.62; // timeline position where the last word reaches full ink
const WORD_DUR = 0.22; // timeline length of one word's brightening
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const quote = document.querySelector('[data-quote]');
const rule = document.querySelector('[data-rule]');
const name = document.querySelector('[data-name]');
const role = document.querySelector('[data-role]');

document.fonts.ready.then(() => {
  const split = SplitText.create(quote, { type: 'words' });
  const words = split.words;

  // Starting states live outside the timeline: ghost words, hidden attribution.
  gsap.set(words, { opacity: GHOST, y: 8 });
  gsap.set(rule, { autoAlpha: 0, scaleX: 0 });
  gsap.set([name, role], { autoAlpha: 0, y: 12 });

  const timeline = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: track,
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
  });
  const each = (WORD_END - WORD_DUR) / Math.max(1, words.length - 1);
  timeline.to(words, { opacity: 1, y: 0, duration: WORD_DUR, stagger: each }, 0);
  timeline.to(rule, { autoAlpha: 1, scaleX: 1, duration: 0.12, ease: 'power2.out' }, 0.66);
  timeline.to(name, { autoAlpha: 1, y: 0, duration: 0.14, ease: 'power2.out' }, 0.78);
  timeline.to(role, { autoAlpha: 1, y: 0, duration: 0.14, ease: 'power2.out' }, 0.86);
});
