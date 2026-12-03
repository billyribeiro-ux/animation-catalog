/**
 * Sticky Index Pill Nav.
 *
 * A floating left-hand pill navigation smoothly glides a shared active indicator capsule
 * across four full-height editorial sections. Continuous scroll progress interpolates the
 * indicator's Y offset with soft section dwell so programmatic scrollTo and manual scrolling
 * both land cleanly on the corresponding item.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.35; // seconds the pill indicator glides behind scroll
const DWELL_POWER = 2.4; // smoothstep steepness so the pill rests cleanly on each chapter
// ---------------------------------------------------------------------------------------------

const items = [...document.querySelectorAll('[data-nav]')];
const sections = [...document.querySelectorAll('[data-section]')];
const indicator = document.querySelector('[data-indicator]');
const countEl = document.querySelector('[data-index-count]');

let itemOffsets = items.map((btn) => btn.offsetTop);

function measure() {
  itemOffsets = items.map((btn) => btn.offsetTop);
  indicator.style.height = `${items[0].offsetHeight}px`;
}

// Smoothstep dwell per segment so the indicator glides smoothly between items yet snaps to center.
function smoothSegment(t) {
  const c = Math.max(0, Math.min(1, t));
  const a = Math.pow(c, DWELL_POWER);
  const b = Math.pow(1 - c, DWELL_POWER);
  return a / (a + b);
}

function render(progress) {
  const maxIdx = items.length - 1;
  const scaled = Math.max(0, Math.min(maxIdx, progress * maxIdx));
  const lo = Math.min(maxIdx - 1, Math.floor(scaled));
  const hi = Math.min(maxIdx, lo + 1);
  const local = smoothSegment(scaled - lo);

  const y = itemOffsets[lo] + (itemOffsets[hi] - itemOffsets[lo]) * local;
  gsap.set(indicator, { y });

  const activeIndex = Math.round(scaled);
  items.forEach((btn, idx) => btn.classList.toggle('is-active', idx === activeIndex));
  countEl.textContent = `${String(activeIndex + 1).padStart(2, '0')} / ${String(items.length).padStart(2, '0')}`;
}

measure();
render(0);

const state = { progress: 0 };

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-chapters]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});

timeline.to(
  state,
  {
    progress: 1,
    ease: 'none',
    onUpdate() {
      render(state.progress);
    },
  },
  0,
);

items.forEach((btn, idx) => {
  btn.addEventListener('click', () => {
    sections[idx].scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
});

window.addEventListener('resize', () => {
  measure();
  render(state.progress);
  ScrollTrigger.refresh();
});
