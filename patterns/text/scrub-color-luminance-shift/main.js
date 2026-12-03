/**
 * Color luminance shift. Five display lines rest in a dim graphite; a scrubbed timeline
 * carries a luminance wave down the statement as the section passes the viewport, and the
 * final line lands on warm amber instead of cream. The rail readout mirrors the progress.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const DIM = '#2e2b26'; // resting colour of an unlit line
const BRIGHT = '#f2e9da'; // colour of a lit line
const ACCENT = '#e8a04c'; // colour of the final line
const START = 'top 72%'; // when the wave begins
const END = 'bottom 85%'; // scroll position where the statement is fully lit
const SCRUB = 0.7; // seconds the colour lags behind the scroll
const STAGGER = 0.16; // timeline share between neighbouring lines
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const lines = gsap.utils.toArray('[data-statement] .line');
const value = document.querySelector('[data-value]');
const fill = document.querySelector('[data-fill]');

if (reduced) {
  gsap.set(lines.slice(0, -1), { color: BRIGHT });
  gsap.set(lines[lines.length - 1], { color: ACCENT });
  value.textContent = '100';
  gsap.set(fill, { scaleX: 1 });
} else {
  // One timeline spans 0–1, so scroll progress maps onto the whole wave.
  gsap.set(lines, { color: DIM });
  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: '[data-statement]',
      start: START,
      end: END,
      scrub: SCRUB,
      onUpdate(self) {
        value.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
        gsap.set(fill, { scaleX: self.progress });
      },
    },
  });
  tl.fromTo(
    lines,
    { color: DIM },
    {
      color: (i) => (i === lines.length - 1 ? ACCENT : BRIGHT),
      duration: 1 - STAGGER * (lines.length - 1),
      ease: 'none',
      stagger: STAGGER,
    },
    0
  );
}
