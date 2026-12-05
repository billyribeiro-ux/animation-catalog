/**
 * Sequence scrub letters. Each letter of the pinned headline is a window clipped to its
 * own glyph (background-clip: text) showing one frame of the 48-frame chrome sequence;
 * scroll progress picks the frame, so scrolling past the section scrubs the turn forward
 * and scrolling back scrubs it in reverse. Every letter also pans its crop slightly
 * across the scroll so the word shimmers while it plays.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const FRAME_COUNT = 48; // frames in the sequence
const LETTER_PAN = 16; // % of crop each letter pans across the full scroll
const TRACK_VH = 420; // scroll track height in viewport heights
// ---------------------------------------------------------------------------------------------

const pin = document.querySelector('.pin');
const wins = [...document.querySelectorAll('.win')];
const frameOut = document.querySelector('[data-frame]');
const pctOut = document.querySelector('[data-pct]');
const fill = document.querySelector('[data-fill]');

pin.style.height = `${TRACK_VH}vh`;

const src = (i) => `/assets/sequence/frame-${String(i).padStart(3, '0')}.jpg`;
for (let i = 0; i < FRAME_COUNT; i++) new Image().src = src(i);

const paint = (p) => {
  const idx = Math.min(FRAME_COUNT - 1, Math.round(p * (FRAME_COUNT - 1)));
  const url = `url("${src(idx)}")`;
  wins.forEach((win, i) => {
    if (win.dataset.frame !== String(idx)) {
      win.style.backgroundImage = url;
      win.dataset.frame = String(idx);
    }
    const posX = 50 + (i - (wins.length - 1) / 2) * -7 + p * LETTER_PAN;
    win.style.backgroundPosition = `${posX}% 40%`;
  });
  frameOut.textContent = `FRAME ${String(idx + 1).padStart(2, '0')} / ${FRAME_COUNT}`;
  pctOut.textContent = String(Math.round(p * 100)).padStart(3, '0');
  gsap.set(fill, { scaleX: p });
};

ScrollTrigger.create({
  trigger: '.pin',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    paint(self.progress);
  },
});
paint(0);
