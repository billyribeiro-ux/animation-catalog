/**
 * Preloader logo draw and curtain sweep-away.
 *
 * A geometric monogram draws its strokes with DrawSVGPlugin while a counter advances to 100%,
 * then the dark curtain sweeps upward via clip-path to reveal the editorial hero beneath.
 * The sequence loops smoothly so it can be observed continuously, and a button replays on demand.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const DRAW_DURATION = 1.05; // seconds for the monogram strokes to trace themselves
const STROKE_STAGGER = 0.08; // seconds between successive SVG strokes
const SWEEP_DURATION = 0.95; // seconds for the curtain to sweep away
const HOLD_DURATION = 1.8; // seconds the revealed hero rests before looping
const RETURN_DURATION = 0.65; // seconds for the curtain to close for the next cycle
// ---------------------------------------------------------------------------------------------

const preloader = document.querySelector('[data-preloader]');
const logoWrap = document.querySelector('[data-logo-wrap]');
const strokes = gsap.utils.toArray('[data-draw]');
const counterEl = document.querySelector('[data-counter]');
const heroItems = gsap.utils.toArray('[data-hero-item]');
const heroMedia = document.querySelector('[data-hero-media]');
const replayBtn = document.querySelector('[data-replay]');

const state = { pct: 0 };

function updateCounter() {
  counterEl.textContent = `${String(Math.round(state.pct)).padStart(3, '0')}%`;
}

gsap.set(strokes, { drawSVG: '0%' });
gsap.set(preloader, { clipPath: 'inset(0% 0% 0% 0%)' });

const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.25 });

tl.set(state, { pct: 0, onComplete: updateCounter }, 0)
  .set(strokes, { drawSVG: '0%' }, 0)
  .set(logoWrap, { y: 0, opacity: 1, scale: 1 }, 0)
  .set(heroItems, { y: 24, opacity: 0 }, 0)
  .set(heroMedia, { scale: 1.07 }, 0)
  // 1. Draw logo strokes and advance counter
  .to(
    strokes,
    {
      drawSVG: '100%',
      duration: DRAW_DURATION,
      stagger: STROKE_STAGGER,
      ease: 'power2.inOut',
    },
    0.05
  )
  .to(
    state,
    {
      pct: 100,
      duration: DRAW_DURATION + STROKE_STAGGER * 2,
      ease: 'power2.inOut',
      onUpdate: updateCounter,
    },
    0.05
  )
  // 2. Lift logo and sweep curtain upward
  .to(
    logoWrap,
    {
      y: -36,
      opacity: 0,
      scale: 0.94,
      duration: 0.55,
      ease: 'power3.in',
    },
    DRAW_DURATION + 0.35
  )
  .to(
    preloader,
    {
      clipPath: 'inset(0% 0% 100% 0%)',
      duration: SWEEP_DURATION,
      ease: 'power4.inOut',
    },
    DRAW_DURATION + 0.45
  )
  // 3. Reveal hero content as curtain clears
  .to(
    heroItems,
    {
      y: 0,
      opacity: 1,
      duration: 0.85,
      stagger: 0.09,
      ease: 'power3.out',
    },
    DRAW_DURATION + 0.85
  )
  .to(
    heroMedia,
    {
      scale: 1,
      duration: 1.1,
      ease: 'power3.out',
    },
    DRAW_DURATION + 0.75
  )
  // 4. Hold on hero, then sweep curtain back down to loop
  .to(
    preloader,
    {
      clipPath: 'inset(0% 0% 0% 0%)',
      duration: RETURN_DURATION,
      ease: 'power3.inOut',
    },
    DRAW_DURATION + 0.45 + SWEEP_DURATION + HOLD_DURATION
  );

replayBtn.addEventListener('click', () => {
  tl.restart();
});
