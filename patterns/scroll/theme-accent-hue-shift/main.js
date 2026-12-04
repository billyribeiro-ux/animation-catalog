/**
 * Theme accent hue shift. Each chapter carries its accent in a data attribute; an
 * IntersectionObserver watching the viewport's middle band applies it to the root, and the
 * @property-registered transition retints everything that uses var(--accent) in one motion —
 * numerals, rules, the rail, the marker chip and the page's background wash.
 */

// --- Tunables ---------------------------------------------------------------------------------
const BAND = '-44% 0px -44% 0px'; // viewport band (rootMargin) that decides the active chapter
const TINT = '7%'; // share of the accent mixed into the page background wash
// ---------------------------------------------------------------------------------------------

const root = document.documentElement;
root.style.setProperty('--tint', TINT);

const chapters = [...document.querySelectorAll('[data-chapter]')];
const rails = [...document.querySelectorAll('[data-rail]')];
const markerNum = document.querySelector('[data-marker-num]');
const markerName = document.querySelector('[data-marker-name]');
const fill = document.querySelector('[data-fill]');
let active = -1;

function apply(index) {
  if (index === active || index < 0) return;
  active = index;
  const chapter = chapters[index];
  root.style.setProperty('--accent', chapter.dataset.accent);
  markerNum.textContent = chapter.dataset.num;
  markerName.textContent = chapter.dataset.name;
  rails.forEach((item, i) => item.classList.toggle('on', i === index));
}

const watcher = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) apply(chapters.indexOf(entry.target));
    }
  },
  { rootMargin: BAND, threshold: 0 }
);
chapters.forEach((chapter) => watcher.observe(chapter));

const onScroll = () => {
  const max = root.scrollHeight - window.innerHeight;
  fill.style.transform = `scaleX(${max > 0 ? window.scrollY / max : 0})`;
};
window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', onScroll);
apply(0);
onScroll();
