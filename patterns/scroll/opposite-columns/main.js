/**
 * Opposite columns. A pinned lookbook holds two stacks of cards in clipped windows. One timeline
 * moves the left stack up from its start and the right stack down to its start, so the two columns
 * travel the same distance at the same speed in opposite directions.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the columns lag behind the scroll
const RUN = 260; // scroll distance, in % of the viewport, that carries each column through its stack
// ---------------------------------------------------------------------------------------------

const section = document.querySelector('[data-lookbook]');
const up = document.querySelector('[data-col="up"]');
const down = document.querySelector('[data-col="down"]');
const badge = document.querySelector('[data-index]');
const title = document.querySelector('[data-title]');
const items = [...up.querySelectorAll('.item')];
const count = items.length;
const names = items.map((item) => item.dataset.name);

// How far a stack must travel so its last card rests on the window's bottom edge.
const travel = (stack) => Math.max(0, stack.scrollHeight - stack.parentElement.clientHeight);

let shown = -1;
const timeline = gsap.timeline({
  defaults: { ease: 'none', duration: 1 },
  scrollTrigger: {
    trigger: section,
    start: 'top top',
    end: () => `+=${(window.innerHeight * RUN) / 100}`,
    pin: true,
    scrub: SCRUB,
    invalidateOnRefresh: true,
    onUpdate(self) {
      const index = Math.min(count - 1, Math.round(self.progress * (count - 1)));
      if (index === shown) return;
      shown = index;
      badge.textContent = String(index + 1).padStart(2, '0');
      title.textContent = names[index];
    },
  },
});
timeline.fromTo(up, { y: 0 }, { y: () => -travel(up) }, 0);
timeline.fromTo(down, { y: () => -travel(down) }, { y: 0 }, 0);
