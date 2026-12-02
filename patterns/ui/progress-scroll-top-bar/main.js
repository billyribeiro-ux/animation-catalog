/**
 * Top reading progress bar tied to page scroll: a single ScrollTrigger timeline scrubs the
 * horizontal bar scaleX from 0 to 1 while updating the percentage, remaining minutes, active
 * chapter label, and milestone ticks.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.25; // seconds the top bar lags smoothly behind native scroll
const TOTAL_MINUTES = 4; // total reading time shown in the header countdown
// ---------------------------------------------------------------------------------------------

const bar = document.querySelector('[data-bar]');
const pctEl = document.querySelector('[data-pct]');
const remainingEl = document.querySelector('[data-remaining]');
const chapterLabel = document.querySelector('[data-chapter-label]');
const footerState = document.querySelector('[data-footer-state]');
const ticks = [...document.querySelectorAll('[data-tick]')];
const chapters = [...document.querySelectorAll('[data-chapter]')];

gsap.set(bar, { scaleX: 0 });

function updateMeta(progress) {
  const clamped = Math.max(0, Math.min(1, progress));
  const pct = Math.round(clamped * 100);
  pctEl.textContent = `${pct}%`;

  const minsLeft = Math.ceil((1 - clamped) * TOTAL_MINUTES);
  remainingEl.textContent = minsLeft <= 0 ? 'Finished' : `${minsLeft} min left`;
  footerState.textContent = pct >= 98 ? 'Article complete · 100%' : `${pct}% read`;

  ticks.forEach((tick) => {
    const threshold = Number(tick.dataset.tick);
    tick.classList.toggle('passed', clamped >= threshold);
  });

  // Determine the current chapter based on viewport position.
  let current = chapters[0].dataset.chapter;
  const probeY = window.innerHeight * 0.58;
  for (const section of chapters) {
    if (section.getBoundingClientRect().top <= probeY) {
      current = section.dataset.chapter;
    }
  }
  chapterLabel.textContent = current;
}

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: document.documentElement,
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      updateMeta(self.progress);
    },
  },
});

timeline.to(bar, { scaleX: 1 }, 0);

updateMeta(0);
