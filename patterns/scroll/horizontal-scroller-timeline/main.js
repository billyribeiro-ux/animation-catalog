/**
 * Scroll mirror. The row is a real scroll container and the source of its own named scroll
 * timeline (--row): the progress rail, the counter, the edge fades and the backdrop word are all
 * CSS animations bound to it. This script only copies the page's vertical progress into the row, so
 * a wheel, the scrollbar and a programmatic window.scrollTo() all drive it. It animates nothing.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MIRROR = true; // copy the page's vertical progress into the row; false leaves the row to swipes
// ---------------------------------------------------------------------------------------------

const row = document.querySelector('[data-row]');
const page = document.scrollingElement;

function mirror() {
  const pageRange = page.scrollHeight - window.innerHeight;
  const rowRange = row.scrollWidth - row.clientWidth;
  row.scrollLeft = pageRange > 0 ? (window.scrollY / pageRange) * rowRange : 0;
}

if (MIRROR) {
  window.addEventListener('scroll', mirror, { passive: true });
  window.addEventListener('resize', mirror);
  mirror();
}
