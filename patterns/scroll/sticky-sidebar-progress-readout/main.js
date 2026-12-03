/**
 * Sticky sidebar progress readout.
 *
 * A sticky left column stays locked alongside a long-form article, updating overall reading
 * percentage, an SVG ring gauge, remaining reading time, the active chapter readout and
 * individual per-chapter completion bars as each section scrolls through the viewport.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TOTAL_MINUTES = 6; // estimated reading time for the full monograph
const ACTIVE_OFFSET = '42%'; // viewport depth where a chapter takes ownership of the sidebar
const RING_RADIUS = 26; // SVG progress ring radius matching the markup
// ---------------------------------------------------------------------------------------------

const article = document.querySelector('[data-article]');
const chapters = gsap.utils.toArray('[data-chapter]');
const tocItems = gsap.utils.toArray('[data-toc-item]');
const tocFills = gsap.utils.toArray('[data-toc-fill]');
const activeIndex = document.querySelector('[data-active-index]');
const activeTitle = document.querySelector('[data-active-title]');
const activeNote = document.querySelector('[data-active-note]');
const pctEl = document.querySelector('[data-pct]');
const etaEl = document.querySelector('[data-eta]');
const ring = document.querySelector('[data-ring]');

const circumference = 2 * Math.PI * RING_RADIUS;
ring.setAttribute('stroke-dasharray', String(circumference));
ring.setAttribute('stroke-dashoffset', String(circumference));

let currentIdx = -1;
function setActiveChapter(index) {
  if (index === currentIdx || !chapters[index]) return;
  currentIdx = index;
  const chapter = chapters[index];
  activeIndex.textContent = chapter.dataset.num;
  activeTitle.textContent = chapter.dataset.title;
  activeNote.textContent = chapter.dataset.note;
  tocItems.forEach((item, i) => item.classList.toggle('is-active', i === index));
}

// Overall article progress updates percentage, SVG ring and reading time remaining.
ScrollTrigger.create({
  trigger: article,
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    const p = self.progress;
    const pct = Math.round(p * 100);
    pctEl.textContent = `${String(pct).padStart(2, '0')}%`;
    const mins = Math.ceil((1 - p) * TOTAL_MINUTES);
    etaEl.textContent = pct >= 99 ? 'Article complete' : `${mins} min remaining`;
    ring.setAttribute('stroke-dashoffset', String(circumference * (1 - p)));
  },
});

// Per-chapter triggers track both active chapter ownership and each chapter's mini fill bar.
chapters.forEach((chapter, index) => {
  const fill = tocFills[index];
  gsap.set(fill, { scaleX: 0 });

  ScrollTrigger.create({
    trigger: chapter,
    start: `top ${ACTIVE_OFFSET}`,
    end: `bottom ${ACTIVE_OFFSET}`,
    onEnter: () => setActiveChapter(index),
    onEnterBack: () => setActiveChapter(index),
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
    },
    onLeave: () => gsap.set(fill, { scaleX: 1 }),
    onLeaveBack: () => gsap.set(fill, { scaleX: 0 }),
  });
});

setActiveChapter(0);
