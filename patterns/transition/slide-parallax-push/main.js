/**
 * Slide parallax push transition.
 *
 * The incoming view slides horizontally from right to left to push the outgoing view offscreen,
 * while the outgoing background counter-shifts to lag behind for layered parallax depth.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.05; // seconds for the full horizontal parallax push
const OUT_BG_LAG = 44; // percentage counter-shift keeping the outgoing backdrop lagging behind
const IN_BG_SHIFT = -22; // initial percentage offset on the incoming backdrop before settling
const FG_DRIFT = 10; // extra horizontal drift in % on foreground typography
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const slides = [...document.querySelectorAll('[data-slide]')].map((el) => ({
  el,
  bg: el.querySelector('[data-bg]'),
  fg: el.querySelector('[data-fg]'),
}));
const trigger = document.querySelector('[data-trigger]');
const labelEl = document.querySelector('[data-label]');
const chapterEl = document.querySelector('[data-chapter]');

const META = [
  { chapter: 'Leg 01 / 02 · Red Mesa', btn: 'Push to Glacier Pass' },
  { chapter: 'Leg 02 / 02 · Glacier Pass', btn: 'Push to Red Mesa' },
];

let active = 0;
let busy = false;

function pushSlide() {
  if (busy) return;
  busy = true;

  const outSlide = slides[active];
  const next = 1 - active;
  const inSlide = slides[next];

  gsap.set(outSlide.el, { zIndex: 2, xPercent: 0, autoAlpha: 1 });
  gsap.set(outSlide.bg, { xPercent: 0, scale: 1 });
  gsap.set(outSlide.fg, { xPercent: 0, opacity: 1 });

  inSlide.el.classList.add('is-incoming');
  gsap.set(inSlide.el, { zIndex: 3, xPercent: 100, autoAlpha: 1 });
  gsap.set(inSlide.bg, { xPercent: IN_BG_SHIFT, scale: 1.04 });
  gsap.set(inSlide.fg, { xPercent: FG_DRIFT, opacity: 0.4 });

  const tl = gsap.timeline({
    onComplete() {
      inSlide.el.classList.remove('is-incoming');
      gsap.set(outSlide.el, { zIndex: 1, autoAlpha: 0, xPercent: 0 });
      gsap.set(outSlide.bg, { xPercent: 0, scale: 1 });
      gsap.set(outSlide.fg, { xPercent: 0, opacity: 1 });
      gsap.set(inSlide.el, { zIndex: 2 });
      active = next;
      chapterEl.textContent = META[next].chapter;
      labelEl.textContent = META[next].btn;
      busy = false;
    },
  });

  // Outgoing slide is pushed left while its background counter-shifts to lag behind.
  tl.to(outSlide.el, { xPercent: -100, duration: DURATION, ease: EASE }, 0)
    .to(outSlide.bg, { xPercent: OUT_BG_LAG, scale: 1.06, duration: DURATION, ease: EASE }, 0)
    .to(outSlide.fg, { xPercent: -FG_DRIFT, opacity: 0.45, duration: DURATION * 0.85, ease: EASE }, 0);

  // Incoming slide pushes in from the right while its background and typography resolve.
  tl.to(inSlide.el, { xPercent: 0, duration: DURATION, ease: EASE }, 0)
    .to(inSlide.bg, { xPercent: 0, scale: 1, duration: DURATION, ease: EASE }, 0)
    .to(inSlide.fg, { xPercent: 0, opacity: 1, duration: DURATION * 0.9, ease: EASE }, DURATION * 0.1);
}

trigger.addEventListener('click', pushSlide);
