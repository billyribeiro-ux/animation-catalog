/**
 * Scroll-driven tabs. A sticky chapter bar sits above a long article; one ScrollTrigger per
 * chapter watches a viewport line, and whichever chapter owns that line takes over the tab
 * row: its label darkens and a rust underline slides beneath it. Clicking a tab scrolls the
 * reader to its chapter, so the same row works as a table of contents and as a scrollbar.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const LINE = 'top 45%'; // viewport line that decides which chapter owns the tabs
const EXIT_LINE = 'bottom 45%'; // chapter leaves the decision line here
const SLIDE = 0.5; // seconds the underline takes to travel between tabs
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const tabs = gsap.utils.toArray('.tab');
const chapters = gsap.utils.toArray('.chapter');
const indicator = document.querySelector('[data-indicator]');
let active = -1;

const place = (index, instant) => {
  if (index === active) return;
  active = index;
  tabs.forEach((tab, i) => tab.classList.toggle('is-active', i === index));
  const tab = tabs[index];
  gsap.to(indicator, {
    x: tab.offsetLeft,
    width: tab.offsetWidth,
    duration: instant ? 0 : SLIDE,
    ease: EASE,
  });
};

chapters.forEach((chapter, index) => {
  ScrollTrigger.create({
    trigger: chapter,
    start: LINE,
    end: EXIT_LINE,
    onToggle(self) {
      if (self.isActive) place(index);
    },
  });
  gsap.from(chapter.querySelector('.ch-head'), {
    y: 70,
    autoAlpha: 0,
    duration: 0.9,
    ease: 'power3.out',
    scrollTrigger: { trigger: chapter, start: 'top 72%', toggleActions: 'play none none reverse' },
  });
});

tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => {
    chapters[index].scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
});

const sync = () => {
  if (active >= 0) {
    const tab = tabs[active];
    gsap.set(indicator, { x: tab.offsetLeft, width: tab.offsetWidth });
  }
};
window.addEventListener('resize', sync);

document.fonts.ready.then(() => {
  place(0, true);
  ScrollTrigger.refresh();
});
