/**
 * Progress preloader.
 *
 * An orange panel covers the page while a counter runs from 000 to 100 in the corner, a thin
 * bar along the top edge fills with it and a status line changes as it goes. The panel is
 * the curtain: at 100 it lifts, and a black panel a beat behind it lifts too, so a dark hem
 * trails the orange as the page enters underneath.
 *
 * The count is timed here so the demo always plays the same way. On a real site, drive the
 * same counter from asset progress instead and start the lift when it reaches 100.
 */
import gsap from 'gsap';

// The timeline keeps wall-clock time: a dropped frame must never stretch the preloader.
gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 1.7; // seconds for the counter to run from 000 to 100
const HOLD = 0.3; // seconds the finished counter is read before the curtain lifts
const LIFT = 1.1; // seconds for the curtain to clear the screen
const EASE = 'power2.inOut'; // lift curve, shared by both panels
const TRAIL = 0.12; // seconds the black panel lags behind the orange one
const STATUS = ['Warming the projector', 'Aligning the dome', 'Opening the doors']; // one per third
// ---------------------------------------------------------------------------------------------

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const loader = document.querySelector('.loader');
const curtain = document.querySelector('.curtain');
const counter = loader.querySelector('[data-count]');
const bar = loader.querySelector('[data-fill]');
const status = loader.querySelector('[data-status]');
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
  const progress = { value: 0 };
  const liftAt = COUNT + HOLD;
  gsap
    .timeline()
    // Count.
    .to(
      progress,
      {
        value: 100,
        duration: COUNT,
        ease: 'none',
        onUpdate() {
          const value = Math.round(progress.value);
          counter.textContent = String(value).padStart(3, '0');
          bar.style.transform = `scaleX(${progress.value / 100})`;
          status.textContent = STATUS[Math.min(STATUS.length - 1, Math.floor(value / (100 / STATUS.length)))];
        },
      },
      0,
    )
    // Lift.
    .to(loader, { yPercent: -100, duration: LIFT, ease: EASE }, liftAt)
    .to(curtain, { yPercent: -100, duration: LIFT * 0.85, ease: EASE }, liftAt + TRAIL)
    .add(enter(), liftAt + 0.15)
    .set([loader, curtain], { display: 'none' });
}

// The clock starts when the page has actually loaded, which is what a preloader waits for.
if (reduceMotion) showAtOnce();
else if (document.readyState === 'complete') document.fonts.ready.then(run);
else window.addEventListener('load', () => document.fonts.ready.then(run), { once: true });
