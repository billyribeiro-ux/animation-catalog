/**
 * Directional reveal. Every block owns one ScrollTrigger that spans its whole passage through the
 * viewport. Entering from below plays the "descending" entrance; coming back into view from
 * above plays the "ascending" one. Blocks that have scrolled off the top are reset to the
 * ascending start pose, so the next time they appear they arrive from the direction the reader
 * is travelling. Staggers run in reading order going down and in reverse coming back up.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1; // seconds for one block to arrive
const STAGGER = 0.1; // seconds between the members of a group (data-delay="0", "1", "2"...)
const TRAVEL = 90; // px a picture travels; text travels 70% of this, sideways
const EASE = 'power3.out';
const PICTURE_START = 'top 94%'; // when a picture begins to arrive
const TEXT_START = 'top 88%'; // when a text block begins to arrive
// ---------------------------------------------------------------------------------------------

// Where each kind of block starts, for each direction of travel.
const ENTER = {
  down: { picture: { y: TRAVEL }, text: { x: -TRAVEL * 0.7 } },
  up: { picture: { y: -TRAVEL, scale: 0.94 }, text: { x: TRAVEL * 0.7 } },
};
const blocks = gsap.utils.toArray('[data-reveal]');
const way = document.querySelector('[data-way]');
const label = document.querySelector('[data-label]');

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  way.remove(); // everything stays visible, no entrances
} else {
  document.fonts.ready.then(() => {
    blocks.forEach((block) => {
      const kind = block.dataset.reveal;
      const step = Number(block.dataset.delay || 0);
      const group = block.closest('[data-group]');
      const last = group ? group.querySelectorAll('[data-reveal]').length - 1 : 0;

      const show = (direction) =>
        gsap.fromTo(
          block,
          { autoAlpha: 0, ...ENTER[direction][kind] },
          {
            autoAlpha: 1,
            x: 0,
            y: 0,
            scale: 1,
            duration: DURATION,
            ease: EASE,
            overwrite: true,
            delay: direction === 'down' ? step * STAGGER : (last - step) * STAGGER,
          },
        );

      gsap.set(block, { autoAlpha: 0, ...ENTER.down[kind] });
      ScrollTrigger.create({
        trigger: block,
        start: kind === 'picture' ? PICTURE_START : TEXT_START,
        end: 'bottom top',
        onEnter: () => show('down'),
        onLeave: () => gsap.set(block, { autoAlpha: 0, ...ENTER.up[kind] }), // fully off the top
        onEnterBack: () => show('up'),
      });
    });

    // The corner arrow flips with the last direction the page moved.
    ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate(self) {
        const up = self.direction < 0;
        way.classList.toggle('is-up', up);
        label.textContent = up ? 'Scrolling up' : 'Scrolling down';
      },
    });
  });
}
