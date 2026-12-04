/**
 * Breadcrumb dock: a floating bottom dock tracks reading position. A breadcrumb names the
 * current chapter, a row of dots marks the chapters, a next-section jump points ahead, and a
 * hairline fill along the dock's base carries overall scroll progress. One global
 * ScrollTrigger drives all of it.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const PROBE = 0.4; // fraction of the viewport height used as the active-section line
const SWAP = 0.4; // seconds the breadcrumb label takes to swap
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const chapters = [...document.querySelectorAll('[data-chapter]')];
const current = document.querySelector('[data-current]');
const nextLabel = document.querySelector('[data-next-label]');
const nextArrow = document.querySelector('[data-next-arrow]');
const nextBtn = document.querySelector('[data-next]');
const dots = [...document.querySelectorAll('[data-dot]')];
const fill = document.querySelector('[data-fill]');

let active = -1;

function setChapter(index) {
  if (index === active) return;
  active = index;
  dots.forEach((dot, i) => dot.classList.toggle('is-active', i === index));
  current.textContent = chapters[index].dataset.title;
  gsap.fromTo(current, { yPercent: 60, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: SWAP, ease: EASE });
  const next = chapters[index + 1];
  nextLabel.textContent = next ? next.dataset.title : 'Back to top';
  nextArrow.textContent = next ? '↓' : '↑';
}

function update() {
  const line = window.scrollY + window.innerHeight * PROBE;
  let index = 0;
  chapters.forEach((section, i) => {
    if (section.offsetTop <= line) index = i;
  });
  setChapter(index);
}

gsap.set(fill, { scaleX: 0 });
setChapter(0);
ScrollTrigger.create({
  start: 0,
  end: 'max',
  onUpdate(self) {
    gsap.set(fill, { scaleX: self.progress });
    update();
  },
});

dots.forEach((dot, i) =>
  dot.addEventListener('click', () => window.scrollTo({ top: chapters[i].offsetTop, behavior: 'smooth' }))
);
nextBtn.addEventListener('click', () => {
  const target = chapters[active + 1];
  window.scrollTo({ top: target ? target.offsetTop : 0, behavior: 'smooth' });
});
window.addEventListener('resize', update);
