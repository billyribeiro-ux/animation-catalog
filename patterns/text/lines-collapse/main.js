/**
 * Lines collapse: a pinned headline starts with its lines pushed apart. Scrolling pulls them
 * back together and past their natural spacing, so the lines overprint one another.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const SPREAD = 74; // pixels the outer lines start away from their natural position
const OVERLAP = 54; // pixels the lines end up past their natural spacing, overprinting
const SCRUB = 0.6; // seconds the lines lag behind the scroll
const TRACK = 3.4; // viewport heights the pinned section spans
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
document.querySelector('.stage').style.height = `${TRACK * 100}vh`;
// Pixels each line sits from the block's centre: index 0 moves up, the last one down.
const offset = (gap) => (index, _target, targets) => (index - (targets.length - 1) / 2) * gap;

document.fonts.ready.then(() => {
  if (reduced) return;
  SplitText.create('.title', {
    type: 'lines',
    linesClass: 'ln',
    autoSplit: true,
    onSplit(self) {
      return gsap.fromTo(
        self.lines,
        { y: offset(SPREAD) },
        {
          y: offset(-OVERLAP),
          duration: 1,
          ease: 'none',
          scrollTrigger: { trigger: '.stage', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
        },
      );
    },
  });
});
