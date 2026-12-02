/**
 * Segmented scroll progress. A fixed bar holds one segment per chapter. A chapter's segment
 * fills from the left as the chapter scrolls into view and is complete once its last line
 * reaches the bottom edge, so the bar reads as "how far through each part" rather than one
 * long line for the whole page. The readout names the chapter in progress, and a segment is
 * a button that scrolls to its chapter.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const START = 'top bottom'; // a chapter starts filling when its top enters the viewport
const END = 'bottom bottom'; // and is complete once its bottom reaches the bottom edge
// ---------------------------------------------------------------------------------------------

const chapters = gsap.utils.toArray('[data-chapter]');
const segments = gsap.utils.toArray('[data-seg]');
const count = document.querySelector('[data-count]');
const name = document.querySelector('[data-name]');
let active = 0;

function setActive(index) {
  if (index === active) return;
  active = index;
  count.textContent = `${String(index + 1).padStart(2, '0')} / ${String(chapters.length).padStart(2, '0')}`;
  gsap
    .timeline()
    .to(name, { yPercent: 60, autoAlpha: 0, duration: 0.16, ease: 'power2.in' })
    .add(() => {
      name.textContent = chapters[index].dataset.title;
    })
    .fromTo(name, { yPercent: -60, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.32, ease: 'power3.out' });
}

chapters.forEach((chapter, index) => {
  const segment = segments[index];
  ScrollTrigger.create({
    trigger: chapter,
    start: START,
    end: END,
    onUpdate(self) {
      gsap.set(segment.firstElementChild, { scaleX: self.progress });
      if (self.progress > 0 && self.progress < 1) setActive(index);
    },
  });
  segment.addEventListener('click', () => chapter.scrollIntoView({ behavior: 'smooth' }));
});
