/**
 * Logo preloader.
 *
 * A pine panel covers the page while the mark draws itself: the ridge first, then the sun,
 * then the name tracking in under it while a loading line fills. The panel is the curtain:
 * once the name is in it lifts, and a lime panel a beat behind it lifts too, so a coloured
 * hem trails the curtain as the page enters underneath.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);
// The timeline keeps wall-clock time: a dropped frame must never stretch the preloader.
gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const DRAW = 1; // seconds for the ridge of the mark to draw
const LIFT_AT = 2; // seconds after load before the curtain starts to lift
const LIFT = 1; // seconds for the curtain to clear the screen
const EASE = 'power3.inOut'; // lift curve, shared by both panels
const TRAIL = 0.12; // seconds the lime panel lags behind the pine one
// ---------------------------------------------------------------------------------------------

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const loader = document.querySelector('.loader');
const curtain = document.querySelector('.curtain');
const peak = loader.querySelector('[data-peak]');
const sun = loader.querySelector('[data-sun]');
const name = loader.querySelector('.name');
const fill = loader.querySelector('[data-line-fill]');
const hero = document.querySelector('.hero');

// Content of the page entering under the rising curtain.
function enter() {
  const frame = hero.querySelector('[data-frame]');
  return gsap
    .timeline()
    .fromTo(frame, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 1.1, ease: 'power3.inOut' }, 0)
    .fromTo(frame.querySelector('img'), { scale: 1.24 }, { scale: 1, duration: 1.5, ease: 'power3.out' }, 0)
    .fromTo(hero.querySelectorAll('[data-line]'), { yPercent: 110, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 1, ease: 'power4.out', stagger: 0.09 }, 0.02)
    .fromTo(hero.querySelectorAll('[data-in]'), { y: 22, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.9, ease: 'power3.out', stagger: 0.05 }, 0.18);
}

function showAtOnce() {
  gsap.set(hero.querySelectorAll('[data-in], [data-line]'), { autoAlpha: 1, y: 0, yPercent: 0 });
  gsap.set(hero.querySelector('[data-frame]'), { clipPath: 'inset(0 0 0% 0)' });
  gsap.set([loader, curtain], { display: 'none' });
}

function run() {
  gsap
    .timeline()
    // Draw.
    .fromTo(peak, { drawSVG: '0%' }, { drawSVG: '100%', duration: DRAW, ease: 'power2.inOut' }, 0.05)
    .fromTo(sun, { drawSVG: '0%' }, { drawSVG: '100%', duration: DRAW * 0.45, ease: 'power2.inOut' }, DRAW * 0.75)
    .fromTo(name, { letterSpacing: '0.8em', autoAlpha: 0 }, { letterSpacing: '0.3em', autoAlpha: 1, duration: 0.7, ease: 'power3.out' }, DRAW)
    .to(fill, { scaleX: 1, duration: 1, ease: 'power2.inOut' }, DRAW * 0.7)
    // Lift.
    .to(loader, { yPercent: -100, duration: LIFT, ease: EASE }, LIFT_AT)
    .to(curtain, { yPercent: -100, duration: LIFT * 0.85, ease: EASE }, LIFT_AT + TRAIL)
    .add(enter(), LIFT_AT + 0.15)
    .set([loader, curtain], { display: 'none' });
}

// The clock starts when the page has actually loaded, which is what a preloader waits for.
if (reduceMotion) showAtOnce();
else if (document.readyState === 'complete') document.fonts.ready.then(run);
else window.addEventListener('load', () => document.fonts.ready.then(run), { once: true });
