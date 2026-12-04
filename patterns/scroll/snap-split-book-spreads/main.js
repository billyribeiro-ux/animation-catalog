/**
 * Full-screen two-page magazine spreads under CSS scroll-snap. The root snaps
 * section-by-section, each spread is exactly one viewport tall, and once a spread rests it
 * plays its folio transition: the folio numbers roll up out of clipped slots, running heads
 * sit, and both pages ease outward from the binding so the spread feels opened rather than
 * scrolled into place.
 */

// --- Tunables ---------------------------------------------------------------------------------
const THRESHOLD = 0.55; // visibility ratio at which a spread counts as at rest
// ---------------------------------------------------------------------------------------------

const watcher = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      entry.target.classList.toggle('is-in', entry.intersectionRatio >= THRESHOLD);
    }
  },
  { threshold: [0, THRESHOLD, 0.9] }
);
document.querySelectorAll('.spread').forEach((spread) => watcher.observe(spread));
