/**
 * Split door vertical open: top and bottom dark matte doors part smoothly along the horizontal
 * axis on scroll, unveiling a widescreen cinematic landscape with subtle scale settle.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the matte doors lag behind the scroll
const START_SLIT_PCT = 12; // initial door offset (%) leaving a crisp central horizon slit
const END_CLEAR_PCT = 88; // final door offset (%) leaving slim cinematic letterbox rails
const PHOTO_SCALE_START = 1.14; // initial photograph zoom before settling into place
// ---------------------------------------------------------------------------------------------

const topDoor = document.querySelector('[data-door-top]');
const bottomDoor = document.querySelector('[data-door-bottom]');
const doorTitles = document.querySelectorAll('.door-title');
const photo = document.querySelector('[data-photo]');
const caption = document.querySelector('[data-caption]');
const readout = document.querySelector('[data-open]');

// Establish resting start state cleanly before building the scrubbed timeline.
gsap.set(topDoor, { yPercent: -START_SLIT_PCT });
gsap.set(bottomDoor, { yPercent: START_SLIT_PCT });
gsap.set(doorTitles, { autoAlpha: 1 });
gsap.set(photo, { scale: PHOTO_SCALE_START });
gsap.set(caption, { autoAlpha: 0, y: 18 });

const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'power2.inOut' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const pct = Math.round(START_SLIT_PCT + (100 - START_SLIT_PCT) * self.progress);
      readout.textContent = `${pct}%`;
    },
  },
});

timeline
  .to(topDoor, { yPercent: -END_CLEAR_PCT }, 0)
  .to(bottomDoor, { yPercent: END_CLEAR_PCT }, 0)
  .to(doorTitles, { autoAlpha: 0, duration: 0.28, ease: 'power2.in' }, 0.62)
  .to(photo, { scale: 1, ease: 'power2.out' }, 0)
  .to(caption, { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power2.out' }, 0.62);
