/**
 * Progress readout. A hairline across the top scales from 0 to 1 with the page scroll and a
 * numeric readout follows the same value, so the two never disagree. Each chapter owns a
 * ScrollTrigger that becomes active while it crosses the middle of the viewport; its index and
 * name roll into the rail when it takes over.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.4; // seconds the bar and the number lag behind the scroll
const CROSSING = '60%'; // viewport line a chapter must cross to become the current one
// ---------------------------------------------------------------------------------------------

const bar = document.querySelector('[data-bar]');
const percent = document.querySelector('[data-percent]');
const count = document.querySelector('[data-count]');
const name = document.querySelector('[data-name]');
const marks = [...document.querySelectorAll('.marks i')];
const chapters = [...document.querySelectorAll('[data-chapter]')];
const pad = (value, length) => String(value).padStart(length, '0');

const setChapter = (index, roll) => {
  count.textContent = `${pad(index + 1, 2)} / ${pad(chapters.length, 2)}`;
  marks.forEach((mark, at) => mark.classList.toggle('is-on', at <= index));
  if (!roll || name.textContent === chapters[index].dataset.chapter) return;
  name.textContent = chapters[index].dataset.chapter;
  gsap.fromTo(name.firstElementChild, { yPercent: 70, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.55, ease: 'power3.out' });
};

// One proxy drives both the bar and the number, so the scrub smoothing applies to both equally.
const progress = { value: 0 };
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
gsap.to(progress, {
  value: 1,
  ease: 'none',
  onUpdate() {
    const value = Math.round(progress.value * 100);
    bar.style.transform = `scaleX(${progress.value})`;
    percent.textContent = pad(value, 3);
  },
  scrollTrigger: { start: 0, end: 'max', scrub: reduced ? true : SCRUB },
});

chapters.forEach((chapter, index) => {
  ScrollTrigger.create({
    trigger: chapter,
    start: `top ${CROSSING}`,
    end: `bottom ${CROSSING}`,
    onToggle(self) {
      if (self.isActive) setChapter(index, true);
    },
  });
});
