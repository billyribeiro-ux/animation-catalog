/**
 * Letter cascade on scroll. Each statement is split into characters inside line masks; a
 * scrubbed timeline drops every letter into place one after another as the block crosses the
 * viewport, so the scroll drives the sequence forwards and backwards.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const DROP = 135; // percent of the character's height it falls from, above its line
const TILT = -40; // degrees the letter is tipped at the start of its fall
const DURATION = 0.9; // relative time one letter takes (the scroll scrub stretches it)
const STAGGER = 0.028; // relative time between letters
const EASE = 'power3.out';
const START = 'top bottom'; // the cascade begins as the block enters the viewport
const END = 'top 25%'; // scroll position where the last letter settles
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.fonts.ready.then(() => {
  document.querySelectorAll('[data-cascade]').forEach((element) => {
    if (reduced) return;
    SplitText.create(element, {
      type: 'chars,lines',
      mask: 'lines',
      autoSplit: true,
      onSplit(self) {
        return gsap.fromTo(
          self.chars,
          { yPercent: -DROP, rotationX: TILT, autoAlpha: 0, transformOrigin: '50% 0%' },
          {
            yPercent: 0,
            rotationX: 0,
            autoAlpha: 1,
            ease: EASE,
            duration: DURATION,
            stagger: STAGGER,
            scrollTrigger: { trigger: element, start: START, end: END, scrub: true },
          }
        );
      },
    });
  });
});
