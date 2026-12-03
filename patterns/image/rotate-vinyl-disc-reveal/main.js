/**
 * Vinyl disc reveal: a grooved record disc slides horizontally out of its album jacket
 * while rotating around its spindle, driven by a single scrubbed ScrollTrigger timeline.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the vinyl reveal lags behind scroll
const PEEK_PERCENT = 14; // initial disc edge peeking from the jacket at scroll 0
const SLIDE_PERCENT = 64; // final horizontal travel of the disc out of the sleeve
const SPIN_DEGREES = 420; // total clockwise rotation in degrees during the slide
const SLEEVE_SHIFT = -28; // subtle leftward counterweight shift of the jacket (px)
const SLEEVE_TILT = -1.8; // slight counter-tilt of the jacket as the disc clears (deg)
// ---------------------------------------------------------------------------------------------

const carrier = document.querySelector('[data-carrier]');
const disc = document.querySelector('[data-disc]');
const sleeve = document.querySelector('[data-sleeve]');
const slideReadout = document.querySelector('[data-slide]');
const angleReadout = document.querySelector('[data-angle]');

gsap.set(carrier, { xPercent: PEEK_PERCENT });
gsap.set(disc, { rotation: 0 });
gsap.set(sleeve, { x: 0, rotation: 0 });

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'power1.inOut' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const slidePct = Math.round(PEEK_PERCENT + (SLIDE_PERCENT - PEEK_PERCENT) * self.progress);
      const deg = Math.round(SPIN_DEGREES * self.progress);
      slideReadout.textContent = `${slidePct}%`;
      angleReadout.textContent = `${String(deg).padStart(3, '0')}°`;
    },
  },
});

timeline
  .to(carrier, { xPercent: SLIDE_PERCENT }, 0)
  .to(disc, { rotation: SPIN_DEGREES, ease: 'none' }, 0)
  .to(sleeve, { x: SLEEVE_SHIFT, rotation: SLEEVE_TILT }, 0);
