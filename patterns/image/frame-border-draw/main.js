/**
 * Border draw, then reveal. A coloured line travels around each plate's perimeter, clockwise
 * from the top-left corner, and only once it has closed does the picture wipe in behind it.
 * Both steps sit on one timeline scrubbed by scroll, so the scroll position sets the order.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const DRAW = 0.5; // share of the scrub spent drawing the border
const REVEAL = [0.44, 0.96]; // when the picture wipes in, as fractions of the scrub
const FROM_SCALE = 1.12; // zoom the picture settles from
const LINE = 3; // border thickness in px
const FIRST = [-150, 150]; // scroll positions for the opening plate: it is half drawn before the page moves
const ENTER = ['top 61%', 'top top-=11px']; // scroll positions for every plate further down
const SCRUB = 0.6; // seconds the line lags behind the scroll
// ---------------------------------------------------------------------------------------------

if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  gsap.utils.toArray('[data-frame]').forEach((frame) => {
    // Four edge segments, inserted in drawing order.
    const [top, right, bottom, left] = ['top', 'right', 'bottom', 'left'].map(() => document.createElement('i'));
    frame.prepend(top, right, bottom, left);
    frame.style.setProperty('--line', `${LINE}px`);

    const picture = frame.querySelector('img');
    const chip = frame.querySelector('[data-chip]');
    const caption = frame.parentElement.querySelector('figcaption');
    const width = frame.clientWidth;
    const height = frame.clientHeight;
    const perPx = DRAW / (2 * (width + height)); // timeline time per px, so the line moves at an even speed

    const draw = gsap.timeline({
      scrollTrigger: frame.hasAttribute('data-first')
        ? { trigger: document.body, start: FIRST[0], end: FIRST[1], scrub: SCRUB }
        : { trigger: frame, start: ENTER[0], end: ENTER[1], scrub: SCRUB },
      onUpdate: () => {
        chip.textContent = `${Math.round(Math.min(1, draw.progress() / DRAW) * 100)}% drawn`;
      },
    });
    draw
      .to(top, { scaleX: 1, duration: width * perPx }, 0)
      .to(right, { scaleY: 1, duration: height * perPx }, '>')
      .to(bottom, { scaleX: 1, duration: width * perPx }, '>')
      .to(left, { scaleY: 1, duration: height * perPx }, '>')
      .fromTo(
        picture,
        { clipPath: 'inset(0 100% 0 0)', scale: FROM_SCALE },
        { clipPath: 'inset(0 0% 0 0)', scale: 1, duration: REVEAL[1] - REVEAL[0], ease: 'power1.inOut' },
        REVEAL[0],
      )
      .fromTo(caption, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.2 }, 0.8);
  });
} else {
  gsap.utils.toArray('[data-frame] img').forEach((picture) => gsap.set(picture, { clipPath: 'inset(0 0% 0 0)' }));
}
