/**
 * Inline bento expansion with FLIP. Every tile owns an explicit grid area; expanding swaps the
 * grid to its expanded arrangement, where the tapped tile spans two columns and two rows and
 * its neighbours take new cells. Flip.from records the before-rects and animates every tile
 * into its after-rect, so the tile grows in place while the rest slide out of the way. The
 * vacated cell becomes a dashed "next study" slot, and the expanded tile reveals a case
 * summary. A second tap settles everything back.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const MOVE = 1.6; // seconds for the reflow
const EASE = 'power3.inOut';
const MORE_DELAY = 0.6; // seconds after the click before summaries arrive
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const tiles = [...grid.querySelectorAll('[data-tile]')];
const expandable = grid.querySelector('[data-expand]');
const more = expandable.querySelector('[data-more]');
const slot = grid.querySelector('[data-slot]');

let expanded = false;

gsap.set(more, { autoAlpha: 0 });

expandable.addEventListener('click', () => {
  expanded = !expanded;
  const state = Flip.getState(tiles);

  expandable.classList.toggle('expanded', expanded);
  grid.classList.toggle('is-expanded', expanded);
  expandable.style.zIndex = 6;

  Flip.from(state, {
    duration: MOVE,
    ease: EASE,
    onComplete() {
      expandable.style.zIndex = '';
    },
  });

  if (expanded) {
    gsap.fromTo(
      slot,
      { autoAlpha: 0, scale: 0.96 },
      { autoAlpha: 1, scale: 1, duration: 0.7, delay: MORE_DELAY - 0.2, ease: 'power2.out', overwrite: 'auto' }
    );
    gsap.fromTo(
      more,
      { autoAlpha: 0, y: 16 },
      { autoAlpha: 1, y: 0, duration: 0.7, delay: MORE_DELAY, ease: 'power3.out', overwrite: 'auto' }
    );
  } else {
    gsap.to(more, {
      autoAlpha: 0,
      y: 16,
      duration: 0.25,
      ease: 'power2.in',
      overwrite: 'auto',
      onComplete() {
        gsap.set(more, { y: 0 });
      },
    });
    gsap.to(slot, { autoAlpha: 0, scale: 0.96, duration: 0.3, overwrite: 'auto' });
  }
});
