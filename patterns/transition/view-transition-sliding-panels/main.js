/**
 * View transitions sliding panels.
 *
 * Assigns distinct view-transition-name layers to the left copy panel, right media panel, and
 * persistent top bar. Each panel's ::view-transition-group clips overflow while pure CSS
 * keyframes slide outgoing and incoming snapshots in opposing vertical motion.
 */

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2150; // milliseconds for outgoing and incoming panels to cross
const EASING = 'cubic-bezier(0.55, 0.05, 0.45, 0.95)'; // symmetric slide curve
// ---------------------------------------------------------------------------------------------

const CHAPTERS = [
  {
    num: 'Chapter 01 · Geometry',
    title: 'Kinetic<br />Form',
    copy: 'Two independent view-transition groups slide in counter-motion beneath a locked navigation header, pairing editorial typography with architectural plates.',
    meta: 'Series A · 2026<br />Split Aperture',
    caption: 'Plate 01 · Concentric Arcs',
    cta: 'Next Chapter →',
  },
  {
    num: 'Chapter 02 · Cadence',
    title: 'Structural<br />Rhythm',
    copy: 'As the typography rises smoothly into view from below, the photographic plate descends from the upper edge so both halves stay anchored to the center seam.',
    meta: 'Series B · 2026<br />Counter Slide',
    caption: 'Plate 02 · Acoustic Louvers',
    cta: 'Next Chapter →',
  },
  {
    num: 'Chapter 03 · Material',
    title: 'Chromatic<br />Field',
    copy: 'Mineral tiles arranged on an isometric grid conclude the triptych. Step forward or reverse direction from the persistent bar to invert both panel trajectories.',
    meta: 'Series C · 2026<br />Final Volume',
    caption: 'Plate 03 · Mineral Mosaic',
    cta: 'Return to Chapter 01 →',
  },
];

const root = document.documentElement;
root.style.setProperty('--vt-duration', `${DURATION}ms`);
root.style.setProperty('--vt-ease', EASING);

const chapterNum = document.querySelector('[data-chapter-num]');
const titleEl = document.querySelector('[data-title]');
const copyEl = document.querySelector('[data-copy]');
const metaEl = document.querySelector('[data-meta]');
const captionEl = document.querySelector('[data-caption]');
const counterEl = document.querySelector('[data-counter]');
const nextBtn = document.querySelector('[data-next]');
const nextTopBtn = document.querySelector('[data-next-top]');
const prevBtn = document.querySelector('[data-prev]');
const images = [...document.querySelectorAll('[data-img]')];

let index = 0;
let busy = false;

function renderChapter(nextIndex) {
  const chapter = CHAPTERS[nextIndex];
  root.dataset.chapter = String(nextIndex);
  chapterNum.textContent = chapter.num;
  titleEl.innerHTML = chapter.title;
  copyEl.textContent = chapter.copy;
  metaEl.innerHTML = chapter.meta;
  captionEl.textContent = chapter.caption;
  nextBtn.textContent = chapter.cta;
  counterEl.textContent = `${String(nextIndex + 1).padStart(2, '0')} / 03`;
  images.forEach((img, idx) => img.classList.toggle('is-active', idx === nextIndex));
  index = nextIndex;
}

function go(delta) {
  if (busy) return;
  const nextIndex = (index + delta + CHAPTERS.length) % CHAPTERS.length;
  root.dataset.dir = delta >= 0 ? 'next' : 'prev';

  if (!document.startViewTransition) {
    renderChapter(nextIndex);
    return;
  }

  busy = true;
  const vt = document.startViewTransition(() => {
    renderChapter(nextIndex);
  });
  vt.finished.finally(() => {
    busy = false;
  });
}

nextBtn.addEventListener('click', () => go(1));
nextTopBtn.addEventListener('click', () => go(1));
prevBtn.addEventListener('click', () => go(-1));
