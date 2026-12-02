/**
 * Outline draw: a wordmark set as SVG text draws itself, stroke by stroke, as the reader
 * scrolls through a pinned section. Each letter is a tspan whose dash pattern grows from
 * zero, so every contour of the glyph is traced from its own start point at the same pen
 * speed; letters start one after another from the left. A faint fill sits underneath as a
 * guide and turns solid once the pen has passed.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const FONT_SIZE = 240; // must match the font-size of the SVG text, in viewBox units
const PEN_REACH = 7; // how far the pen travels, as a multiple of the font size
const STAGGER = 0.6; // share of the scroll range over which letters start, left to right
const GHOST = 0.12; // opacity of the fill before it is drawn over
const FILL_AT = 0.78; // scroll progress at which the fill turns solid
const SCRUB = 1.2; // seconds the pen lags behind the scroll
const PIN_LENGTH = '180%'; // scroll distance spent drawing
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('[data-hero]');
const letters = [...document.querySelectorAll('[data-stroke] tspan')];
const fill = document.querySelector('[data-fill]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// A dash that grows from nothing with a gap longer than any contour: each glyph contour is
// traced from its own start at a constant speed and simply stops when it closes.
const REACH = FONT_SIZE * PEN_REACH;
const trace = (letter, drawn) => {
  letter.style.strokeDasharray = `${drawn} 100000`;
};
const complete = () => letters.forEach((letter) => trace(letter, REACH));

document.fonts.ready.then(() => {
  if (reduced) {
    complete();
    gsap.set(fill, { opacity: 1 });
    return;
  }

  const pen = gsap.timeline({
    scrollTrigger: {
      trigger: hero,
      start: 'top top',
      end: `+=${PIN_LENGTH}`,
      scrub: SCRUB,
      pin: true,
    },
  });

  letters.forEach((letter, index) => {
    const run = { drawn: 0 };
    pen.to(
      run,
      {
        drawn: REACH,
        duration: 1 - STAGGER,
        ease: 'none',
        onUpdate: () => trace(letter, run.drawn),
      },
      (index / (letters.length - 1)) * STAGGER,
    );
  });

  gsap.set(fill, { opacity: GHOST });
  pen.to(fill, { opacity: 1, duration: 1 - FILL_AT, ease: 'power1.out' }, FILL_AT);
});
