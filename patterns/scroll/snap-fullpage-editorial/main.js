/**
 * Full-viewport editorial slides under crisp CSS scroll-snap. The root carries
 * scroll-snap-type: y mandatory and every slide is exactly one viewport tall, so paging is
 * stepwise and never rests between slides. An IntersectionObserver marks a slide "at rest"
 * once it fills most of the viewport, and that class triggers the entry cues: captions fade
 * up and headlines rise out of their own overflow-hidden clip windows.
 */

// --- Tunables ---------------------------------------------------------------------------------
const THRESHOLD = 0.55; // visibility ratio at which a slide counts as at rest
// ---------------------------------------------------------------------------------------------

const watcher = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      entry.target.classList.toggle('is-in', entry.intersectionRatio >= THRESHOLD);
    }
  },
  { threshold: [0, THRESHOLD, 0.9] }
);
document.querySelectorAll('.slide').forEach((slide) => watcher.observe(slide));
