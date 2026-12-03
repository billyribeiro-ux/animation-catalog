/**
 * Vertical 16mm contact filmstrip gliding upward through a centered backlit viewing gate.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.85; // seconds the filmstrip lags behind the scroll
const FRAME_GAP = 28; // vertical gap in px between film frames
// ---------------------------------------------------------------------------------------------

const strip = document.querySelector('[data-strip]');
const frames = [...strip.querySelectorAll('.frame')];
const counter = document.querySelector('[data-counter]');

strip.style.gap = `${FRAME_GAP}px`;

function getTravel() {
  const first = frames[0];
  const last = frames[frames.length - 1];
  const centerY = window.innerHeight / 2;
  const startY = centerY - (first.offsetTop + first.offsetHeight / 2);
  const endY = centerY - (last.offsetTop + last.offsetHeight / 2);
  return { startY, endY };
}

const initial = getTravel();
gsap.set(strip, { y: initial.startY });

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    invalidateOnRefresh: true,
    onUpdate(self) {
      const idx = Math.min(frames.length - 1, Math.round(self.progress * (frames.length - 1)));
      counter.textContent = `0${idx + 1}A / 0${frames.length}A`;
    },
  },
});

tl.fromTo(
  strip,
  { y: () => getTravel().startY },
  { y: () => getTravel().endY },
  0
);
