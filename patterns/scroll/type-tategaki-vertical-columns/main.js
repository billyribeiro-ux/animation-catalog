/**
 * Tategaki vertical columns. A vertical-rl strip of columns is anchored to the right edge of a
 * pinned frame; scroll scrubs its x from 0 to the strip's leftward overflow, so reading travels
 * right-to-left like a handscroll. A hairline rail and a column counter report progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the strip lags behind the scroll
// ---------------------------------------------------------------------------------------------

const reader = document.querySelector('[data-reader]');
const strip = document.querySelector('[data-strip]');
const fill = document.querySelector('[data-fill]');
const counter = document.querySelector('[data-counter]');
const total = strip.querySelectorAll('p').length;

// The strip overflows to the left of its right anchor, so x runs positive until the last
// column clears the left margin.
const travel = () => Math.max(0, reader.clientWidth * 0.14 - strip.offsetLeft);

gsap.to(strip, {
  x: travel,
  ease: 'none',
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    invalidateOnRefresh: true,
    onUpdate(self) {
      gsap.set(fill, { scaleY: self.progress });
      const column = 1 + Math.round(self.progress * (total - 1));
      counter.textContent = `丁 ${String(column).padStart(2, '0')} ／ ${String(total).padStart(2, '0')}`;
    },
  },
});

document.fonts.ready.then(() => ScrollTrigger.refresh());
