/**
 * Scroll-spy side dots: fixed right-hand indicators expand into a pill as each
 * chapter crosses the viewport midpoint.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const ACTIVE_HEIGHT = 32; // px height of the active indicator pill
const IDLE_HEIGHT = 10; // px diameter of inactive dots
const TRANSITION_DURATION = 0.35; // seconds for the dot-to-pill morph
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const chapters = [...document.querySelectorAll('[data-chapter]')];
const spyItems = [...document.querySelectorAll('[data-spy-dot]')];

let current = -1;

function setActive(index) {
  if (index === current) return;
  current = index;
  spyItems.forEach((item, i) => {
    const active = i === index;
    item.classList.toggle('is-active', active);
    gsap.to(item.querySelector('.spy-dot'), {
      height: active ? ACTIVE_HEIGHT : IDLE_HEIGHT,
      duration: TRANSITION_DURATION,
      ease: EASE,
      overwrite: 'auto',
    });
  });
}

setActive(0);

chapters.forEach((chapter, index) => {
  ScrollTrigger.create({
    trigger: chapter,
    start: 'top center',
    end: 'bottom center',
    onEnter: () => setActive(index),
    onEnterBack: () => setActive(index),
  });
});

spyItems.forEach((item, index) => {
  item.addEventListener('click', () => {
    chapters[index].scrollIntoView({ behavior: 'smooth' });
  });
});
