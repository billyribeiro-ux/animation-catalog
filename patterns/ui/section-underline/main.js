/**
 * Section underline. Every title carries a rule that is already styled and simply scaled to
 * zero width. The moment the title enters the viewport the rule draws from the left on a long
 * out-curve; scroll back above the start line and it withdraws, ready to draw again.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.1; // seconds for a rule to draw
const EASE = 'expo.out';
const START = 'top 82%'; // a title draws once its top rises past this line
const UNDRAW = true; // scroll back above the line and the rule withdraws; false keeps it drawn
// ---------------------------------------------------------------------------------------------

// Under reduced motion every rule is simply there (see the .reduced rule in the stylesheet).
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) document.documentElement.classList.add('reduced');

document.fonts.ready.then(() => {
  if (reduced) return;
  gsap.utils.toArray('[data-underline]').forEach((title) => {
    gsap.to(title.querySelector('.rule'), {
      scaleX: 1,
      duration: DURATION,
      ease: EASE,
      scrollTrigger: {
        trigger: title,
        start: START,
        toggleActions: UNDRAW ? 'play none none reverse' : 'play none none none',
      },
    });
  });
});
