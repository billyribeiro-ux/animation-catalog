/**
 * Smooth scrolling without a library.
 *
 * The page lives in a fixed layer and a spacer keeps the document's real height, so the native
 * scrollbar, keyboard scrolling and window.scrollTo all keep working. Each frame the layer eases
 * toward window.scrollY instead of snapping to it; that easing is the whole of the smoothing.
 *
 * Fixed and sticky chrome must stay outside the layer: a transformed ancestor becomes the
 * containing block for those children, so inside it they would scroll away with the content.
 */

// --- Tunables ---------------------------------------------------------------------------------
const EASE = 11; // per second; larger is snappier. Time-based, so the feel survives low frame rates
const SNAP = 0.05; // px; closer than this to the target, land exactly on it
// ---------------------------------------------------------------------------------------------

const content = document.querySelector('[data-content]');
const spacer = document.querySelector('[data-spacer]');
const fill = document.querySelector('[data-progress]');
const percent = document.querySelector('[data-percent]');
const chapter = document.querySelector('[data-chapter]');
const sections = [...document.querySelectorAll('[data-chapter-name]')];

let limit = 0; // furthest the page can scroll

// The spacer is exactly as tall as the fixed layer, whenever that layer changes.
const measure = () => {
  const height = content.offsetHeight;
  spacer.style.height = `${height}px`;
  limit = Math.max(0, height - window.innerHeight);
};
new ResizeObserver(measure).observe(content);
window.addEventListener('resize', measure);
measure();

let current = window.scrollY; // where the layer is drawn; eased toward scrollY every frame
let last = performance.now();
let shownPercent = -1;
let shownChapter = '';

function frame(now) {
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  const target = window.scrollY;
  current += (target - current) * (1 - Math.exp(-EASE * dt));
  if (Math.abs(target - current) < SNAP) current = target;
  content.style.transform = `translate3d(0, ${-current.toFixed(2)}px, 0)`;

  // The meter reads the eased value, so it moves with what the visitor sees rather than with
  // the raw scroll position.
  const progress = limit > 0 ? current / limit : 0;
  const percentNow = Math.round(progress * 100);
  if (percentNow !== shownPercent) {
    shownPercent = percentNow;
    percent.textContent = String(percentNow).padStart(3, '0');
    fill.style.transform = `scaleX(${progress.toFixed(4)})`;
  }
  const line = current + window.innerHeight * 0.4;
  const active = sections.findLast((section) => section.offsetTop <= line) ?? sections[0];
  if (active.dataset.chapterName !== shownChapter) {
    shownChapter = active.dataset.chapterName;
    chapter.textContent = `${String(sections.indexOf(active) + 1).padStart(2, '0')} · ${shownChapter}`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
