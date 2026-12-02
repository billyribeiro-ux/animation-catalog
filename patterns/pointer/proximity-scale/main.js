/**
 * Proximity scale, dock style: each icon grows by its distance from the pointer, most under it
 * and less further out, and because the row is laid out as it grows the neighbours are pushed
 * aside. The label of the nearest icon shows above it. Mouse-only decoration: the links work
 * without it and keep their own focus style.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RANGE = 150; // px either side of an icon's centre where it still responds
const PEAK = 1.62; // size of the icon under the pointer, as a multiple of its resting size
const FOLLOW = 0.22; // seconds an icon takes to reach its new size
const FOLLOW_EASE = 'power3.out';
const LABEL_AT = 0.45; // intensity from which an icon's label is shown (0 at the range's edge, 1 under it)
// ---------------------------------------------------------------------------------------------

const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const dock = document.querySelector('[data-dock]');
const items = [...dock.querySelectorAll('.dock__item')];

if (finePointer && !reducedMotion) {
  // A mirrored, inert copy sits right under the dock as its reflection and grows with it.
  const reflection = dock.cloneNode(true);
  reflection.classList.add('dock--reflection');
  reflection.removeAttribute('data-dock');
  reflection.setAttribute('aria-hidden', 'true');
  reflection.inert = true;
  dock.after(reflection);
  const mirrors = [...reflection.querySelectorAll('.dock__item')];

  const rest = items.map((item) => item.getBoundingClientRect().width);
  const follow = { duration: FOLLOW, ease: FOLLOW_EASE };
  const movers = [...items, ...mirrors].map((element) => ({
    width: gsap.quickTo(element, 'width', follow),
    height: gsap.quickTo(element, 'height', follow),
  }));
  const clamp01 = gsap.utils.clamp(0, 1);
  let active = false;

  const settle = () => {
    if (!active) return;
    active = false;
    movers.forEach((mover, index) => {
      const size = rest[index % items.length];
      mover.width(size);
      mover.height(size);
    });
    items.forEach((item) => item.classList.remove('is-near'));
  };

  // Tracked on the document: an icon at the dock's edge answers a pointer still outside it.
  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse') return;
      const box = dock.getBoundingClientRect();
      const near =
        event.clientX > box.left - RANGE &&
        event.clientX < box.right + RANGE &&
        event.clientY > box.top - RANGE &&
        event.clientY < box.bottom + RANGE;
      if (!near) return settle();
      active = true;
      items.forEach((item, index) => {
        const rect = item.getBoundingClientRect();
        const distance = Math.abs(event.clientX - (rect.left + rect.width / 2));
        const intensity = Math.sin(clamp01(1 - distance / RANGE) * (Math.PI / 2));
        const size = rest[index] * (1 + (PEAK - 1) * intensity);
        movers[index].width(size);
        movers[index].height(size);
        movers[items.length + index].width(size);
        movers[items.length + index].height(size);
        item.classList.toggle('is-near', intensity > LABEL_AT);
      });
    },
    { passive: true },
  );

  // Leaving the window sends no further move.
  document.documentElement.addEventListener('pointerleave', settle);
}
