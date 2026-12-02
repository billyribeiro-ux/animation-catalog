/**
 * Clip-path reveal. Each group of content plays a small timeline when it enters the viewport.
 * Lines of type are uncovered by a slanted edge sweeping from left to right (a four-point
 * polygon), while whole blocks and photographs open with the same slant; a photograph also
 * settles from a slight zoom. Leaving upwards rewinds the group so it replays on re-entry.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
// Both ends of each polygon need the same number of points. The vertical overshoot keeps
// ascenders and descenders inside the clip on lines of type.
const LINE = {
  from: 'polygon(0% -20%, 0% -20%, -25% 120%, 0% 120%)',
  to: 'polygon(0% -20%, 125% -20%, 100% 120%, 0% 120%)',
};
const BLOCK = {
  from: 'polygon(0% 0%, 0% 0%, -28% 100%, 0% 100%)',
  to: 'polygon(0% 0%, 128% 0%, 100% 100%, 0% 100%)',
};
const LINES = { duration: 1.1, ease: 'power3.inOut', stagger: 0.16 }; // per line, and between lines
const BLOCKS = { duration: 1.5, ease: 'power4.inOut' };
const ZOOM = 1.3; // starting scale of a photograph; it settles to 1 as it opens
const START = 'top 78%'; // a group starts when its top crosses 78% of the viewport height
const TOGGLE = 'restart none none reverse'; // rewind on leaving upwards, replay on re-entry
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Without motion everything is simply visible.
if (!reduced) {
  document.fonts.ready.then(() => {
    gsap.utils.toArray('[data-clip-group]').forEach((group) => {
      const timeline = gsap.timeline({ scrollTrigger: { trigger: group, start: START, toggleActions: TOGGLE } });

      gsap.utils.toArray(group.querySelectorAll('[data-clip-lines]')).forEach((element) => {
        SplitText.create(element, {
          type: 'lines',
          linesClass: 'line',
          autoSplit: true,
          onSplit(self) {
            return timeline.fromTo(
              self.lines,
              { clipPath: LINE.from },
              { clipPath: LINE.to, duration: LINES.duration, ease: LINES.ease, stagger: LINES.stagger },
              Number(element.dataset.at ?? 0),
            );
          },
        });
      });

      gsap.utils.toArray(group.querySelectorAll('[data-clip-block]')).forEach((element) => {
        const at = Number(element.dataset.at ?? 0);
        timeline.fromTo(element, { clipPath: BLOCK.from }, { clipPath: BLOCK.to, duration: BLOCKS.duration, ease: BLOCKS.ease }, at);
        const image = element.querySelector('img');
        if (image) timeline.fromTo(image, { scale: ZOOM }, { scale: 1, duration: BLOCKS.duration + 0.6, ease: 'power3.out' }, at);
      });
    });
  });
}
