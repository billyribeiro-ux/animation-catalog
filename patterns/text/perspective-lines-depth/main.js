/**
 * Perspective lines depth: the lines of a pinned headline start on one flat plane. Scrolling
 * slides each line along the Z axis, away from the plane's centre line: the first comes
 * toward the viewer, the last recedes and fades, with one shared vanishing point.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const DEPTH = 260; // pixels each line steps along Z away from the centre line
const SCRUB = 0.6; // seconds the lines lag behind the scroll
const FAR_FADE = 0.3; // opacity of the line that ends up deepest
const TRACK = 3; // viewport heights the pinned section spans
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
document.querySelector('.stage').style.height = `${TRACK * 100}vh`;

document.fonts.ready.then(() => {
  if (reduced) return;
  SplitText.create('.title', {
    type: 'lines',
    autoSplit: true,
    onSplit(self) {
      const middle = (self.lines.length - 1) / 2;
      const behind = (index) => Math.max(0, index - middle) / middle;
      return gsap.fromTo(
        self.lines,
        { z: 0, opacity: 1 },
        {
          z: (index) => (middle - index) * DEPTH,
          opacity: (index) => 1 - behind(index) * (1 - FAR_FADE),
          duration: 1,
          ease: 'none',
          scrollTrigger: { trigger: '.stage', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
        },
      );
    },
  });
});
