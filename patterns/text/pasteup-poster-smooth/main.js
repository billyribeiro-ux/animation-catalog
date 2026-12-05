/**
 * Pasteup poster smooth. A billboard poster is installed live: scroll unrolls the glued
 * sheet down the board behind a travelling curl, a roller presses from the centre so paste
 * bubbles relax into a flat headline, and a final trim pass cuts the overhang away at the
 * frame, the cut strips falling clear.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the install lags behind the scroll
const UNROLL_START = 0.14; // timeline position where the sheet starts unrolling
const UNROLL_END = 0.52; // timeline position where the sheet is fully down
const ROLL_START = 0.5; // timeline position where the roller enters
const ROLL_END = 0.8; // timeline position where the roller leaves the sheet
const TRIM_AT = 0.8; // timeline position of the trim pass
const OVERHANG = 4.5; // poster overhang past the board, percent
const TRIM_INSET = (OVERHANG / (100 + OVERHANG * 2)) * 100; // matching clip inset, poster-box percent
const BUBBLES = [
  [18, 24], [40, 16], [64, 28], [82, 44], [28, 58], [52, 68], [72, 52],
];
// ---------------------------------------------------------------------------------------------

const board = document.querySelector('[data-board]');
const poster = document.querySelector('[data-poster]');
const inner = document.querySelector('[data-poster-inner]');
const glue = document.querySelector('[data-glue]');
const curl = document.querySelector('[data-curl]');
const roller = document.querySelector('[data-roller]');
const blade = document.querySelector('[data-blade]');
const slivers = [...document.querySelectorAll('[data-sliver]')];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const bubbles = BUBBLES.map(([x, y]) => {
  const b = document.createElement('span');
  b.className = 'bubble';
  b.style.left = `${x}%`;
  b.style.top = `${y}%`;
  b.dataset.fy = String(y / 100);
  board.appendChild(b);
  return b;
});

if (reduced) {
  gsap.set(poster, { clipPath: `inset(${TRIM_INSET}% ${TRIM_INSET}% ${TRIM_INSET}% ${TRIM_INSET}%)` });
  gsap.set(glue, { autoAlpha: 0 });
} else {
  const tl = gsap.timeline({
    defaults: { ease: 'power1.inOut' },
    scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  });

  // The glued board is covered as the sheet unrolls down it behind a travelling curl.
  tl.to(glue, { autoAlpha: 0, duration: 0.16 }, UNROLL_START);
  tl.fromTo(poster, { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: UNROLL_END - UNROLL_START }, UNROLL_START);
  tl.fromTo(curl, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.04 }, UNROLL_START);
  tl.fromTo(curl, { top: '1%' }, { top: '95%', duration: UNROLL_END - UNROLL_START }, UNROLL_START);
  tl.to(curl, { autoAlpha: 0, duration: 0.05 }, UNROLL_END);

  // The roller presses from the centre; bubbles pop in as the sheet covers them, then relax.
  tl.fromTo(roller, { autoAlpha: 0, top: '-10%' }, { autoAlpha: 1, top: '-2%', duration: 0.05 }, ROLL_START);
  tl.to(roller, { top: '104%', duration: ROLL_END - ROLL_START - 0.03, ease: 'power1.in' }, ROLL_START + 0.03);
  tl.to(roller, { autoAlpha: 0, duration: 0.05 }, ROLL_END);
  bubbles.forEach((b) => {
    const fy = parseFloat(b.dataset.fy);
    const tIn = UNROLL_START + fy * (UNROLL_END - UNROLL_START) - 0.02;
    tl.fromTo(b, { autoAlpha: 0, scale: 0.5 }, { autoAlpha: 1, scale: 1, duration: 0.035, ease: 'power2.out' }, tIn);
    const tOut = ROLL_START + fy * (ROLL_END - ROLL_START);
    tl.to(b, { autoAlpha: 0, scale: 0.2, duration: 0.05, ease: 'power2.in' }, tOut);
  });

  // Pressing relaxes the hung sheet flat.
  tl.to(inner, { skewY: 0, rotate: 0, duration: 0.3, ease: 'power2.out' }, ROLL_START);

  // Trim pass: the overhang is cut at the frame and the strips fall clear.
  tl.to(poster, { clipPath: `inset(${TRIM_INSET}% ${TRIM_INSET}% ${TRIM_INSET}% ${TRIM_INSET}%)`, duration: 0.1, ease: 'power2.inOut' }, TRIM_AT);
  tl.fromTo(blade, { autoAlpha: 0 }, { autoAlpha: 0.9, duration: 0.03 }, TRIM_AT);
  tl.to(blade, { autoAlpha: 0, duration: 0.06 }, TRIM_AT + 0.04);
  slivers.forEach((s, i) => {
    tl.set(s, { autoAlpha: 1 }, TRIM_AT + 0.01 + i * 0.008);
    tl.to(s, { y: 110, x: i === 2 ? -34 : i === 3 ? 34 : 0, rotation: (i % 2 ? 1 : -1) * 9, autoAlpha: 0, duration: 0.14, ease: 'power1.in' }, TRIM_AT + 0.03 + i * 0.01);
  });
}
