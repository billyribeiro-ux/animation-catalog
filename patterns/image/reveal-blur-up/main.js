/**
 * Blur-up image reveal: the photograph enters the viewport softly diffused and slightly
 * overscaled, then scrubs smoothly into razor-sharp focus as the reader scrolls through it.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const START_BLUR = 34; // starting Gaussian blur in pixels
const START_SCALE = 1.14; // starting zoom to mask soft edges during blur
const ENTER_Y = 26; // subtle vertical lift in pixels as the image focuses
const SCRUB = 0.55; // seconds the optical focus lags behind scroll
const EASE = 'power1.out';
// ---------------------------------------------------------------------------------------------

const photo = document.querySelector('[data-photo]');
const fill = document.querySelector('[data-fill]');
const blurReadout = document.querySelector('[data-blur-readout]');
const badge = document.querySelector('[data-badge]');

const state = { blur: START_BLUR };

const applyFocus = () => {
  const blur = Math.max(0, state.blur);
  const focus = 1 - blur / START_BLUR;
  const fStop = (1.4 + focus * 9.6).toFixed(1);
  photo.style.filter = `blur(${blur.toFixed(2)}px) saturate(${(1.18 - focus * 0.18).toFixed(2)})`;
  blurReadout.textContent = `${blur.toFixed(1)}px · f/${fStop}`;
  badge.textContent = blur < 0.6 ? 'In Focus · Sharp' : `Blur ${Math.round(blur)}px`;
};

gsap.set(photo, { scale: START_SCALE, y: ENTER_Y });
gsap.set(fill, { scaleX: 0 });
applyFocus();

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-page]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

timeline.to(
  state,
  {
    blur: 0,
    duration: 1,
    ease: EASE,
    onUpdate: applyFocus,
  },
  0,
);
timeline.to(photo, { scale: 1, y: 0, duration: 1, ease: EASE }, 0);
