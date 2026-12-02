/**
 * Coffee steam loader: three wisps curl up from the rim. Each one is drawn upward from the cup,
 * then its tail lifts off and the whole wisp drifts up and dissolves before being exhaled again.
 *
 * DrawSVG runs the stroke from the cup end, so a partly drawn wisp always hangs off the rim the
 * way real steam does. The wisps share one timeline shape but start at different points in it.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const GROW = 0.8; // seconds for a wisp to draw its first stretch above the rim
const REACH = 55; // percent of its path a wisp covers before its head runs on to the top
const LIFT = 1.1; // seconds for the tail to lift off the rim and catch up with the head
const RISE = 12; // SVG units a wisp drifts upward while it lives
const REST = 0.45; // seconds before a wisp is exhaled again
const STEAM = 1; // opacity of a wisp at its most visible
// ---------------------------------------------------------------------------------------------

const wisps = gsap.utils.toArray('[data-wisp]');

wisps.forEach((wisp, index) => {
  const strokes = wisp.querySelectorAll('path'); // the soft and the narrow stroke draw together
  const life = GROW * 1.2 + LIFT; // from the first draw to the last of the tail
  const loop = gsap
    .timeline({ repeat: -1, repeatDelay: REST, paused: true })
    .fromTo(strokes, { drawSVG: '0% 0%' }, { drawSVG: `0% ${REACH}%`, duration: GROW, ease: 'sine.out' })
    .to(strokes, { drawSVG: '0% 100%', duration: GROW * 0.7, ease: 'sine.inOut' })
    .to(strokes, { drawSVG: '100% 100%', duration: LIFT, ease: 'power1.in' }, GROW * 1.2)
    .fromTo(wisp, { opacity: 0, y: 0 }, { opacity: STEAM, duration: GROW * 0.6, ease: 'sine.out' }, 0)
    .to(wisp, { y: -RISE, duration: life, ease: 'none' }, 0)
    .to(wisp, { opacity: 0, duration: 0.6, ease: 'power1.in' }, life - 0.6);
  // The wisps are spaced through one life, so steam is already rising when the page opens.
  loop.progress(index / wisps.length).play();
});

// A brew timer counts up alongside, the way a pour-over app would show it.
const clock = document.querySelector('[data-clock]');
let elapsed = 0;
gsap.ticker.add((time, delta) => {
  elapsed += delta / 1000;
  const seconds = Math.floor(elapsed);
  clock.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
});
