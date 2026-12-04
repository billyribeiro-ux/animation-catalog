/**
 * Split-flap reveal on the X axis. Each block is split into characters that sit on small
 * mechanical tiles; on entry every tile flips forward from -90 degrees around its bottom
 * hinge into place, one tile after another, like a mechanical message board.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const FLIP_FROM = -90; // degrees a tile starts rotated around the X axis
const PERSPECTIVE = 620; // px perspective per tile; smaller is more dramatic
const DURATION = 0.62; // seconds for one tile to swing into place
const STAGGER = 0.07; // seconds between successive tiles; larger reads more mechanical
const HINGE = '50% 100%'; // bottom edge of the tile acts as the hinge
const START = 'top 85%'; // when a block begins revealing on entry
// ---------------------------------------------------------------------------------------------

document.fonts.ready.then(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.querySelectorAll('[data-reveal]').forEach((element) => {
    const split = SplitText.create(element, {
      type: 'chars,words', // words stay unbroken, so multi-line headings wrap at spaces
      onSplit(self) {
        self.chars.forEach((char) => char.classList.add('flap'));
        return gsap.fromTo(
          self.chars,
          { rotationX: FLIP_FROM, transformPerspective: PERSPECTIVE, transformOrigin: HINGE },
          {
            rotationX: 0,
            duration: DURATION,
            ease: 'power2.out',
            stagger: STAGGER,
            scrollTrigger: { trigger: element, start: START, once: true },
          }
        );
      },
    });
    if (reduced) split.revert();
  });
});
