/**
 * Scroll reveals with an IntersectionObserver and CSS transitions only.
 *
 * The observer adds one class when a block crosses into the viewport. Everything that moves is a
 * CSS transition on the block's children: text rises, pictures uncover from a clip-path, rules
 * draw in. Each child carries a --i index so the delays form a stagger.
 */

// --- Tunables ---------------------------------------------------------------------------------
const THRESHOLD = 0.15; // share of a block that must be visible before it reveals
const ROOT_MARGIN = '0px 0px -8% 0px'; // a shorter bottom edge: reveal once a block is comfortably inside
const ONCE = true; // reveal only the first time; false replays whenever a block leaves and returns
// ---------------------------------------------------------------------------------------------

const observer = new IntersectionObserver(
  (entries, self) => {
    for (const entry of entries) {
      entry.target.classList.toggle('is-in', entry.isIntersecting);
      if (ONCE && entry.isIntersecting) self.unobserve(entry.target);
    }
  },
  { threshold: THRESHOLD, rootMargin: ROOT_MARGIN }
);

document.querySelectorAll('[data-io]').forEach((block) => {
  if (block.dataset.io !== 'self') {
    [...block.children].forEach((child, index) => child.style.setProperty('--i', index));
  }
  observer.observe(block);
});
